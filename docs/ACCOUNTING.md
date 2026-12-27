# Reproduce a bill by hand

Run `node --test test/pricing-review.test.mjs` after installing the locked dependencies. [The sample](../test/seven-tools.mjs) creates two temporary home folders. Both contain the same first Claude request, Codex session, Gemini chat, Copilot record and OpenCode message. Only the second folder has the second Claude request. Cursor and a separate direct API call are explicit imports.

All rates below are dollars per million tokens. Divide each expression by 1,000,000.

| Source | Calculation | API value in USD |
| --- | --- | ---: |
| Claude Code | 1,000,000 × 4 + 1,000,000 × 10 | 14 |
| Codex | 100 × 1.75 + 20 × 0.175 + 10 × 14 | 0.0003185 |
| Gemini CLI | 100 × 1.25 + 20 × 0.125 + 10 × 10 | 0.0002275 |
| GitHub Copilot CLI | 100 × 1.25 + 20 × 0.125 + 10 × 10 | 0.0002275 |
| OpenCode | 100 × 1.25 + 20 × 0.125 + 10 × 10 | 0.0002275 |
| Cursor | 100 × 5 + 20 × 0.5 + 10 × 30 | 0.00081 |
| Direct API | 5 × 5 + 2 × 30 | 0.000085 |

The result is 2,000,657 recorded tokens worth $14.001896 at the snapshot rates. The test swaps folder order and checks both runs. Cursor’s fictional invoice amount never enters this calculation.

The old Claude summary has a million additional cache writes. At five minutes they add $5. At one hour they add $8. The summary omits lifetime. Neither scenario changes the recorded total or the ranking. The estimator subtracts dated usage in each window with a day of timezone tolerance on either side. It keeps the largest remaining count per model and category. Independent windows can be undercounted and maxima can come from different snapshots. Repeated copies do not stack.

## Inspect the registry

Run `node bin/tokenbill.mjs --rates` without reading your logs. The command emits model identifiers, source URLs, dates from the pricing review, write lifetimes where documented, and standard and long rates in the order given by the columns array. Long pricing starts strictly above the listed input threshold. Cached input counts toward that threshold. Output does not.

A null rate means unavailable. The scanner prices supported categories and counts unsupported tokens separately. An unknown model contributes tokens only. Coverage measures the fraction of recorded tokens with prices. A fully priced set of records can still omit days. The snapshot values usage at standard API rates and cannot establish the amount paid.

## Test exports

After `npm ci --ignore-scripts`, run `npm ci --ignore-scripts --prefix scripts/qa` and `node scripts/qa/exports.mjs` with Node 24 and Google Chrome. The test adds eight small requests to exercise the activity and peak-day pages. Its local preview has no publication service. Set QA_CHROME to an installed Chrome for Testing executable when needed. Set QA_OUTPUT to an empty directory to retain fictional exports and screenshots. Playwright Core (Apache-2.0) and Prettier (MIT) are pinned in an isolated test lockfile. Neither is shipped with the CLI.

## Provider snapshot · 27 December 2026

[The reference table](../test/provider-rates.json) records model, standard rates, long rates, the exclusive input threshold and provider link. Each rate array follows input, output, cached input, short writes and long writes. These fixtures were compiled from provider documentation independently of the calculator. OpenAI long rates use the documented input and cache multipliers and output multiplier. The Grok threshold of 199,999 implements the provider’s inclusive 200,000 boundary.

The 12-hour GPT-5.6 Terra write is $5 per million tokens, or $10 in long context. The corresponding GPT-5.6 Luna prices are $0.50 and $1. Composer 2.5 Fast cache reads are $0.50 per million. Legacy Composer 2 and Composer 2 Fast cache reads remain unpriced because the archived announcement lists only input and output. Unknown retention periods remain unpriced for recorded writes. No change to historical assumptions is implied.
