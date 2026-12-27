// USD per million, standard valuation snapshot, not historical invoices.
// Sources checked 2026-12-10: platform.claude.com/docs/en/about-claude/pricing;
// developers.openai.com/api/docs/models/{gpt-5-codex,gpt-5.1-codex-max,gpt-5.2,gpt-5.4,gpt-6.1-sol,gpt-6.2-astra}.
export const PRICING_VERSION = 'standard-usd-2026-12-27-v5';
export const CATEGORIES = [
  'inputTokens',
  'outputTokens',
  'cacheReadTokens',
  'cacheWriteTokens',
  'cacheWriteLongTokens',
];
const table = Object.create(null);
function add(names, rates, threshold = null, long = null) {
  for (const n of names.split(',')) table[n] = { rates, threshold, long };
}
// Write columns: 5m/1h for Claude; 30m/12h for GPT-6.
// Opus and Sonnet 5.6 verified against https://platform.claude.com/docs/en/about-claude/pricing on 2026-12-27.
add('claude-opus-5-5,claude-opus-5-6', [4, 20, 0.2, 5, 8]);
add(
  'claude-opus-5,claude-opus-4-8,claude-opus-4-7,claude-opus-4-6,claude-opus-4-5',
  [5, 25, 0.5, 6.25, 10],
);
add('claude-opus-4-1,claude-opus-4', [15, 75, 1.5, 18.75, 30]);
add('claude-sonnet-5-5,claude-sonnet-5-6', [2, 10, 0.1, 2.5, 4]);
add('claude-sonnet-5', [2, 10, 0.2, 2.5, 4]);
add('claude-sonnet-4-6,claude-sonnet-4-5,claude-sonnet-4', [3, 15, 0.3, 3.75, 6]);
add('claude-haiku-4-5', [1, 5, 0.1, 1.25, 2]);
add('claude-haiku-5-5', [0.1, 0.5, 0.01, 0.125, 0.2], 100000, [0.5, 2.5, 0.05, 0.625, 1]);
add('claude-fable-5-2', [8, 40, 0.2, 10, 16]);
add('claude-fable-5-1', [10, 50, 0.25, 12.5, 20]);
add('claude-fable-5', [10, 50, 1, 12.5, 20]);
add('gpt-5-codex,gpt-5.1-codex-max', [1.25, 10, 0.125, null, null]);
add('gpt-5.2,gpt-5.2-codex,gpt-5.3-codex', [1.75, 14, 0.175, null, null]);
add('gpt-5.4', [2.5, 15, 0.25, null, null], 272000, [5, 22.5, 0.5, null, null]);
add('gpt-6.1-sol,gpt-6.2-sol', [2, 10, 0.1, 2.5, 5], 272000, [4, 15, 0.2, 5, 10]);
add('gpt-6.2-astra', [8, 40, 0.4, 10, 20], 272000, [16, 60, 0.8, 20, 40]);
// Observed legacy models, verified against official model pages on 2026-12-11.
add('gpt-6-astra', [10, 50, 1, 12.5, 25], 272000, [20, 75, 2, 25, 50]);
add('gpt-6-sol', [2, 10, 0.2, 2.5, 5], 272000, [4, 15, 0.4, 5, 10]);
add('gpt-6-luna', [0.1, 0.5, 0.01, 0.125, 0.25], 272000, [0.2, 0.75, 0.02, 0.25, 0.5]);
add('gpt-6.1-terra', [1, 5, 0.05, 1.25, 2.5], 272000, [2, 7.5, 0.1, 2.5, 5]);
// Standard text rates checked Dec 14. developers.openai.com/api/docs/models/{id}
// and ai.google.dev/gemini-api/docs/pricing. Never infer an Auto route.
add('gpt-5.6-sol', [5, 30, 0.5, 6.25, 12.5], 272000, [10, 45, 1, 12.5, 25]);
add('gpt-5.6-terra', [2, 12, 0.2, 2.5, null], 272000, [4, 18, 0.4, 5, null]);
add('gpt-5.6-luna', [0.2, 1.2, 0.02, 0.25, null], 272000, [0.4, 1.8, 0.04, 0.5, null]);
add('gpt-6.3-astra', [8, 40, 0.4, 10, 20], 272000, [16, 60, 0.8, 20, 40]);
add('gpt-5.5', [5, 30, 0.5, null, null], 272000, [10, 45, 1, null, null]);
add('gpt-5.1', [1.25, 10, 0.125, null, null]);
add('gpt-4o', [2.5, 10, 1.25, null, null]);
// https://docs.x.ai/developers/pricing — standard API equivalent, long at >=200k.
add('grok-4.7', [2, 6, 0.5, null, null], 199999, [4, 12, 1, null, null]);
add('gemini-3.1-pro-preview', [2, 12, 0.2, null, null], 200000, [4, 18, 0.4, null, null]);
add('gemini-2.5-pro', [1.25, 10, 0.125, null, null], 200000, [2.5, 15, 0.25, null, null]);
add('gemini-2.5-flash', [0.3, 2.5, 0.03, null, null]);
export function canonicalModel(name) {
  const id = String(name || '')
    .toLowerCase()
    .replace(/^(anthropic|openai|google)\//, '')
    .replace(/^publishers\/anthropic\/models\/(?=claude-)/, '')
    .replace(/^(?:(?:us|eu|apac|global)\.)?anthropic\.(?=claude-)/, '')
    .replace(/^(claude-[a-z0-9.-]+)(?:@\d{8}|-v1:0)$/, '$1');
  return id.replace(/-\d{4}-?\d{2}-?\d{2}$/, '');
}
export function getRate(model) {
  return table[canonicalModel(model)] || null;
}
export function validateUsage(usage) {
  const out = {};
  for (const k of CATEGORIES) {
    const n = usage[k] ?? 0;
    if (!Number.isSafeInteger(n) || n < 0) throw new Error('Invalid token count: ' + k);
    out[k] = n;
  }
  if (!Number.isSafeInteger(Object.values(out).reduce((a, b) => a + b, 0)))
    throw new Error('Token total exceeds safe integer');
  return out;
}
export function contextBand(model, usage) {
  const r = getRate(model);
  const input = CATEGORIES.filter((k) => k !== 'outputTokens').reduce(
    (n, k) => n + (usage[k] || 0),
    0,
  );
  return r?.threshold && input > r.threshold ? 'long' : 'standard';
}
export function priceTokens(model, usage, band) {
  const u = validateUsage(usage);
  const rate = getRate(model);
  const selected = band || contextBand(model, u);
  if (!['standard', 'long'].includes(selected)) throw new Error('Invalid pricing band');
  const rates = selected === 'long' ? rate?.long : rate?.rates;
  const totalTokens = Object.values(u).reduce((a, b) => a + b, 0);
  if (!rates || CATEGORIES.some((k, i) => u[k] > 0 && rates[i] == null))
    return { ...u, totalTokens, costUsd: null, band: selected };
  const costUsd = CATEGORIES.reduce((n, k, i) => n + (u[k] * (rates[i] || 0)) / 1e6, 0);
  return { ...u, totalTokens, costUsd, band: selected };
}

// https://cursor.com/changelog/composer-2 and /composer-2-5. Cache rates unverified.
add('composer-2', [0.5, 2.5, null, null, null]);
add('composer-2-fast', [1.5, 7.5, null, null, null]);
add('composer-2.5-fast', [3, 15, null, null, null]);

// Dates record repository evidence. A missing verification date is never filled
// with the date of the current run.
function evidence(model) {
  if (model.startsWith('claude-'))
    return [
      'https://platform.claude.com/docs/en/about-claude/pricing',
      model.endsWith('-5-6') ? '2026-12-27' : '2026-12-10',
      ['5m', '1h'],
    ];
  if (model.startsWith('composer-'))
    return [
      'https://cursor.com/changelog/' + (model.includes('2.5') ? 'composer-2-5' : 'composer-2'),
      '2026-12-27',
      null,
    ];
  if (model.startsWith('gemini-'))
    return ['https://ai.google.dev/gemini-api/docs/pricing', '2026-12-14', null];
  if (model.startsWith('grok-'))
    return ['https://docs.x.ai/developers/pricing', '2026-12-27', null];
  if (model === 'gpt-6.2-sol')
    return ['https://developers.openai.com/api/docs/pricing/', '2026-12-27', ['30m', '12h']];
  let date = ['gpt-5.2-codex', 'gpt-5.3-codex'].includes(model) ? '2026-12-27' : null;
  if (
    [
      'gpt-5-codex',
      'gpt-5.1-codex-max',
      'gpt-5.2',
      'gpt-5.4',
      'gpt-6.1-sol',
      'gpt-6.2-astra',
    ].includes(model)
  )
    date = '2026-12-10';
  if (['gpt-6-astra', 'gpt-6-sol', 'gpt-6-luna', 'gpt-6.1-terra'].includes(model))
    date = '2026-12-11';
  if (/^gpt-(5\.6-|6\.3-|5\.5$|5\.1$|4o$)/.test(model)) date = '2026-12-14';
  return [
    'https://developers.openai.com/api/docs/models/' + model,
    date,
    model.startsWith('gpt-6') || model.startsWith('gpt-5.6-') ? ['30m', '12h'] : null,
  ];
}
export function pricingManifest() {
  return {
    version: PRICING_VERSION,
    scope: 'Standard API equivalents in USD per million tokens',
    columns: [...CATEGORIES],
    models: Object.entries(table).map(([model, rate]) => {
      const [source, verifiedOn, writeDurations] = evidence(model);
      return {
        model,
        source,
        verifiedOn,
        writeDurations,
        standard: [...rate.rates],
        longAboveInputTokens: rate.threshold,
        long: rate.long ? [...rate.long] : null,
      };
    }),
  };
}
