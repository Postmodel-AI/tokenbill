import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, context, count } from './fixtures.mjs';
import { scanAll } from '../src/scanner.mjs';
import { getRate, priceTokens, PRICING_VERSION } from '../src/rates.mjs';
const meta = (id) => ({ type: 'session_meta', payload: { id, timestamp: '2026-01-01T00:00:00Z' } });
const ctx = (id, model = 'gpt-6.1-sol') => ({
  type: 'turn_context',
  payload: { turn_id: id, model },
});
const native = (id, turn, time, n, model) => ({
  type: 'token_usage_record',
  timestamp: time,
  payload: {
    thread_id: 'root',
    response_id: id,
    turn_id: turn,
    ...(model ? { model } : {}),
    usage: { input_tokens: n, output_tokens: 0 },
  },
});
async function scan(t, rows) {
  return scanAll({
    home: await fixture(t, { '.codex/sessions/a.jsonl': rows }),
    year: 2026,
    noGit: true,
  });
}
test('native model recovery requires matching thread and explicit turn identity', async (t) => {
  const d = await scan(t, [
    meta('root'),
    ctx('t1'),
    native('r1', 't1', '2026-01-02T00:00:00Z', 1000),
  ]);
  assert.equal(d.totals.unpricedTokens, 0);
  assert.equal(d.topModels[0].model, 'gpt-6.1-sol');
  assert.equal(d.totals.apiCostUsd, 0.002);
  assert.equal(d.usageQuality.recoveredModelRecords, 1);
});
test('recovery works with later context and duplicated explicit metadata', async (t) => {
  const missing = native('r1', 't1', '2026-01-02T00:00:00Z', 1000);
  const explicit = native('r1', 't1', '2026-01-02T00:00:00Z', 1000, 'gpt-6.1-sol');
  const d = await scan(t, [meta('root'), missing, ctx('t1'), explicit]);
  assert.equal(d.totals.totalTokens, 1000);
  assert.equal(d.totals.unpricedTokens, 0);
  assert.equal(d.quality.complete, true);
});
test('different or ambiguous turn contexts never guess a model', async (t) => {
  for (const contexts of [[ctx('t2')], [ctx('t1'), ctx('t1', 'gpt-6.2-astra')]]) {
    const d = await scan(t, [
      meta('root'),
      ...contexts,
      native('r1', 't1', '2026-01-02T00:00:00Z', 1000),
    ]);
    assert.equal(d.totals.unpricedTokens, 1000);
  }
});
test('foreign inherited records never borrow the leaf context', async (t) => {
  const d = await scan(t, [
    meta('fork'),
    ctx('t1'),
    native('r1', 't1', '2026-01-02T00:00:00Z', 1000),
  ]);
  assert.equal(d.totals.totalTokens, 0);
});
test('reconciled legacy prefix fills native transition without double counting', async (t) => {
  const d = await scan(t, [
    meta('root'),
    context('gpt-5.2'),
    count('2026-01-01T00:00:00Z', 100, 0, 0),
    native('r1', 't1', '2026-01-02T00:00:00Z', 50, 'gpt-5.2'),
    count('2026-01-02T00:00:01Z', 150, 0, 0),
  ]);
  assert.equal(d.totals.totalTokens, 150);
  assert.equal(d.quality.complete, true);
  assert.equal(d.daily.find((x) => x.day === '2026-01-01').totalTokens, 100);
});
test('native records after the last legacy checkpoint do not create a false coverage gap', async (t) => {
  const d = await scan(t, [
    meta('root'),
    native('r1', 't1', '2026-01-01T00:00:00Z', 100, 'gpt-5.2'),
    count('2026-01-01T00:00:01Z', 100, 0, 0),
    native('r2', 't2', '2026-01-02T00:00:00Z', 50, 'gpt-5.2'),
  ]);
  assert.equal(d.totals.totalTokens, 150);
  assert.equal(d.quality.complete, true);
});
test('unreconciled gaps remain explicit and do not invent missing responses', async (t) => {
  const d = await scan(t, [
    meta('root'),
    native('r1', 't1', '2026-01-01T00:00:00Z', 100, 'gpt-5.2'),
    count('2026-01-01T00:00:01Z', 500, 0, 0),
  ]);
  assert.equal(d.totals.totalTokens, 100);
  assert.equal(d.usageQuality.complete, false);
});
test('new observed models have documented standard and long rates', () => {
  for (const [model, standard, long] of [
    ['gpt-6-luna', 0.1, 0.2],
    ['gpt-6-astra', 10, 20],
    ['gpt-6-sol', 2, 4],
    ['gpt-6.1-terra', 1, 2],
  ]) {
    assert.equal(getRate(model).rates[0], standard);
    assert.equal(getRate(model).long[0], long);
    assert.equal(priceTokens(model, { inputTokens: 1000000 }, 'standard').costUsd, standard);
  }
  assert.match(PRICING_VERSION, /2026-12-27/);
});
test('response model conflicts stay unpriced when an earlier duplicate replaces the stored row', async (t) => {
  const d = await scan(t, [
    meta('root'),
    native('r1', 't1', '2026-01-02T00:00:02Z', 1000, 'gpt-6.1-sol'),
    native('r1', 't1', '2026-01-02T00:00:03Z', 1000, 'gpt-6.2-astra'),
    native('r1', 't1', '2026-01-02T00:00:01Z', 1000, 'gpt-6.1-sol'),
    ctx('t1'),
  ]);
  assert.equal(d.totals.unpricedTokens, 1000);
  assert.equal(d.totals.apiCostUsd, 0);
  assert.equal(d.quality.complete, false);
});
test('conflicting duplicate turn identities never select whichever model appeared first', async (t) => {
  const a = native('r1', 't1', '2026-01-02T00:00:02Z', 1000),
    b = native('r1', 't2', '2026-01-02T00:00:01Z', 1000);
  const d = await scan(t, [meta('root'), ctx('t1'), ctx('t2', 'gpt-6.2-astra'), a, b]);
  assert.equal(d.totals.unpricedTokens, 1000);
  assert.equal(d.quality.complete, false);
});
test('unique turn metadata upgrades an otherwise identical missing-turn duplicate', async (t) => {
  const a = native('r1', undefined, '2026-01-02T00:00:00Z', 1000);
  const d = await scan(t, [
    meta('root'),
    ctx('t1'),
    a,
    native('r1', 't1', '2026-01-02T00:00:01Z', 1000),
  ]);
  assert.equal(d.totals.unpricedTokens, 0);
  assert.equal(d.quality.complete, true);
});
test('a proved legacy prefix survives a later unreconciled native gap', async (t) => {
  const d = await scan(t, [
    meta('root'),
    context('gpt-5.2'),
    count('2026-01-01T00:00:00Z', 100, 0, 0),
    native('r1', 't1', '2026-01-02T00:00:00Z', 50, 'gpt-5.2'),
    count('2026-01-02T00:00:01Z', 150, 0, 0),
    count('2026-01-02T00:00:02Z', 200, 0, 0),
    native('r2', 't2', '2026-01-03T00:00:00Z', 30, 'gpt-5.2'),
    count('2026-01-03T00:00:01Z', 230, 0, 0),
  ]);
  assert.equal(d.totals.totalTokens, 180);
  assert.equal(d.quality.complete, false);
  assert.equal(d.usageQuality.legacyPrefixRecords, 1);
});
test('backups restore missing responses without counting shared responses twice', async (t) => {
  const shared = native('r1', 't1', '2026-01-02T00:00:00Z', 1000, 'gpt-6.1-sol');
  const home = await fixture(t, {
    '.codex/sessions/live.jsonl': [meta('root'), shared],
    'archive/a.jsonl': [
      meta('root'),
      shared,
      native('r2', 't2', '2026-01-03T00:00:00Z', 3000, 'gpt-6.1-sol'),
    ],
  });
  const d = await scanAll({ home, year: 2026, codexArchive: home + '/archive' });
  assert.equal(d.totals.totalTokens, 4000);
  assert.equal(d.totals.apiCostUsd, 0.008);
});

test('compressed sessions count once with a plain copy and are visible to file inventory', async (t) => {
  const zlib = await import('node:zlib');
  const fs = await import('node:fs/promises');
  const { inspectSources } = await import('../src/scanner.mjs');
  const rows = [meta('root'), native('same', 'a', '2026-02-02T00:00:00Z', 1000, 'gpt-5.4')];
  const home = await fixture(t, { '.codex/sessions/sample.jsonl': rows });
  const file = home + '/.codex/sessions/sample.jsonl';
  const baseline = await scanAll({ home, noGit: true, year: 2026 });
  await fs.writeFile(
    file + '.zst',
    zlib.zstdCompressSync
      ? zlib.zstdCompressSync(await fs.readFile(file))
      : Buffer.from('unsupported'),
  );
  assert.equal(inspectSources({ home }).sources[1].files, 2);
  const both = await scanAll({ home, noGit: true, year: 2026 });
  assert.equal(both.totals.totalTokens, baseline.totals.totalTokens);
  if (!zlib.zstdCompressSync) {
    assert.match(both.warnings.join(' '), /Zstandard/);
    return;
  }
  await fs.unlink(file);
  const only = await scanAll({ home, noGit: true, year: 2026 });
  assert.deepEqual(only.totals, baseline.totals);
  await fs.writeFile(file + '.zst', 'not compressed');
  const broken = await scanAll({ home, noGit: true, year: 2026 });
  assert.equal(broken.usageQuality.recordIssues.unreadableFiles, 1);
  assert.equal(broken.quality.complete, false);
});

test('two homes merge Claude and Codex identities before pricing, including synced copies', async (t) => {
  const { claude } = await import('./fixtures.mjs');
  const { inspectSources } = await import('../src/scanner.mjs');
  const day = '2026-03-01T00:00:00Z';
  const c = (id) => claude(id, day, 'claude-sonnet-4-6', { input_tokens: 1000000 });
  const n = (id) => native(id, 't', day, 1000000, 'gpt-5.4');
  const log = (a, b) => ({
    '.claude/projects/p/log.jsonl': a,
    '.codex/sessions/log.jsonl': [meta('root'), ...b],
  });
  const home = await fixture(t, log([c('1')], [n('1')]));
  const includeHome = await fixture(t, log([c('1'), c('2')], [n('1'), n('2')]));
  const opts = { home, year: 2026, noGit: true };
  const inventory = inspectSources({ ...opts, includeHome });
  assert.equal(inventory.sources.length, 6);
  assert.ok(!JSON.stringify(inventory).includes(includeHome));
  const merged = await scanAll({ ...opts, includeHome });
  const reference = await scanAll({ ...opts, home: includeHome });
  assert.deepEqual(merged.totals, reference.totals);
  assert.equal(merged.sources.length, 2);
  assert.equal(merged.sources.find((s) => s.provider === 'claude').pricedCostUsd, 6);
  await assert.rejects(
    scanAll({ ...opts, includeHome: includeHome + '/missing' }),
    /No supported sessions/,
  );
});
test('alternate Claude profiles across both homes count unique requests once', async (t) => {
  const { claude } = await import('./fixtures.mjs');
  const { inspectSources } = await import('../src/scanner.mjs');
  const row = (id) =>
    claude(id, '2026-02-01T10:00:00Z', 'claude-sonnet-4-6', {
      input_tokens: 100,
      output_tokens: 10,
    });
  const home = await fixture(t, {
    '.claude/projects/p/a.jsonl': [row('a')],
    '.claude-api/projects/p/b.jsonl': [row('a'), row('b')],
  });
  const includeHome = await fixture(t, { '.claude_api/projects/p/c.jsonl': [row('b'), row('c')] });
  assert.equal(
    inspectSources({ home, includeHome }).sources.reduce((n, r) => n + r.files, 0),
    3,
  );
  const d = await scanAll({ home, includeHome, year: 2026, now: '2026-12-14' });
  assert.equal(d.totals.totalTokens, 330);
  assert.equal(d.sources.length, 1);
});
test('custom profile and third home retain independent requests and flag summary-only days', async (t) => {
  const { claude } = await import('./fixtures.mjs');
  const row = (id) =>
    claude(id, '2026-03-01T10:00:00Z', 'claude-sonnet-4-6', {
      input_tokens: 100,
      output_tokens: 10,
    });
  const home = await fixture(t, { '.claude/projects/a.jsonl': [row('a')] });
  const dir = await fixture(t, {
    'projects/b.jsonl': [row('a'), row('b')],
    'stats-cache.json': { dailyActivity: [{ date: '2026-02-01' }, { date: '2026-03-01' }] },
  });
  const third = await fixture(t, { '.claude/projects/c.jsonl': [row('c')] });
  const d = await scanAll({
    home,
    includeHome: home,
    moreHomes: [third],
    claudeDirs: [dir],
    year: 2026,
    now: '2026-12-14',
  });
  assert.equal(d.totals.totalTokens, 330);
  assert.equal(d.usageQuality.claudeSummaryGapDays, 1);
  assert.equal(d.leaderboardEligible, false);
  assert.equal(d.sources[0].activeDays, 1);
  assert.equal(d.sources[0].firstDay, '2026-03-01');
  assert.ok(!JSON.stringify(d).includes(dir));
});
test('overlapping payments use cents independently of devices, activity or model count', async (t) => {
  const home = await fixture(t, {}),
    base = { home, year: 2026, now: '2026-05-01' };
  const d = await scanAll({ ...base, plans: ['20@01-03', '20@02-03', '0.15@03-04'] });
  assert.equal(d.totals.subPaidUsd, 100.3);
  assert.equal(d.planSummary.months['2026-03'], 40.15);
  assert.equal(d.planSummary.months['2026-05'], undefined);
  for (const p of ['10@03-01', '10@01-06', '-1@01-01', '1.345@01-02'])
    await assert.rejects(scanAll({ ...base, plans: [p] }));
  await assert.rejects(scanAll({ ...base, plans: ['5@01-02'], subs: 5 }));
});
test('custom Codex roots include archive and deduplicate copies', async (t) => {
  const home = await fixture(t, {}),
    rows = [meta('root'), ctx('turn', 'gpt-5.2'), native('r', 'turn', '2026-03-12T12:00:00Z', 100)];
  const dir = await fixture(t, { 'sessions/a.jsonl': rows, 'archived_sessions/a.jsonl': rows });
  const d = await scanAll({ home, codexDirs: [dir], year: 2026, now: '2026-12-14' });
  assert.equal(d.totals.turns, 1);
  assert.equal(d.sources[0].provider, 'codex');
});

test('private account ledger joins delayed owners across homes and conserves deduplicated cost', async (t) => {
  const { claude } = await import('./fixtures.mjs');
  const row = (id, sessionId) => ({
    ...claude(id, '2026-03-01T10:00:00Z', 'claude-sonnet-4-6', {
      input_tokens: 100,
      output_tokens: 10,
    }),
    sessionId,
  });
  const owner = (sessionId, accountUuid) => ({ type: 'session-owner', sessionId, accountUuid });
  const home = await fixture(t, {
    '.claude/projects/a.jsonl': [
      row('a', '1'),
      row('b', '2'),
      row('c', '3'),
      owner('3', 'secret-A'),
    ],
  });
  const includeHome = await fixture(t, {
    '.claude/projects/b.jsonl': [
      row('a', '1'),
      owner('1', 'secret-B'),
      owner('3', 'secret-C'),
      row('d', '4'),
      owner('4', 'secret-A'),
    ],
  });
  const options = { home, includeHome, year: 2026, now: '2026-04-04' };
  const plain = await scanAll(options),
    privateRun = await scanAll({ ...options, byAccount: true });
  assert.deepEqual(plain.totals, privateRun.totals);
  assert.equal(plain.claudeAccounts, undefined);
  assert.ok(!JSON.stringify(privateRun).includes('secret-'));
  const { months, accountCount } = privateRun.claudeAccounts;
  assert.equal(accountCount, 3);
  assert.equal(months.length, 4);
  assert.deepEqual(months[0].accounts, [null, null, null]);
  const m = months[2];
  assert.deepEqual(
    m.accounts.map((a) => a?.requests ?? 0),
    [1, 1, 0],
  );
  assert.equal(m.unknown.requests, 1);
  assert.equal(m.conflicting.requests, 1);
  assert.equal(
    [m.unknown, m.conflicting, ...m.accounts].reduce((s, r) => s + (r?.pricedCostUsd ?? 0), 0),
    plain.totals.apiCostUsd,
  );
});
