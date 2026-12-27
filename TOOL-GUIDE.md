# The whole bill, including the side projects

Use Node.js 24+ for SQLite and compressed logs. Run these commands from this checkout after `npm ci --ignore-scripts`. Use the checkout for unreleased pricing changes. The published installer uses the pinned release.

```sh
node bin/tokenbill.mjs --dry-run
node bin/tokenbill.mjs --year 2026 --by-model
```

The first command lists file counts without opening sessions. The second prints recorded and unpriced tokens per model, saves a private report, and opens it locally. Pick **Usage coverage & calculations** to check the sources and rates. A missing tool means no supported dated usage was counted for that tool. Check the year, the computer that ran the agent, and the paths below.

| Tool | Where the scanner looks |
| --- | --- |
| Claude Code | ~/.claude/projects, ~/.claude-api/projects and ~/.claude_api/projects |
| Codex | ~/.codex/sessions and ~/.codex/archived_sessions |
| Gemini CLI | ~/.gemini/tmp/*/chats, JSON messages and JSONL rows with timestamps and token counters |
| GitHub Copilot CLI | ~/.copilot/session-state/**/events.jsonl, session.usage_record events only. IDE completions and shutdown summaries are excluded |
| OpenCode | ~/.local/share/opencode/opencode.db message table or storage/message JSON files under the same directory |
| Cursor | Dated usage CSV in ~/.tokenbill/cursor or the file selected below |
| Direct API | Only an explicit local JSONL file with per-request usage |

## Cursor

Open [Cursor settings](https://cursor.com/settings), choose Usage and select the dates for your own account. Export a CSV with Date, Model, both input buckets, Cache Read, Output Tokens and Total Tokens. Keep the original file and timestamps. If you have multiple periods, put those CSVs in ~/.tokenbill/cursor. For one file, use its actual path.

```sh
node bin/tokenbill.mjs --cursor-csv "$HOME/Downloads/usage.csv" --year 2026 --by-model
```

The scanner ignores the CSV's dollar column. It uses standard token rates for comparable requests. Auto routes without a known model and writes without a known cache duration can contribute tokens without a price. Overlapping CSVs use the largest number of identical rows found in one file. Identical requests with no IDs cannot always be distinguished. Avoid combining different users or mixing edited and original exports.

## Claude history

Use `--history-writes 1h` to open the report with a one-hour cache-write estimate when older Claude summaries contain additional usage. The default opens on dated requests and offers a five-minute estimate. Summaries omit cache lifetime. The choice affects estimated exports only. Dates, ranks and recorded costs stay separate.

## Remote development

Mount your own remote home or backup privately. Pass its path with `--include-home "/Volumes/Backup/Users/me"`. Scan logs together. Adding completed reports can double-count synced sessions. Custom data directories outside the listed paths are not discovered. Do not copy credentials or cloud-sync private HTML.

## Direct API traffic

Use `--usage-jsonl requests.jsonl` for traffic separate from these tools. Each line needs a stable request ID, a UTC timestamp or an offset, a model ID and usage. Supported shapes include OpenAI text response usage, Chat Completions, Anthropic Messages with an added timestamp, and normalized counters. Example of the normalized format with synthetic counts:

```json
{"id":"req_example","timestamp":"2026-03-01T10:00:00Z","model":"gpt-5.5","usage":{"inputTokens":100,"cacheReadTokens":50,"outputTokens":12}}
```

Normalized input excludes cache reads and writes. Output includes reasoning once. Use cacheWriteTokens and cacheWriteLongTokens only when duration is known. Strip conversations, authentication and customer information before importing. Direct imports are private comparisons and prevent leaderboard eligibility. No cross-tool reconciliation is possible without shared request IDs. Exclude overlapping exports.

## Reading the result

- A token count is measured from the selected records. A dollar amount applies the bundled standard text API prices to supported counters. Tools, audio, storage fees, discounts and priority pricing can differ. The report cannot infer who paid.
- Browser-only ChatGPT and Claude.ai conversations do not supply supported billing logs here. No word-count estimates. Missing sessions can change both the total and the date your recorded usage crossed your payment.
- Use `--no-open` to save a private HTML report or `--json` for private automation. Only share the reviewed image or PDF. The report can contain model identifiers, dates and amounts.
- An empty year is not proof of zero usage. Check --dry-run on the machine that ran the agent. If OpenCode reports an unsupported database, check Node and the message schema. Cursor installation alone does not establish usage.

### Unified Cursor and Grok dashboard

If Cursor redirects to Usage & Billing, filter Usage events to your own Cursor and Grok Build records. Export intervals of at most 31 days. Verify the dates in each CSV. Place them in ~/.tokenbill/cursor. Use one export format per period. The unified importer deduplicates by Billing Item ID, skips unrelated products, and ignores the email and contracted amount columns. Do not mix team or shared-account files with personal exports.

TokenBill values Grok 4.7 High Fast at the standard [Grok 4.7 API rate](https://docs.x.ai/developers/pricing), without the Cursor-only Fast premium. Reasoning presets use the base model for matching named variants. Unknown routes, Composer and cache writes with unknown duration remain unpriced. The comparison covers text tokens only.

## Several accounts, profiles or computers

A model name identifies a model. A profile identifies a folder. Neither proves which subscription paid for the request. Switching accounts can leave requests together. A single subscription can also appear on several devices. This scanner never reads sign-in credentials to infer payments.

Use --dry-run to check which folders contain records. The CLI includes CLAUDE_CONFIG_DIR and CODEX_HOME when set. It also checks sibling profile folders with a dash, dot or underscore after .claude or .codex. Session logs ending in .jsonl.gz and .jsonl.zst count alongside plain JSONL. Add any other profiles explicitly. Pass the parent of projects for Claude and the parent of sessions for Codex. Repeat --include-home for further mounted homes.

```sh
node bin/tokenbill.mjs --claude-dir "/path/to/profile" --codex-dir "/path/to/codex" --include-home "/Volumes/Backup/Users/me" --by-model
```

All matching models in the selected logs are counted together by tool. Claude snapshots are reconciled using request and message IDs. Codex uses response IDs or reconciled session counters. Avoid mixing rewritten identifiers with originals. Unknown prices remain visible in the token count. The scanner compares Claude daily activity with retained request dates. A gap may reflect a timezone boundary, missing logs or other activity. It cannot safely assign a dollar amount from a summary alone.

For subscription break-even, enter each monthly price once per period in the selected year. This synthetic example has three subscriptions, two of which overlap in February and all three in March.

```sh
node bin/tokenbill.mjs --year 2026 --plan 20@01-03 --plan 30@02-03 --plan 15@03-03
```

This example totals $135. Use actual paid months, including months without activity. Split changing prices into separate periods. Do not combine --plan with --subs. For irregular bills enter the actual total directly in the private report. A payment missing from the logs is unknown, never assumed to be zero. Monthly edits are separate what-if comparisons and do not rewrite the full-report total. Payment comparisons are excluded from exports unless explicitly selected.

### Private Claude account check

Run `node bin/tokenbill.mjs --by-account --year 2026 --include-home /path/to/second/home` for JSON on stdout. Omit the second home for one computer. Keep this output private. The default report omits account breakdowns.

In `claudeAccounts.months`, each position in `accounts` represents the same anonymous session owner across months in this run. Positions can change when owners are added or removed. A null means no matching usage was found. Multiple owners for one request go to `conflicting`. Requests with no owner evidence go to `unknown`. Both categories are counted once. Session ownership cannot establish who paid or which login made each request. The scanner never adds summary amounts. Missing activity dates compare summary dates with UTC request dates across accounts. They can reflect time zones, missing logs or activity without billable requests.

### Recorded usage and historical estimate

Run `node bin/tokenbill.mjs --historical --year 2026` for a terminal comparison. Add `--include-home /path/to/another/home` for a second Mac or backup. Add `--json` for anonymized per-model additions. This mode does not open a preview or publish a result.

Recorded dollars use priced requests. The historical estimate starts with those dollars and adds possible missing Claude usage. TokenBill accepts summaries with first session, last computed and activity dates within the chosen year. It subtracts deduplicated Claude counters from all profiles in each summary window, allowing one day on either side for time zones. It keeps only the largest positive remainder per model and token category across summaries. That assumes maximum overlap and can miss independent usage. Repeated counts inside a single summary can still inflate the estimate.

The default estimate uses the bundled standard rates with five-minute cache writes. The one-hour comparison changes only the additional writes. Neither scenario reconstructs exact historical prices, missing Codex or Cursor usage, or subscription payments. The estimate stays separate from monthly figures, account totals, share cards and ranking.

### What counts as time together?

The private report counts distinct local dates with Claude Code or Codex activity. These can include agent requests. Claude also contributes dates from daily activity summaries and timestamps from history.jsonl. Preserved history from another computer can add days without adding any dollars. The bill uses UTC request dates, so its day count can differ.

The interaction estimate sums gaps of at most 15 minutes between consecutive input events for the same tool. Events from all selected computers share one timeline per tool. Idle gaps above the threshold and time after the last input are excluded. An input may come from automation. This is a rough indicator of interaction time, not measured screen time. Never add hours across tools as if they could not overlap.

Activity slides use aggregate counts, never individual prompt times. A recent activity card uses this quarter through the scan date, or up to 90 days if the quarter is under four weeks old. Other cards can highlight weekends or streaks. Missing history can make a day look inactive.
