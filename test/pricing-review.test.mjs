import test from 'node:test';
import assert from 'node:assert/strict';
import { pricingManifest, priceTokens, contextBand } from '../src/rates.mjs';
import { estimateHistory } from '../src/history.mjs';
import { pricedCoverage } from '../src/coverage-ui.mjs';
import { scanAll } from '../src/scanner.mjs';
import { twoHomes } from './seven-tools.mjs';

test('seven independent dollar examples survive swapping the import order', async (t) => {
  const args = await twoHomes(t);
  const expected = {
    claude: 14,
    codex: 0.0003185,
    gemini: 0.0002275,
    copilot: 0.0002275,
    opencode: 0.0002275,
    cursor: 0.00081,
    api: 0.000085,
  };
  for (const options of [args, { ...args, home: args.includeHome, includeHome: args.home }]) {
    const d = await scanAll(options);
    assert.equal(d.sources.length, Object.keys(expected).length);
    for (const row of d.sources)
      assert(Math.abs(row.pricedCostUsd - expected[row.provider]) < 1e-10, row.provider);
    assert.equal(d.totals.totalTokens, 2000657);
    assert(Math.abs(d.totals.apiCostUsd - 14.001896) < 1e-10);
    assert.equal(d.historical.windows.length, 1);
  }
});
test('all rate rows document provenance, pricing bands and unavailable categories', () => {
  const manifest = pricingManifest();
  assert(manifest.models.length > 30);
  for (const m of manifest.models) {
    assert.match(m.source, /^https:\/\//);
    assert.match(m.verifiedOn, /^\d{4}-\d\d-\d\d$/);
    assert.equal(m.standard.length, 5);
    for (const [i, key] of manifest.columns.entries()) {
      assert.equal(priceTokens(m.model, { [key]: 1e6 }, 'standard').costUsd, m.standard[i]);
    }
    const n = m.longAboveInputTokens;
    if (n === null) {
      assert.equal(m.long, null);
      continue;
    }
    for (const delta of [-1, 0, 1]) {
      const usage = { inputTokens: n - 5 + delta, cacheReadTokens: 5, outputTokens: 20 };
      assert.equal(contextBand(m.model, usage), delta === 1 ? 'long' : 'standard');
    }
  }
  assert.equal(priceTokens('codex-auto-review', { inputTokens: 123 }).costUsd, null);
});
test('coverage never rounds a small gap away', () => {
  assert.match(pricedCoverage({ totalTokens: 10000000, unpricedTokens: 1 }), /99.99%.*1 unpriced/);
  assert.equal(pricedCoverage({ totalTokens: 0, unpricedTokens: 0 }), 'No recorded tokens');
});
test('disjoint summary windows retain conservative per-category maximum and order independence', () => {
  const summary = (date, n) => ({
    firstSessionDate: date,
    lastComputedDate: date,
    dailyActivity: [{ date }],
    modelUsage: { 'claude-opus-5-6': { inputTokens: n } },
  });
  const a = summary('2026-01-02', 1e6),
    b = summary('2026-04-04', 2e6);
  for (const list of [
    [a, b, a],
    [b, a],
  ]) {
    const d = estimateHistory(list, new Map(), 2026, '2026-12-31', 0);
    assert.equal(d.additionalUsd, 8);
    assert.equal(d.windows.length, 2);
  }
});

test('the 47 provider rows match the reviewed standard and long rates and thresholds', async () => {
  const { readFile } = await import('node:fs/promises');
  const reference = JSON.parse(
    await readFile(new URL('./provider-rates.json', import.meta.url), 'utf8'),
  );
  assert.equal(reference.length, 47);
  const actual = pricingManifest().models.map((m) => [
    m.model,
    m.standard,
    m.long,
    m.longAboveInputTokens,
    m.source,
  ]);
  assert.deepEqual(actual, reference);
  assert.equal(priceTokens('gpt-5.6-terra', { cacheWriteLongTokens: 200000 }).costUsd, 1);
  assert.equal(priceTokens('gpt-5.6-terra', { cacheWriteLongTokens: 1000000 }).costUsd, 10);
});
