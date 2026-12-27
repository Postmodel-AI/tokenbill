import { canonicalModel, priceTokens } from './rates.mjs';

const fields = ['inputTokens', 'outputTokens', 'cacheReadInputTokens', 'cacheCreationInputTokens'];
const zero = () => [0, 0, 0, 0];
const day = (d) => new Date(d).toISOString().slice(0, 10);
const valid = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  day(d) === d;

// A summary has no request IDs. Assume maximum possible overlap between
// residual counters, even for separate profiles. Never add cache snapshots.
export function estimateHistory(summaries, entries, year, cutoff, recorded, writesMode = '5m') {
  const hourly = writesMode === '1h';
  const windows = [],
    excess = new Map();
  let skipped = 0;
  for (const s of summaries) {
    const first = typeof s.firstSessionDate === 'string' ? Date.parse(s.firstSessionDate) : NaN;
    const end = s.lastComputedDate;
    if (
      !Number.isFinite(first) ||
      !valid(end) ||
      day(first) > end ||
      end > cutoff ||
      !day(first).startsWith(year + '-') ||
      !s.modelUsage ||
      !Object.keys(s.modelUsage).length ||
      !Array.isArray(s.dailyActivity) ||
      !s.dailyActivity.length ||
      s.dailyActivity.some(
        (r) => !valid(r?.date) || !r.date.startsWith(year + '-') || r.date > cutoff,
      )
    ) {
      skipped++;
      continue;
    }
    // Activity dates can be local, while the scanner uses UTC.
    const dates = [day(first), end, ...s.dailyActivity.map((r) => r.date)].sort();
    const from = day(Date.parse(dates[0]) - 86400000),
      to = day(Date.parse(dates.at(-1)) + 86400000);
    const residual = new Map();
    let invalid = false;
    for (const [name, row] of Object.entries(s.modelUsage)) {
      const model = canonicalModel(name);
      if (!/^claude-[a-z0-9.-]+$/.test(model)) {
        invalid = true;
        continue;
      }
      const sum = residual.get(model) || zero();
      for (const [i, k] of fields.entries()) {
        const n = row?.[k] ?? 0;
        if (!Number.isSafeInteger(n) || n < 0 || !Number.isSafeInteger(sum[i] + n)) {
          invalid = true;
          break;
        }
        sum[i] += n;
      }
      residual.set(model, sum);
    }
    if (invalid) skipped++;
    if (!residual.size || invalid) continue;
    for (const { day: d, model, usage: u } of entries.values()) {
      if (d < from || d > to) continue;
      const r = residual.get(canonicalModel(model));
      if (!r) continue;
      r[0] -= u.inputTokens;
      r[1] -= u.outputTokens;
      r[2] -= u.cacheReadTokens;
      r[3] -= u.cacheWriteTokens + u.cacheWriteLongTokens;
    }
    if (!windows.some((w) => w.start === dates[0] && w.end === dates.at(-1)))
      windows.push({ start: dates[0], end: dates.at(-1) });
    for (const [model, r] of residual) {
      const prev = excess.get(model) || zero();
      excess.set(
        model,
        r.map((n, i) => Math.max(n, prev[i])),
      );
    }
  }
  if (!windows.length) return { available: false, skipped };
  let additionalUsd = 0,
    longWriteUsd = 0,
    unpricedTokens = 0;
  const models = [];
  for (const [model, [inputTokens, outputTokens, cacheReadTokens, writes]] of excess) {
    const u = { inputTokens, outputTokens, cacheReadTokens };
    const p = priceTokens(model, { ...u, cacheWriteTokens: writes }, 'standard');
    const long = priceTokens(model, { ...u, cacheWriteLongTokens: writes }, 'standard');
    if (!p.totalTokens) continue;
    if (p.costUsd == null || long.costUsd == null) {
      unpricedTokens += p.totalTokens;
      continue;
    }
    models.push({
      model,
      ...u,
      cacheWrites: writes,
      additionalUsd: hourly ? long.costUsd : p.costUsd,
    });
    additionalUsd += p.costUsd;
    longWriteUsd += long.costUsd;
  }
  return {
    available: true,
    windows,
    skipped,
    models,
    unpricedTokens,
    writesMode,
    additionalUsd: hourly ? longWriteUsd : additionalUsd,
    ifShortWritesUsd: recorded + additionalUsd,
    estimatedUsd: recorded + (hourly ? longWriteUsd : additionalUsd),
    ifHourWritesUsd: recorded + longWriteUsd,
    method:
      'Claude summary excess over dated requests by model and category. Maximum overlap, standard rates, ' +
      (hourly ? 'one-hour' : 'five-minute') +
      ' writes. No monthly or account allocation.',
  };
}
