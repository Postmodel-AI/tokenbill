# TokenBill

Your AI consumption recap: a restaurant bill, eight funny tiers and a certificate you can customise and download.

## Run from this checkout

Requires Node.js 18 or later. No runtime dependencies.

```sh
node bin/tokenbill.mjs
node bin/tokenbill.mjs --year 2026 --no-git
node bin/tokenbill.mjs --no-open
node bin/tokenbill.mjs --json --no-git
node bin/tokenbill.mjs --subs 200 --months 12
```

The default command reads local supported usage, writes `~/tokenbill-YEAR.html`, opens an isolated loopback preview in your browser and stays running until Ctrl+C or 15 idle minutes. The preview reveals the result automatically. Change my character opens the optional face/name picker. Choices are saved on this device. No age or identity is inferred. The library has 20 character assets plus a neutral prompt-key option; available choices vary by tier.

`--no-open` writes a self-contained HTML report and exits. Its customiser works offline; Save offline report downloads a new copy with your edits. Only the running local preview saves preferences for future terminal runs. The preview supports per-slide PNG downloads at 2160 × 2700, an offline report download and six-page printing / Save PDF.

A terminal command from an unpublished checkout is not proof that the npm registry or GitHub main branch already contains it. For a clean package test, use `npm pack`, then install the produced tarball in a temporary directory and run its `tokenbill` binary. Publish the release only after reviewing the tested commit.

## Supported usage and calculation

- Claude Code assistant usage records under `~/.claude/projects/**/*.jsonl`, deduplicated by request/message identity and streaming snapshots.
- Codex response-level usage deduplicated by response ID, with conservative support for legacy cumulative records under sessions and archived_sessions. Request input/cache/output categories are separate. Reasoning tokens already contained in output are not added again.
- Selected-year bounds use UTC event dates. Prior-year cumulative baselines are processed before attributing selected-year deltas. Known legacy fork replay, missing baselines, counter resets and unreconciled formats are excluded or marked incomplete.
- Lifetime Claude stats and T3 summary currency caches cannot establish exact dated per-category usage; they are not redistributed across a year. Legacy `--ssh` cache merging is disabled with an explanation, rather than silently double-counting it.
- Rates are a bundled, documented standard USD snapshot, including supported long-context bands and known cache durations. This is API-equivalent valuation, not actual payments or historical invoicing. Unknown models, unknown cache retention and unsupported data remain unpriced. No family-price guessing.
- No usage means no tier. Incomplete pricing means no definitive tier or leaderboard eligibility. Eight tiers run from Token Tourist to The Final Boss at $500,000 and above.
- Subscription payments are unknown unless `--subs` is supplied. They do not determine the consumption tier. A supplied zero remains zero.

The tool must read local JSONL files that can contain conversations to extract usage fields. Prompt text is never included in the report or submission. Private mode makes no application-level uploads, downloads no remote assets and needs no account. Installing through npm/GitHub itself uses the network. Git metadata scanning can be disabled with `--no-git`. Reports and preferences are saved with owner-only permissions where supported.

## Optional public receipts and leaderboard

Set `TOKENBILL_API_URL` or `--api` to your configured service base URL, then use Share or join leaderboard in the local preview. `--share` opens those choices; it does not upload automatically. Public-link creation and leaderboard entry have independent checkboxes. Publication requires sign-in and an explicit choice before aggregates leave the device.

The consent view shows the destination origin and public fields. The server verifies the submitting account, recomputes cost/tier using the same snapshot and accepts only known model aggregates. One active entry per account/year/personal-or-team scope/pricing version is updated, not appended. Repeated identical submissions are idempotent. Tied costs share rank. Public results include coverage and an as-of date. Entry lookup and deletion remain available after restarting and signing in again.

Entries are labelled self-reported local logs. GitHub sign-in identifies the account; it does not prove that editable local usage is genuine. No client signature or checksum is presented as proof of consumption.

## Host the optional service

1. Apply `web/supabase.sql` to the intended Supabase project. It revokes public access to the legacy table, quarantines those unowned rows and creates private account-owned storage with service-only RPCs.
2. Enable GitHub OAuth in that project. Configure the GitHub OAuth app callback to Supabase's auth callback. Add the supported loopback callback URLs to Supabase's redirect allowlist for the CLI PKCE flow. Restrict them to `http://127.0.0.1:<port>/auth/callback` using Supabase's supported redirect wildcard syntax; test the exact project configuration before release. No repository scopes are requested by TokenBill. Existing provider defaults must be reviewed.
3. Set server environment variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TOKENBILL_BASE_URL` (public service origin). Keep the service-role key only on the backend. The anon key is intentionally public for sign-in.
4. Run `node web/server.mjs` behind an HTTPS reverse proxy. `PORT` defaults to 3000 and `HOST` to 127.0.0.1. Static assets and API routes are served by this process. No Supabase credentials are bundled in the private CLI package.
5. Set the CLI's `TOKENBILL_API_URL` to that HTTPS origin. Test provider sign-in, a real authorised opt-in, public lookup and deletion in the configured environment before claiming a live service.

API requests have bounded bodies/timeouts, per-process anonymous request limits, database-backed account write limits and owner-scoped deletion. For multiple instances or serverless hosting, configure an edge/distributed IP limiter as well. Set `TRUST_PROXY=1` only behind a proxy that overwrites forwarded IP headers. The migration and application tests do not establish that production auth, redirects, HTTPS or proxy limits are configured.

## Verify

```sh
npm test
```

The suite uses synthetic homes, mocked auth and isolated loopback services. It does not scan real private histories or publish data. PostgreSQL integration checks are in `test/database-bootstrap.sql`, `web/supabase.sql` and `test/database.sql`; execute them with `psql -v ON_ERROR_STOP=1` in a disposable local database only. The bootstrap intentionally grants the legacy policy before the migration to prove it is revoked. Browser evidence and the exact reviewed commit are recorded in the handoff.

MIT licensed. Generated fictional character assets, approved restaurant backgrounds, Host Grotesk with its OFL notice and original Postmodel marks are included under assets/. Character images are illustrations, not likenesses of users. The npm package uses same-dimension WebP runtime exports; full PNG originals are retained in the source checkout.
