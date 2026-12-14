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


---

## Extension: CLI reveal and guest sharing, 10 December 2026

# TokenBill: CLI reveal, private sharing and optional guest ranking

Status: implementation plan only, 10 December 2026. No runtime changes, new dependencies, email sends, production migrations or deployment in this planning pass.

Source inspected: `codex/tokenbill-terminal-flow` at `aebe206eb691e9674b8204d65e0c1be9dcda5a39`. The completed implementation history in `.claude/SPEC.md` remains intact. This extension supersedes its GitHub-required publication decision and the signup-first flow in PRODUCT-FLOW.md; it does not invalidate the earlier implementation/test record or make those tests evidence for the new features.

## Outcome

Social post → public GitHub README → one versioned command → automatic local scan → automatic browser reveal → optional character/name change → immediate export or social handoff. Optional “Share with my ranking” creates a guest identity and publishes only the reviewed fields. Verified email is optional recovery after publication.

An optional Postmodel landing can point to the same command and example, but is not a launch dependency. GitHub is a fully supported front door, as Winston requested. The proposed Postmodel routes are not live today.

## Experience decisions

- Keep the restaurant bill, wall plaque certificate and friendly tier characters. Use the existing Paper result composition as the starting point: https://app.paper.design/file/01M9GEHNP8EZT8TE7NK8EDQZH0/Pa1. Before porting, revise the community invitation for guest publication and add the publication/recovery states in Paper. Do not redesign all carousel artwork.
- Terminal: precise source discovery, recorded coverage and genuine progress. Use restrained Host Grotesk-equivalent terminal defaults, spacing and one accent; no raw HTML styling assumptions. Respect TTY, NO_COLOR, redirected stdout and JSON mode. No fake percentage or streamed jokes while parsing private records.
- Browser: show the bill immediately; one selected slide, filmstrip, inline name/character, visible social actions. Name is optional, can be a pseudonym, and is never inferred from Git configuration.
- Private generation/customization/export does not require email, GitHub, guest identity or hosted service. A guest record is created only after the user deliberately starts public participation; do not describe the backend as creating no account at all.
- First public panel: editable pseudonym, chosen image, source coverage, ranking metric, exact public-field preview, separate public-certificate and leaderboard choices, and one Publish action. Both choices start unchecked. The “Share with my ranking” shortcut explains both choices rather than silently granting public-link consent.
- After confirmed publication: show actual rank, participant count and time, enable ranked certificate/image/PDF and public URL, then offer “Keep access on another device — add email (optional).” The email step never blocks downloads or publication success.
- Email means account recovery only. No marketing signup and no message sent until requested. Prefer a short verification code entered in the current report for initial guest linking; this avoids a phone opening a link that expects the laptop's loopback callback. Later hosted sign-in may offer a magic link or code.

## Real usage and ranking

Recorded token counters are the primary consumption evidence. Never fabricate missing periods, infer annual totals or call a price-table calculation money paid. Report the exact retained date range and supported sources. “Complete” means internally readable/consistent records within the declared local scope, not proof of all activity across devices or deleted history.

Separate `usageQuality`, `pricingQuality` and `billingSource` in the contract. Unknown prices should not hide known token counters. Tokens include the supported input/output/cache categories with a documented, deduplicated definition; they are not unique human words or a direct measure of compute, energy or productivity.

Proposed public board: **Recorded tokens** as the default real-consumption view, plus a separate **API-equivalent value** view for the biggest-bill comparison Winston previously wanted. Do not compare dollars and tokens in one ordering. No actual-spend board is available until provider billing imports exist. This metric distinction is a product proposal to review, not a claim that Winston already approved changing the previous cost ordering.

The eight existing dollar thresholds remain API-equivalent-value titles, clearly labelled. Do not silently reinterpret them as token thresholds. A report with unknown pricing can show recorded tokens but no definitive cost title. Source-incomplete usage stays private/exportable but is excluded from definitive public ranking. Provider billing import and genuinely provider-verified badges are a separate future feature.

Public ranks use a fixed year, personal/team scope, metric and definition version. Ties share rank; the next rank skips accordingly. New submissions can change ranks. Every downloaded ranked asset says “#N of M participants · as of [date/time]” and identifies the board. The hosted page can show current rank. No fake percentile of all AI users.

## Ownership architecture

Reuse **Supabase anonymous sign-in**, not a home-built claim-token database. A guest gets a private Supabase user ID; the existing backend can validate its bearer token and keep service-role-only database writes. An anonymous signed-in user is distinct from the public `anon` key. No service-role key is shipped in the CLI.

Keep access/refresh credentials in the Node local-preview process and a separate, destination-specific auth store under `~/.config/tokenbill/`, not report HTML, preferences, browser localStorage, URLs, analytics or logs. Directory 0700 / file 0600 on POSIX; document Windows ACL limits and test the supported storage fallback. Use atomic writes, no symlink following, a cross-process refresh lock and restrictive failure behavior. A guest identity is tied to the configured service; never send a stored credential to a newly supplied `--api` host.

Persist refreshed credentials atomically, serialize refresh operations and test interrupted rotation. An ambiguous refresh failure must not silently create a new guest or duplicate an entry. Ownership survives normal reruns using the saved session, but cannot be promised after lost/revoked/expired credentials. Without verified recovery, losing the local credential can lose access. Explain this before publication and offer optional email afterward. A public receipt ID is never a management credential.

Supabase session/auth network traffic starts only after the relevant user action. A closed hosted backend never breaks local exports. Existing GitHub owners keep their records and may continue signing in; guest support is additive.

### Email recovery and conflicts

Link email to the existing guest ID using the provider's verified conversion flow, then refresh/persist the session. Typing an address is not proof of ownership. Never put an email or email hash in the public receipt/board response. Require verification, bounded retries and resend cooldown; keep a generic response that does not expose whether an address exists.

If the email already belongs to an account, do not overwrite or automatically merge that account's entry. Let the user sign into it, while preserving the original guest credential for guest-entry deletion. Initially keep both identities separate rather than building a risky merge feature; explain the situation. A future transfer would require proof of both identities plus explicit conflict selection and an atomic transaction.

Hosted management uses a separately secured session and can delete existing owned entries without uploading a new local report. Recovery must work even when this year's scan is empty or ineligible. Removing an entry immediately removes it from board/public routes; downloaded images and third-party posts cannot be recalled.

## Data boundary and proposed API changes

Local: log parsing, canonical counters, slides, avatars, exports and private report. Files containing prompts may be parsed locally; content must not enter output payloads. Disable broad Git repository scanning by default; make any future Git statistics explicitly opt-in.

Public submission allowlist: schema/usage-definition/pricing versions, year, scope, coverage, supported model/category/band aggregates, chosen pseudonym/avatar and explicit visibility. The server derives totals, metric eligibility, cost/title when possible, and rank. Strip unknown properties. Do not send daily patterns, prompts, local paths, repo identities, subscription assumptions or refresh credentials as report data. Public projection contains only reviewed fields. Infrastructure still sees network metadata; do not promise complete anonymity or literally zero data collection once published.

Proposed routes, finalized after the auth spike:

| Surface | Routes / behavior |
| --- | --- |
| Local preview | guest-session creation, auth status, email-link request/verification, publish/update/delete; all remain token/origin/host protected |
| Hosted API | extend existing submit/mine/delete and receipt/leaderboard routes; add versioned metric filters, current-rank response and owner recovery as needed |
| Public pages | existing `/r/:id` certificate and board; add safe Open Graph PNG preview, owner management route and recover-access flow |

Use the existing provider auth endpoints through a small adapter. Do not create a guest-minting proxy that collapses all users onto one server IP or bypasses provider rate limits. The spike must establish a supported client-IP/CAPTCHA flow for hosted serverless deployment, plus configured redirect URLs and SMTP. The challenge, if required, appears only during publishing, never private scanning. No per-request admin-key workaround.

Database: additive migration preserving existing owners/entries, versioned metric queries and safe projections. One active entry per owner/year/scope/report definition, plus compatible pricing version where needed. Transactional idempotency, repeat-delete behavior and concurrency tests. Old clients retain their original labelled behavior or get an explicit upgrade message; never silently reuse the old cost rank as a token rank.

## Ordered task list

- [x] G1: Establish real-usage, pricing and ranking contracts.
- [x] G2: Make CLI discovery narrow, transparent and polished.
- [x] Checkpoint A: counter fixtures, source/coverage wording and zero-upload private scan pass.
- [x] G3: Revise the existing Paper result for guest publication/recovery.
- [x] G4: Port the result stage and inline customization.
- [x] G5: Deliver one local PNG/ZIP export pipeline.
- [x] G6: Deliver direct carousel PDF export.
- [x] G7: Wire platform preparation panels and truthful handoffs.
- [x] Checkpoint B: private result/customization/export works without network or identity.
- [ ] G8: Prove guest auth, persistence and renewal in a configured test environment.
- [x] G9: Publish an owned guest entry with explicit consent and versioned rank.
- [x] G10: Implement owner update, unlist and deletion across reruns.
- [x] Checkpoint C: two guests cannot manage one another; migration and idempotent retry pass.
- [ ] G11: Add verified optional email recovery and hosted management.
- [x] G12: Render ranked assets and safe public link previews.
- [x] G13: Add durable abuse limits, reporting and operational cleanup.
- [x] G14: Prepare GitHub-first onboarding and reproducible release artifact.
- [ ] Checkpoint D: independent code/security/database review and full user journey at exact candidate commit.
- [ ] G15: Complete configured staging acceptance and launch handoff.

## Task details

### G1: Usage contract — medium
Dependencies: none. Files: `src/scanner.mjs`, `src/submission.mjs`, `src/slides.mjs`, `test/scanner.test.mjs`, `test/submission.test.mjs`.
Acceptance: separate usage/pricing/billing provenance; keep counter dedup and source coverage correct; document both board metrics and retain the existing eight cost-title thresholds.
Verification: focused counter/submission tests for unknown rates, missing records, duplicated/fork history and year boundaries; fixture CLI JSON reconciles category/model/day totals. New tests must precede the logic change.

### G2: CLI first-run — medium
Dependencies: G1. Files: `bin/tokenbill.mjs`, `src/git.mjs`, proposed `src/terminal.mjs`, `test/cli.test.mjs`, `README.md`.
Acceptance: no default Git scan; source/coverage/progress and launch fallback are clear; JSON/non-TTY/NO_COLOR remain clean and offline mode exits.
Verification: fixture-backed subprocesses plus real terminal review; block outbound network during scan and inspect the opened loopback result. Test missing logs and malformed/unreadable files.

### G3: Paper states — small
Dependencies: G1. Files: Paper file above and its exported design/click specification.
Acceptance: publish payload preview, post-publication rank/recovery and failure states extend the existing artboards; all actions map to built/proposed behavior; desktop and phone states remain readable.
Verification: inspect Paper screenshots and actual Host Grotesk; record spacing, typography, contrast, fit, focus/keyboard design and privacy wording. Follow the Postmodel design review/port sequence.

### G4: Results shell — medium
Dependencies: G2/G3. Files: `src/render-report.mjs`, `src/report-ui.mjs`, `src/report.css`, proposed `test/report-ui.test.mjs`.
Acceptance: selected stage/filmstrip and inline name/available-avatar controls match Paper; certificate reflects edits; keyboard/phone/offline report work without identity.
Verification: export Paper JSX/computed styles, port exact values, then real-browser journeys at desktop and phone with empty/typical/long names and reduced motion. Do not use screenshots to infer implementation measurements.

### G5: PNG and ZIP — medium
Dependencies: G4. Files: proposed `src/exports.mjs`, `src/report-ui.mjs`, `package.json`, lockfile, proposed `test/exports.test.mjs`.
Acceptance: one selected PNG or one numbered-image ZIP, prepared entirely locally with actual font; editable caption text included; progress/retry/cancel and stale-export invalidation work.
Verification: exact-version OSS/license/security review and small spike before adopting a library; decode PNG dimensions, inspect ZIP contents and edited character, test memory limits and repeat exports in the real browser.

### G6: Direct PDF — medium
Dependencies: G5. Files: `src/exports.mjs`, `src/report-ui.mjs`, `package.json`, lockfile, `test/exports.test.mjs`.
Acceptance: a real direct six-page PDF download, correctly ordered, no browser print steps or uploaded rendering; actual font/artwork retained; print remains secondary fallback.
Verification: pinned candidate spike and whole-tree audit; inspect PDF page count, rasterize every page and review mobile text readability and customization parity. If the candidate fails, keep the task open rather than substitute a misleading Print button.

### G7: Social handoffs — medium
Dependencies: G5/G6. Files: proposed `src/sharing.mjs`, `src/report-ui.mjs`, `src/render-report.mjs`, `src/report.css`, proposed `test/sharing.test.mjs`.
Acceptance: visible LinkedIn/X/Instagram actions prepare useful assets/caption without login; native share uses capability checks and fresh user activation; no completion claim after merely opening a composer.
Verification: denied clipboard, blocked popup, absent app, unsupported file sharing, user cancellation and offline file flows; confirm no localhost/token/file path in a platform URL. Do not submit a real social post during tests.

### G8: Guest ownership spike — medium
Dependencies: G2; can start after Checkpoint A. Files: proposed `src/identity.mjs`, proposed `src/auth-store.mjs`, `src/preview.mjs`, proposed `test/identity.test.mjs`, `.env.example`.
Acceptance: guest created only after public action; Node-held persisted destination-bound auth survives restart/refresh; genuine configured Supabase anonymous signup/challenge and email-conversion feasibility demonstrated.
Verification: sandbox Supabase auth round-trip, restrictive credential storage, multi-process refresh/restart, signout/expiry/lost store and changed API host. Mock tests do not count as proof the configured flow works. Fail fast here before broader public UI implementation.

### G9: Guest publication — medium
Dependencies: G1/G8. Files: `src/preview.mjs`, `web/api/service.mjs`, `web/api/handler.mjs`, new additive migration under `web/`, `test/api.test.mjs`.
Acceptance: validate real guest bearer owner; derive totals and metric-specific rank server-side from allowlisted consented data; preserve current owners and enforce atomic idempotent publish.
Verification: actual isolated PostgreSQL migration from previous schema, two-owner permission tests, concurrent identical publishes, uncertain timeout/retry and no pre-consent usage upload. Reject expired/malformed identity and client-supplied cost/rank.

### G10: Owner management — medium
Dependencies: G9. Files: `src/report-ui.mjs`, `src/preview.mjs`, `web/api/service.mjs`, migration functions, `test/preview.test.mjs`.
Acceptance: update/unlist/delete own entries on rerun; explicit confirmation for modifying public appearance; management remains available with empty or unpriced current scan.
Verification: cross-owner denial, repeated deletion, rerun with changed coverage/tier, lost session and refresh failure. Publicly deleted IDs return not found and owned list updates immediately.

### G11: Optional email recovery — medium
Dependencies: G10. Files: `src/identity.mjs`, `src/report-ui.mjs`, proposed hosted management page/module, `web/api/service.mjs`, `test/identity.test.mjs`.
Acceptance: optional verified code/link converts the same guest owner; hosted recovery can manage entries without local logs; existing-email conflicts never overwrite or merge records automatically.
Verification: configured test email delivery/verification, invalid/expired/replayed code, resend throttling, cross-device return, existing-account collision and post-conversion session refresh. Use test inboxes only, no real recipient email in this planning task.

### G12: Ranked artwork and public preview — medium
Dependencies: G7/G9. Files: `src/public-certificate.mjs`, `src/slides.mjs`, `web/receipt.html`, public preview endpoint, certificate tests.
Acceptance: same character/name across private and hosted assets; rank/metric/participants/time truthful; Open Graph public raster contains no secret or private management URL.
Verification: tie/one-entry/top-100-beyond/changed-rank cases, response safe projection, all export formats and delete/unlist cache invalidation. Static assets remain labelled snapshots.

### G13: Guest abuse controls — medium
Dependencies: G9/G11. Files: `web/api/handler.mjs`, additive migration, proposed maintenance script, `.env.example`, API/database tests.
Acceptance: shared durable signup/publish/email/report limits, bounded display text and moderation controls; explicit participant trust label; cleanup distinguishes abandoned empty guests from live owned records.
Verification: creating fresh guests cannot bypass IP/service-wide limits; shared IP behavior is reasonable; moderator unlisting and report throttling work. No naive auth-user cleanup that cascades active entries. Set retention and deletion/cache behavior in deployment docs before launch.

### G14: GitHub-first release path — medium
Dependencies: Checkpoint B, G12/G13. Files: `README.md`, `package.json`, release workflow, `.env.example`, `web/index.html`.
Acceptance: README example → exact published version command → local reveal is complete; permissions/privacy/data coverage explained plainly; versioned artifact includes source, licenses and no user data or auth store.
Verification: clean tarball install on supported Node LTS versions and target operating systems, checksum/provenance/dependency inventory, fixture scan and export from the installed package. Optional landing uses the same tested command; no requirement to clone or provide GitHub access.

### G15: Acceptance and launch handoff — small
Dependencies: all checkpoints. Files: release acceptance record and deployment/handoff documentation.
Acceptance: exact candidate commit reviewed; staging proves no-account local flow and real guest publish/recovery/delete; identify domain/API/SMTP/CAPTCHA configuration and supported platforms truthfully.
Verification: appropriate Node suite, actual PostgreSQL migration/permissions, configured staging auth/email and browser desktop/mobile journeys with saved screenshots/exports. Use remote workflow where mapped; TokenBill currently has no eligible repository mapping, so report any local fallback. Public release/deployment is a separate concrete launch action, not silently included in planning.

## OSS reuse decision, checked 10 December 2026

No package installed or chosen for integration during planning. Existing Node crypto/fs/fetch, native browser capabilities and Supabase service are retained. The official provider API is preferred over a second auth framework or custom credential-verification service.

The mandatory oss-check script initially could not reach external registries in the sandbox; the read-only network-enabled retry completed. Results below are metadata/security screening, not stack/browser spikes or a complete dependency-tree audit:

| Candidate | Checked version | Adoption | License | Script result / follow-up |
| --- | --- | --- | --- | --- |
| supabase/supabase, existing service | current repository | 115,961 stars | Apache-2.0 | PASS; pushed 10 Dec, Scorecard 7.1. Reuse existing service; configured anonymous-flow spike still required |
| parallax/jsPDF | jspdf 4.2.1 | 31,321 stars; 22,936,901 weekly downloads | MIT | WARN: revived release history, low recent contributor activity. No known OSV issues reported for this version; maintainer verification and browser spike required |
| 101arrowz/fflate | fflate 0.8.4 | 3,127 stars; 179,955,298 weekly downloads | MIT | WARN: release only three days old, revived history, Scorecard 3.5. Do not install this version now; vet an eligible older exact version or wait, then spike |
| Stuk/jszip | jszip 3.10.2 | 10,408 stars; 79,942,065 weekly downloads | MIT OR GPL-3.0-or-later | WARN: confirm MIT license route, revived history, Scorecard 4.3 and low recent activity. Candidate only |
| Custom PDF/ZIP or custom guest auth | none | baseline | project-owned | Rejected as the starting point: generic format/auth plumbing has maintained reuse candidates. Existing print fallback is insufficient for direct download |

All new dependencies must be at least seven days old, exact-pinned, license/maintainer verified, spiked against the self-contained report and audited with their transitive tree. Keep notices and place each behind the export adapter. No React migration solely to generate a PDF. No claim that metadata checks make the CLI safe.

## Review: gaps resolved before implementation

1. **Guest is not anonymous to infrastructure:** technical owner and network metadata exist; no email required is the accurate promise.
2. **Private output must exclude credentials:** the original idea of a management link in a receipt could leak; auth lives only in a separate protected store/session.
3. **Local persistence is not guaranteed permanent recovery:** refresh failures, lost configuration and a new device need explicit UX. Email remains optional.
4. **Existing-email collision:** verification of an address must not steal or silently replace another owner's entry; defer merges.
5. **Ranking can go stale:** images are timestamped snapshots, live page shows current position, and the metric is explicit.
6. **Real usage is not actual spend:** retain recorded counters and missing-data notices; separate optional API valuation and future billing sources.
7. **Different anonymous users can be one person:** uniqueness is per technical owner, not one human. Rate limits and moderation reduce abuse; they do not prove global fairness.
8. **Backend/network failure:** local exports always work; failed publishing returns to the intact report and a retry is idempotent.
9. **Email is operational scope:** configure a suitable test/production sender, provider limits and templates before claiming recovery works. No send is authorized by this plan alone.
10. **Deployment costs/availability:** actual public host, region, operational retention and email/CAPTCHA configuration remain launch requirements; no invented live URLs or participant counts.

## Plan validation and handoff

Every task has explicit dependencies, a bounded file group, acceptance and verification. Existing incomplete unrelated plans were not replaced; the current earlier SPEC was checked and its tasks are complete. No new task is checked off based on old tests. Before runtime changes, obtain the owner's review of the plan and resolve the proposed ranking-metric distinction. The next implementation slice is G1/G2; guest auth feasibility G8 is deliberately early enough to prevent investing in an unworkable public journey.

Provider references checked:
- https://supabase.com/docs/guides/auth/auth-anonymous
- https://supabase.com/docs/guides/auth/auth-anonymous/convert
- https://supabase.com/docs/guides/auth/rate-limits
- https://supabase.com/docs/guides/auth/sessions

Coordination: same Executive Actions outcome `432b9dbb-06dc-8122-b1e5-f5864ddda7ff`. Required local AGENT-REPORTING.md contract remains unavailable; preserve this pending update in the existing local handoff, with no claimed Notion write. Winston owns product/visual acceptance; implementation remains next.


## Guest-sharing implementation evidence, 11 December 2026

Runtime candidate `de8396e` on `codex/tokenbill-terminal-flow`. Completed code slices are checked above. G8 and G11 remain unchecked because their configured Supabase/SMTP/CAPTCHA acceptance tests cannot run without a real staging configuration; guest persistence, refresh, code-linking, recovery APIs/UI and CAPTCHA recovery are implemented and covered by injected-provider tests. G15 remains open: no live service, publication or deployment is claimed. Checkpoint D awaits configured-service acceptance despite clean local reviews.

Evidence: 55 Node tests pass on the worktree; actual isolated PostgreSQL17 migration/permissions/ownership/ties/metric-consent/repricing/legacy-retirement/limits assertions pass. The original test cluster rejected two role guesses; work stopped and Winston explicitly approved a fresh disposable cluster with a configured role. The new cluster passed and is stopped at handoff.

Final isolated Chrome checks at runtime commit pass: actual Host Grotesk, desktop branding with official platform logos and original Postmodel wordmark, inline appearance/name edits, PNG2160×2700, direct six-page PDF, one ZIP with six numbered PNGs, offline save/reopen, stale LinkedIn-to-X preparation race, mobile fallback and no-service recovery. Zero external requests during the private journey. All six PDF pages and the real raster public plaque inspected. Clean local tarball installation passes JSON, offline report, preview startup and all20 avatar assets. npm audit reports0 known vulnerabilities in the current tree.

Review fixes include preserving authoritative cache writes, nulling unpriced monetary median, same-owner refresh validation, durable legacy supersession on modern publish/delete, owner locking before legacy checks, fresh CAPTCHA retries, hosted recovery challenge CSP, stale export invalidation and hoisted dependency resolution. Direct third-party packages are exact-pinned with notices. Official CI actions are pinned to immutable v6.0.0 commits; that workflow has not run remotely.

Deliverables and complete review/launch limitations: outputs/tokenbill-guest-sharing/HANDOFF.md in the owning chat workspace. Node24/macOS/Chrome tested; other runtime/platform matrices not certified here. No GitHub push, npm publication, production migration, social post or live email send.


## Usage-first reveal refinement, 11 December 2026

Owner accepted the critical UI review. Extend the existing implementation; no new dependencies, identity changes or deployment.

- [x] Lead bill/certificate with recorded tokens; itemize input, cache and output. API-equivalent value stays secondary and labelled.
- [x] Replace inline editing with focused native dialog, live certificate preview and explicit Done. Preserve private/offline preference editing.
- [x] Explicit Bill/Certificate/Carousel download and platform preparation; exact selection survives export. Full carousel PDF/ZIP remain discoverable.
- [x] Adaptive 3–6 slides: multi-tool/model menu sorted by recorded tokens; daily highlight only with at least five active days and 1.5× median; cache only at 20% input reuse. Certificate always second last.
- [x] Stable certificate ID lookup in UI and public renderer; no fixed index assumptions. No filler statistics or invented percentages.
- [x] Paper desktop and personalization artboards, official logos, existing approved artwork and actual Host Grotesk. Port exact design values.
- [x] 66 Node tests; real isolated local Chrome, 3/6-page PDF and ZIP exports, four/five-slide certificate interaction, offline editing, pending-platform race, actual font and zero private external requests.
- [x] Exact runtime commit `de1d02e`: 66 tests, 3/6-slide real browser/export regressions, empty/4/5-slide states, caption-only fallback and clean tarball installation pass. Code/security review found no remaining required findings. Deliverables: outputs/tokenbill-reveal-v2/HANDOFF.md (chat workspace).

Configured Supabase/SMTP/CAPTCHA/HTTPS, platform/Node support and launch gates above remain open. No remote browser mapping exists for TokenBill; local isolated Chrome is explicitly fallback evidence. No public release, push or live social posting is authorized by this refinement.


## Final carousel polish, 11 December 2026

Owner requested a simple finished result after rejecting extra behavior classifications. Keep the approved restaurant artifacts and eight-tier logic. Two fresh, isolated simulated feed readers inspected the six-slide contact sheet; both favored receipt/certificate and flagged API-value ambiguity. These are editorial hypotheses only, not customer evidence.

- [x] Shorter slide copy and readable model names without merging model identities. Peak/cache calculations unchanged.
- [x] Larger certificate character, title and roast; three sharper tier roasts. Keep the strong existing jokes.
- [x] Explicit actual-payment distinction on bill/certificate. Existing optional public ranking and local-data scope unchanged.
- [x] Bill + certificate two-page PDF shortcut, reusing existing export adapter. No new dependencies.
- [x] 68 tests, actual browser PNG/fullPDF/ZIP/two-pagePDF, offline/empty/four/five-slide actions and private zero-external-request checks pass on staged implementation.
- [x] Exact runtime445b6cd: committed browser checks, two-page PDF, clean-installed0.5.2 package and final visuals pass. Outputs/tokenbill-final/HANDOFF.md in chat workspace.

All prior configured-service launch gates remain open. No remote browser mapping or live-service acceptance is claimed. Output plan and visual review: outputs/tokenbill-final/ in the chat workspace. Preserve earlier versions.


## Owner correction: dollar-first TokenBill, 11 December 2026

The owner rejected token-count-led sharing. Restore dollars as the main bill/certificate/report statistic, model cost shares and dollar peak-day logic. Keep actual tokens only as detail. Original Postmodel half-sun before TokenBill on every slide/report. Eight tiers stay cost-based. Default opt-in ranking becomes API value; existing explicit tokens board remains. API-equivalent valuation must not be presented as actual payments.

- [x] Restore dollar hierarchy and consistent money-based stories/labels, no fake zero for unpriced histories.
- [x] Embed original half-sun artwork in local/public output with correct SVG MIME.
- [x] Read-only local counter scan found large-history argument overflow; replace spread insertion with loops. 140k regression passes. No prompts or raw logs saved.
- [x] Independent decimal price/subtotal and token cross-total checks recorded locally; current local coverage incomplete, earlier200k not validated. Real user totals remain local and are not sent to Paper.
- [x] 70 synthetic tests and code/security review; all-unpriced publication summary corrected.
- [x] Stopped repeated sharing-panel test after two failures; owner approved focused diagnostic. Reproduced delayed close-event cancellation and fixed it. Before: prepared=false; after: prepared=true. Full browser run also completed, followed by final committed verification. Earlier PNG/PDF/ZIP/two-pagePDF exports are correct.

No new dependencies, DB migration, push, publication or deployment. Live service acceptance remains open. Deliverables: outputs/tokenbill-spend-first in chat workspace.
