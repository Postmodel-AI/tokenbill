import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { fixture } from './fixtures.mjs';
import { scanAll, inspectSources } from '../src/scanner.mjs';
import { priceTokens } from '../src/rates.mjs';

const timestamp = '2026-02-02T00:00:00Z';
const opts = { year: 2026, now: '2026-12-14' };
const csv =
  'Date,Kind,Model,Input (w/ Cache Write),Input (w/o Cache Write),Cache Read,Output Tokens,Total Tokens,Cost';
const row = timestamp + ',"Included, plan",gpt-5.5,0,100,20,10,130,$999';
const event = {
  type: 'gemini',
  model: 'gemini-2.5-pro',
  id: 'gem',
  timestamp,
  tokens: { input: 120, cached: 20, output: 7, thoughts: 3, total: 130 },
};
const oc = {
  id: 'a',
  time: { created: Date.parse(timestamp) },
  role: 'assistant',
  modelID: 'gpt-5.1',
  tokens: { input: 100, output: 7, reasoning: 3, cache: { read: 20, write: 0 } },
};
const cp = {
  id: 'c',
  timestamp,
  type: 'session.usage_record',
  data: { usage: { model: 'gpt-5.1', inputTokens: 120, cacheReadTokens: 20, outputTokens: 10 } },
};
test('four tool histories merge without counting copies or leaking content', async (t) => {
  const files = {
    '.gemini/tmp/p/chats/session-a.json': { messages: [event] },
    '.gemini/tmp/p/chats/session-b.jsonl': [event],
    '.copilot/session-state/x/events.jsonl': [
      cp,
      { type: 'session.shutdown', data: { modelMetrics: {} } },
    ],
    '.local/share/opencode/storage/message/s/a.json': { ...oc, body: 'PRIVATE_SENTINEL' },
  };
  const home = await fixture(t, files),
    includeHome = await fixture(t, files);
  const cursorCsv = home + '/input.csv';
  await fs.writeFile(cursorCsv, [csv, row].join('\r\n'));
  const d = await scanAll({ ...opts, home, includeHome, cursorCsv });
  assert.equal(d.sources.length, 4);
  assert.equal(d.totals.totalTokens, 520);
  assert.equal(d.totals.outputTokens, 40);
  assert.equal(d.totals.cacheReadTokens, 80);
  assert.equal(d.totals.unpricedTokens, 0);
  assert.equal(d.totals.apiCostUsd, 0.0014925);
  assert.doesNotMatch(JSON.stringify(d), /PRIVATE_SENTINEL/);
});
test('Cursor overlap retains multiplicity, validates total and excludes Auto and ambiguous writes from USD', async (t) => {
  const home = await fixture(t, {});
  await fs.mkdir(home + '/.tokenbill/cursor', { recursive: true });
  for (const name of ['a', 'b'])
    await fs.writeFile(
      home + '/.tokenbill/cursor/' + name + '.csv',
      [
        csv,
        row,
        row,
        row.replace('gpt-5.5', 'Auto'),
        row.replace('0,100,20,10,130', '5,100,20,10,135'),
        row.replace('130', '200'),
        row.replace('2026', '2025'),
      ].join('\n'),
    );
  assert.equal(inspectSources({ home }).sources.at(-1).files, 2);
  const d = await scanAll({ ...opts, home });
  assert.equal(d.totals.totalTokens, 525);
  assert.equal(d.totals.unpricedTokens, 135);
  assert.equal(d.leaderboardEligible, false);
});
test('direct API excludes conflicting IDs and does not qualify for leaderboard', async (t) => {
  const m = { id: 'a', model: 'gpt-5.5', timestamp, usage: { inputTokens: 5, outputTokens: 2 } };
  const home = await fixture(t, {
    'api.jsonl': [m, m, { ...m, model: 'other' }, { ...m, id: 'b' }],
  });
  const d = await scanAll({ ...opts, home, usageJsonl: home + '/api.jsonl' });
  assert.equal(d.totals.totalTokens, 7);
  assert.equal(d.leaderboardEligible, false);
});
test(
  'OpenCode read-only database and legacy JSON share the same IDs',
  { skip: parseInt(process.versions.node) < 24 },
  async (t) => {
    const { DatabaseSync } = await import('node:sqlite');
    const home = await fixture(t, { '.local/share/opencode/storage/message/s/a.json': oc });
    const db = new DatabaseSync(home + '/.local/share/opencode/opencode.db');
    db.exec('CREATE TABLE message(id TEXT,data TEXT)');
    for (const id of ['a', 'b'])
      db.prepare('INSERT INTO message VALUES (?,?)').run(
        id,
        JSON.stringify({ ...oc, id: undefined }),
      );
    db.close();
    const d = await scanAll({ ...opts, home });
    assert.equal(d.totals.totalTokens, 260);
  },
);
test('new rates apply at the right boundary and never guess internal model names', () => {
  assert.equal(priceTokens('gpt-5.6-sol', { inputTokens: 272000 }).costUsd, 1.36);
  assert.equal(priceTokens('gpt-5.6-sol', { inputTokens: 272001 }).costUsd, 2.72001);
  assert.equal(priceTokens('codex-auto-review', { inputTokens: 100 }).costUsd, null);
  assert.equal(priceTokens('gemini-2.5-pro', { inputTokens: 200001 }).costUsd, 0.5000025);
});
test('direct API response formats separate cached input and never double reasoning', async (t) => {
  const home = await fixture(t, {
    'api.jsonl': [
      {
        id: 'resp_a',
        model: 'gpt-5.5',
        created_at: Date.parse(timestamp) / 1000,
        usage: {
          input_tokens: 100,
          input_tokens_details: { cached_tokens: 30 },
          output_tokens: 10,
          output_tokens_details: { reasoning_tokens: 5 },
        },
      },
      {
        id: 'resp_b',
        model: 'gpt-4o',
        timestamp,
        usage: { prompt_tokens: 100, completion_tokens: 10 },
      },
      {
        id: 'msg_c',
        model: 'claude-sonnet-4-6',
        timestamp,
        usage: { input_tokens: 90, cache_creation_input_tokens: 10, output_tokens: 10 },
      },
    ],
  });
  const d = await scanAll({ ...opts, home, usageJsonl: home + '/api.jsonl' });
  assert.equal(d.totals.totalTokens, 330);
  assert.equal(d.totals.unpricedTokens, 10);
  assert.equal(d.totals.outputTokens, 30);
  assert.equal(d.totals.cacheReadTokens, 30);
});
test('unified import isolates coding products, deduplicates by billing ID, and skips private fields', async (t) => {
  const home = await fixture(t, {}),
    cursorCsv = home + '/usage.csv';
  const header = 'Billing Item ID,Event Time,Product,Model,Usage,User Email,Pricing Contracted';
  const row =
    'event-1,' +
    timestamp +
    ',cursor,grok-4.7-high-fast,"{""prompt-text-tokens"":""1"",""cached-prompt-text-tokens"":""199999"",""completion-text-tokens"":""2""}",PRIVATE_EMAIL,99999';
  await fs.writeFile(
    cursorCsv,
    [
      header,
      row,
      row,
      row.replace('cursor', 'grok-bot').replace('event-1', 'other'),
      row.replace('cursor', 'grok-build').replace('event-1', 'event-2'),
    ].join('\n'),
  );
  const d = await scanAll({ ...opts, home, cursorCsv });
  assert.equal(d.totals.totalTokens, 400004);
  assert.equal(d.totals.apiCostUsd, 0.400054);
  assert.doesNotMatch(JSON.stringify(d), /PRIVATE_EMAIL|event-1/);
});

test('seven sources across two homes use request IDs and keep historical estimates separate', async (t) => {
  const { parseArgs } = await import('../src/cli-options.mjs');
  const { makeSlides } = await import('../src/slides.mjs');
  const { twoHomes } = await import('./seven-tools.mjs');
  const args = await twoHomes(t);
  const base = await scanAll(args);
  const long = await scanAll({ ...args, historyWrites: '1h' });
  assert.equal(long.sources.length, 7);
  assert.equal(long.totals.totalTokens, 2000657);
  assert.equal(long.totals.unpricedTokens, 0);
  assert.deepEqual(base.totals, long.totals);
  assert.equal(base.historical.additionalUsd, 5);
  assert.equal(long.historical.additionalUsd, 8);
  assert.equal(long.historical.models[0].additionalUsd, 8);
  assert.equal(long.leaderboardEligible, base.leaderboardEligible);
  assert.equal(parseArgs(['--history-writes', '1h']).historyWrites, '1h');
  assert.throws(() => parseArgs(['--history-writes', 'auto']));
  const slides = makeSlides(long, { estimate: true }, {}, []);
  assert.match(slides[0].svg, /\$22/);
  assert.match(slides[0].svg, /&lt;\$0\.01/);
  const unknown = {
    ...long,
    sources: [
      long.sources.find((s) => s.provider === 'claude'),
      { label: 'Unknown', totalTokens: 12, unpricedTokens: 12, pricedCostUsd: 0, costUsd: null },
    ],
  };
  assert.match(makeSlides(unknown, { estimate: true }, {}, [])[0].svg, /Unpriced/);
  assert.doesNotMatch(JSON.stringify(long), /PRIVATE SENTINEL/);
});

test('December 27 rates price cache buckets independently and preserve unknowns', () => {
  const million = {
    inputTokens: 1e6,
    outputTokens: 1e6,
    cacheReadTokens: 1e6,
    cacheWriteTokens: 1e6,
    cacheWriteLongTokens: 1e6,
  };
  assert.equal(priceTokens('claude-opus-5-6', million).costUsd, 37.2);
  assert.equal(priceTokens('claude-sonnet-5-6', million).costUsd, 18.6);
  for (const [model, expected] of [
    ['composer-2', 3],
    ['composer-2-fast', 9],
    ['composer-2.5-fast', 18],
  ]) {
    assert.equal(priceTokens(model, { inputTokens: 1e6, outputTokens: 1e6 }).costUsd, expected);
    assert.equal(
      priceTokens(model, { cacheReadTokens: 1e6 }).costUsd,
      model === 'composer-2.5-fast' ? 0.5 : null,
    );
  }
});
