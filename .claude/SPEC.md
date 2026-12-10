# TokenBill terminal release implementation plan

Base: 414df1140852e4d30d58ba1c1a05b117d76e6bdf. Owner authorised planning, review and implementation in this chat. Approved visual source: tokenbill-final-design-v2. No live publish/deploy required for this implementation.

## Decisions and plan review
- Preserve Node 18+ ESM, zero runtime dependencies, built-in test runner, HTTP/crypto/readline APIs and the existing Supabase approach. Browser UI uses native dialog, buttons and SVG; no new UI/auth framework adopted. These are platform reuse decisions, not unvetted library selections.
- Canonical numeric usage excludes prompt content from reports and uploads. JSONL parsing necessarily reads local records; replace the misleading claim that prompt-containing files are never read.
- Prefer timestamped Claude/Codex usage records; deduplicate request/message IDs and Codex session cumulative deltas across copied logs. Never redistribute lifetime cache totals into an arbitrary year. Cache-only or unknown-model data is reported as incomplete, never silently repriced or given a definitive tier.
- Version a documented standard-rate snapshot, separate cache read/write and 5m/1h creation, exclude unknown rates. Current snapshot valuation is not historical invoicing; record this in every report. Per-request long-context rates need correct handling or an explicit exclusion.
- No usage means no tier. Incomplete pricing means provisional lower-bound cost and no leaderboard eligibility. Zero actual subscription cost is a valid supplied value; unknown subscriptions remain null.
- Local preview is loopback-only, token protected, origin/host checked, bounded in size and lifetime. --no-open saves a self-contained customisable report; --json exits cleanly. Save display preferences locally with restrictive permissions.
- Use approved 20 characters plus neutral monogram. Age/presentation is visual choice; no inference. Six choices are only present for Sponsor today. Persist appearance family across tier changes when possible, disclose available choices rather than promise 48 finished assets.
- Private downloads require no identity or uploads. Public receipt and leaderboard are independent explicit opt-ins. Authenticate publication using Supabase GitHub OAuth PKCE; hold state/token locally, request minimal identity, no repo permission. Server verifies identity, recomputes from aggregate counts, never trusts cost/tier. One active entry per account/year/scope/pricing version; atomic rate limit/upsert; tied ranks; owner delete; public safe projection.
- Trust label is self-reported local logs. Authentication does not verify usage. Unknown/incomplete submissions fail closed. No client secret shipped; service role stays on backend.
- New Supabase migration and host configuration are delivered and tested with mocks/local services; production availability is not claimed without configured deployment.

## Ordered tasks
- [x] 1. Write regression fixtures/tests for dates, duplicates, cache semantics, model switches, unknown rates and eight tier boundaries.
- [x] 2. Implement canonical scanner/pricing and eight tiers; reconcile daily/model/source totals and coverage. Test Git year bounds, SSH handling and T3 fallback without overlap.
- [x] Checkpoint A: accounting tests pass, independent plan review issues resolved.
- [x] 3. Integrate approved assets, automatic receipt/carousel and live avatar/name customiser, persistence and image/HTML/print export. No fixture values in real results.
- [x] 4. Wire strict CLI flags, loopback preview, no-open/headless mode, explicit publication consent and recovery. Terminal invocations and packed install verified.
- [x] 5. Implement authenticated opt-in hosted receipts and leaderboard, safe schema/migration, live leaderboard UI, idempotency, rate limits, deletion and deployment instructions.
- [x] Checkpoint B: local private/public flows and validation/recovery tested; auth/backend limitations recorded.
- [x] 6. Run browser journeys at desktop and mobile against synthetic homes; verify controls, downloads, reruns, errors and no private outbound traffic. Inspect screenshots.
- [x] 7. Review correctness/security/database, fix findings, mutation-check critical regressions, package final patch/source and handoff with exact commit and limits.

## Verification
node --test; syntax checks; fixture-backed CLI subprocess tests; HTTP API tests with injected authenticated identity and database adapter mocks; local browser interaction against isolated fixture home; npm pack plus clean temp install/run. Use injected clock/home to avoid scanning private files during testing. Exact working commit recorded before browser review. No approved home-base mapping for this repository, so browser verification is explicitly local fallback.

## Gaps identified in plan review
Historical cache totals cannot safely provide dated per-category usage. Exclude rather than invent distribution. Claude streaming snapshots need last snapshot per request/message identity. Codex cumulative counters require processing boundary events before the selected year. Counter resets and copied-session forks require explicit diagnostics. App cannot force every age/skin/presentation combination from existing assets. Public identity/consent data is private even if ranking fields are public. Package must include UI, font and avatars, and no demo receipts or personal scan data. Uploaded aggregates are editable, so never call them verified.

## Independent review amendments
Preserve canonical context band and cache-duration categories through aggregation and server recomputation, including nonstandard service tiers. Migrate from existing public schema: revoke old public policy/privileges and quarantine unowned legacy rows. Offline customisation updates exported copies; only loopback preview saves CLI preferences. Cover cancelled/expired OAuth, invalid state/PKCE, timeout, in-flight duplicate publish and owner deletion. Tokens remain memory-only and never enter report/preferences/URLs/logs.

## Completion evidence
39 Node regressions pass, actual isolated PostgreSQL 17 migration/privacy/idempotency/tie/rate/ownership checks pass, and the final isolated local Chrome journey passes with zero script exceptions and zero external requests. Browser checks cover offline export/reopen including hostile display text, PNG 2160 × 2700, six PDF pages, desktop/mobile picker, empty states, mocked PKCE sign-in/owned-entry deletion with an ineligible current report, and the hosted shared plaque using real web/API code plus mocked Supabase RPC. Exact runtime commit: 051d09054820a1f1cfb86d127abd39baea9c9890. Code/database/security reviews resolved all required findings. Fork-exclusion mutation was caught by the regression suite. Package smoke checks pass from a clean local install.

Production configuration remains outside the completed local implementation: no Supabase environment variables or publication URL are configured in this environment, no live GitHub OAuth sign-in has been performed, no migration has been applied to production, and no GitHub/npm publication or deployment has been performed. Windows/Linux and remote home-base browser journeys were not verified.
