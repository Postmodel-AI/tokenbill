# TokenBill by Postmodel

[Check a sample bill by hand](docs/ACCOUNTING.md) · [Contribute](CONTRIBUTING.md) · [Report a calculation issue](https://github.com/Postmodel-AI/tokenbill/issues/new?template=bug.md)

**What would your AI coding sessions have cost at API rates?**

[Get my TokenBill](https://postmodel.ai/tokenbill#start) · [Try a sample bill](https://postmodel.ai/tokenbill/demo) · [Check supported tools](TOOL-GUIDE.md) · [Report a vulnerability privately](https://github.com/Postmodel-AI/tokenbill/security/advisories/new)

[![Tests](https://github.com/Postmodel-AI/tokenbill/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/Postmodel-AI/tokenbill/actions/workflows/test.yml) [![Latest release](https://img.shields.io/github/v/release/Postmodel-AI/tokenbill)](https://github.com/Postmodel-AI/tokenbill/releases/latest) [![MIT license](https://img.shields.io/badge/license-MIT-164c35)](LICENSE)

[![Alex’s sample carousel. Token Goblin certificate, $7,200 API estimate, Claude Code activity and busiest day.](docs/tokenbill.jpg)](https://postmodel.ai/tokenbill/demo#certificate)

*Meet Alex, our fictional Token Goblin. [Flip through all seven sample slides](https://postmodel.ai/tokenbill/demo).*

Run one command to turn your local usage logs into a receipt, a carousel and your own job title. The receipt estimates what that usage would cost at API rates. Subscription payments are separate. Your logs stay on your computer.

**Claude Code and Codex** logs are detected automatically. **Cursor** needs a [usage CSV](TOOL-GUIDE.md). If you only use Claude or ChatGPT in a browser, try the [demo](https://postmodel.ai/tokenbill/demo). Browser chats and billing dashboards are outside the scan.

## Run it yourself

Use Node.js 18+ with npm. For compressed .jsonl.zst sessions use Node.js 24 or newer. Older runtimes without Zstandard support report partial coverage. Paste this single command into Terminal or PowerShell on the computer that has your logs.

```sh
npm exec --yes --ignore-scripts --package=https://codeload.github.com/Postmodel-AI/tokenbill/tar.gz/94eb7cb7278ee27c0a95a2f81d91543af52549ac -- tokenbill --year 2026
```

Append ` --dry-run` to count JSONL files by directory without reading their contents or creating a report. npm still downloads the code and dependencies. Install scripts are disabled. The URL pins the reviewed CLI source. Use the anonymous roast to share just your title, joke, year and avatar. A title can still suggest your usage range. Keep the full HTML report private.

Your private report opens in your browser. Pick a character, add a name if you like, and export a PNG, PDF or video. Publishing to the leaderboard is a separate choice.

## Before you run anything

- [Review the CLI](bin/tokenbill.mjs), [local scanner](src/scanner.mjs), [preview server](src/preview.mjs) and [dependency lockfile](package-lock.json). Check your workplace policy on managed devices.
- To verify the [v0.15.0 source](https://github.com/Postmodel-AI/tokenbill/releases/tag/v0.15.0), run `git rev-parse v0.15.0^{commit}` in a clone and compare it with the commit on the GitHub release page. The installer pins the calculator commit. The release tag includes the updated install links.
- The checksum covers the packaged CLI, which is a separate download from the GitHub source archive in the quick command. Download the packaged CLI and `SHA256SUMS` together. On macOS, run `shasum -a 256 tokenbill-0.15.0.tgz`. On Linux, use `sha256sum tokenbill-0.15.0.tgz`. In PowerShell, use `Get-FileHash .\tokenbill-0.15.0.tgz -Algorithm SHA256`. Compare the result with the matching filename in SHA256SUMS. A match confirms file integrity against that release. It cannot certify code safety or cover later dependency downloads.
- npm downloads and runs software on your computer. Even `--dry-run` executes the CLI. For a dependency install using the committed lockfile, follow the Git checkout steps below.
- Your private HTML report and local preview URL are for you. Share an exported image or PDF after checking the name, dates and amounts. Joining the public board is optional.

### Inspect the checkout

After reviewing this checkout, install its locked dependencies with `npm ci --ignore-scripts`. Run these commands from the same directory. Use `--dry-run` for file counts only.

```sh
node bin/tokenbill.mjs --verify
node bin/tokenbill.mjs --no-open
```

The first command checks metadata. The second saves an offline report. Once dependencies are installed you can disconnect the network for both steps. Open the saved HTML locally and look under **Sources** to see included tools, request dates, missing sources and import options. Avoid syncing the HTML to a public folder.

[Privacy, network behavior and security reporting](SECURITY.md)

## What the scanner finds

The scan starts on January 1 UTC and ends today or on December 31 for past years. The receipt shows the first and last retained requests. Open **Sources** and select a month to see the recorded subtotal. An empty month can mean no usage or unavailable logs. Activity alone cannot establish a dollar amount.

The desktop report checks supported local logs and Claude summaries automatically. Recorded usage is the default. Where a usable summary adds priced tokens, select the historical estimate to include it in the receipt, certificate and video. Tool shares follow the selected total. Daily costs, rankings and break-even use recorded requests. [Activity days and interaction estimates](TOOL-GUIDE.md#what-counts-as-time-together) use separate local evidence. See [how estimates work](TOOL-GUIDE.md#recorded-usage-and-historical-estimate).

For a second Mac or backup, add `--include-home /path/to/other/home`. Add alternate profiles with `--claude-dir` or `--codex-dir` and Cursor exports with `--cursor-csv`. TokenBill cannot see accounts on other machines automatically or recover deleted records without another source.


See the [tool guide](TOOL-GUIDE.md) for Cursor, OpenCode, Copilot CLI, Gemini CLI and API imports.

To inspect the code before running, use Git in a new directory:

```sh
git clone https://github.com/Postmodel-AI/tokenbill.git
cd tokenbill
git checkout 94eb7cb7278ee27c0a95a2f81d91543af52549ac
npm ci --ignore-scripts
node bin/tokenbill.mjs
```

The command reads supported logs on **this computer**, counts the recorded tokens, saves `~/tokenbill-YEAR.html` and opens your result in your default browser. Keep the terminal running while using the local preview. Ctrl+C closes it; it also expires after 15 idle minutes. No account is needed to see, customize or export your result.

The bare npm package named tokenbill belongs to another project. Use the GitHub checkout above.

### Using two computers

Mount your other home folder or a backup containing your own `.claude/projects` or `.codex/sessions` on this computer. Use a private, trusted mount. TokenBill reads the logs through that mount, including files that can contain conversations. It does not sign in to a remote computer or upload your prompts.

From the checkout, replace the example path with the mounted home. First check the file counts, then run the scan.

```sh
node bin/tokenbill.mjs --include-home "/Volumes/My Mac/Users/me" --dry-run
node bin/tokenbill.mjs --include-home "/Volumes/My Mac/Users/me"
```

The scanner reconciles the two sets of request and session records before calculating one total. Adding two finished reports can count synced sessions twice. A summary cache alone cannot replace missing request logs. Use the same ID format on both sides. Do not mix hashed IDs with original logs.

If older Codex sessions disappear, include your own backup with `node bin/tokenbill.mjs --codex-archive /path/to/sessions`. Use the same account. The scanner reconciles overlapping records before pricing. Only retained records can be counted. A provisional title never qualifies for the dollar ranking.


## Your result

Open **Compare** to enter a full-period payment in USD or add plans by monthly price, paid months and account count. Split price changes across rows. The comparison uses recorded requests. A payment appears in exports only after you opt in. When sharing an estimate, the receipt can show your payment separately without claiming a break-even date for estimated usage.


Browse your bill, certificate and the highlights supported by your records. The story contains three to eight slides: the menu needs multiple tools or models, the peak needs at least five priced active days and 1.5× their median API cost, and relationship status uses local Claude Code or Codex activity. When both tools cover the same period, the minimum number of shared days is their combined active days minus the number of days in the period. Background agents can count. The character picker opens a live certificate preview where you can choose a character and optionally add your name. Available choices vary by tier: 20 character assets overall plus a neutral prompt key. We do not infer your identity or age.

Choose **Bill**, **Certificate** or **Carousel** before exporting. Individual cards download as **2160 × 2700 PNG**; the carousel downloads as a **three- to eight-page PDF**. A visible **Bill + certificate** shortcut downloads a two-page PDF. More export options include **one ZIP** with all numbered images, a caption and posting instructions. LinkedIn, X and Instagram buttons keep that selection: individual cards prepare as PNG, full carousels as a LinkedIn PDF or an image ZIP for X/Instagram. Extract ZIP images before uploading. The buttons prepare the asset/caption and hand you over to your platform. You review and submit the post there; TokenBill does not automatically publish a social post. Device sharing depends on browser/OS support.

```sh
node bin/tokenbill.mjs --year 2026
node bin/tokenbill.mjs --no-open       # Self-contained editable HTML; no server
node bin/tokenbill.mjs --no-browser    # Protected local preview; open its URL yourself
node bin/tokenbill.mjs --json          # Numeric report; no browser/preferences
node bin/tokenbill.mjs --name Winston
node bin/tokenbill.mjs --avatar neutral
node bin/tokenbill.mjs --git           # Check your commits for Claude credits (off by default)
```

### Missing older sessions?

Add `--git` to your usual command and open **Activity**. TokenBill checks your local commits for Claude co-author credits and generated-by lines. If your tools show activity on Monday and Git credits Claude on Monday and Tuesday, only Tuesday is added. A credit can be edited or committed later. It cannot tell us how many tokens you used. Your bill, request days and ranking stay the same. To include a separate calendar of your non-merge commits, select **All slides → Include my Git commit calendar**. It shows when and how often you committed across local branches, including agent work under your Git identity. No project names or messages appear on the slide. It stays off by default.

Git stays off by default. Run `--verify --git` to see the search folders. To limit the search, use `--git --git-root ~/code/my-project`. Add `--git-email old@example.org` for another author address. Both options can be repeated. The scan uses your global Git email, skips merge commits and looks up to four levels deep. A checkout with incomplete history can miss older days. Only the local report and JSON contain the matching dates. Git runs locally without fetching remotes.

Offline report edits can be retained using Save offline report. The live preview also saves preferences for the next run. Reports contain only extracted usage statistics, not conversation text.

## Real usage and calculated value

- Claude Code: dated assistant records in the projects folders of `~/.claude`, `~/.claude-api` and `~/.claude_api`, deduplicated by request/message identity and streaming snapshots.
- Codex: response-level usage, or conservative legacy cumulative deltas, under `~/.codex/sessions` and `~/.codex/archived_sessions`. Input/cache/output categories stay separate; reasoning already included in output is not counted twice. Native records missing a model use explicit matching thread/turn metadata only. Ambiguous identities stay unpriced. Legacy prefixes are included only after category-by-category reconciliation against a native checkpoint.
- Named profiles such as `~/.claude-work` and `~/.codex_personal` are scanned automatically in each included home. Use `--verify` to check the scope, especially on shared machines. Supported Claude and Codex session formats include JSONL, gzip and Zstandard (Node 24+ recommended).
- The selected calendar year uses UTC dates. Previous-year baselines, copied histories, fork replay and counter resets have regression coverage. Undated/inconsistent records produce visible warnings.
- Recorded totals cover retained supported logs, not deleted history, all devices, browser subscriptions or every AI provider. “Consistent” is not a guarantee of complete account history.
- Usage completeness and pricing completeness are separate. For known models with unknown cache duration, only those writes are excluded from the price. Context thresholds use the full input. Known token counts remain visible even if their model price or cache-duration split is unknown.
- **API-equivalent value** uses a documented bundled price snapshot. It is not actual money paid or historical invoicing. Provider billing retrieval is not implemented. No invented subscription payments, productivity or energy claims.
- The eight humorous titles use API-equivalent-value thresholds, ending with The Final Boss at $500,000. Unknown pricing means no definitive cost title. Optional `--subs USD --months N` is explicitly supplied subscription information, not fetched billing data.

## Privacy

The parser reads local JSON, JSONL, CSV and SQLite records that may contain conversations to extract counters and input timestamps. It checks Claude history and activity summaries for additional dates. Prompt text is excluded from reports and submissions. Private scanning/customization/export makes no application-level uploads, downloads no remote assets and needs no account. Installing npm dependencies itself uses the network.

The local preview binds only to `127.0.0.1`, requires a random access token and checks host/origin for mutations. Its private URL is not a share link. Exported reports contain neither the live preview token nor publication credentials. On POSIX, reports/preferences use owner-only files; publication credentials live separately in an owner-only, destination-specific auth store. Credentials are not encrypted at rest; Windows ACL behavior still needs platform testing. Do not copy the auth store into a public report or repository.

## Optional ranking and public certificate

Set `TOKENBILL_API_URL` or `--api` to your configured HTTPS service. Choose **Share with my ranking**, review the public fields, choose a public certificate and/or ranking participation, then publish. Both choices start unchecked. `--share` opens this panel without uploading.

Guest publication creates a technical Supabase identity without asking for email, password or GitHub. The local process retains its credential so a normal rerun can manage the entry. Losing/revoking that credential without recovery can lose access. After publication you may link an email, verify its code and later use `/manage` on the hosted site to sign in and remove entries from another device. Email stays private and is used for recovery only. Existing-email conflicts are not merged automatically.

Submitted fields are allowlisted: chosen name/character, year/scope/coverage, model/token/category/context aggregates, definition versions and explicit visibility. The server recalculates totals and any known cost/title. Raw logs, prompts, local paths and Git metadata are not uploaded. The server and auth infrastructure still receive connection metadata; “no email required” does not mean completely anonymous.

Choose one board: **recorded tokens** or **API-equivalent value**. Personal and team scopes stay separate. One active v3 entry per owner/year/scope/usage definition is updated; repricing cannot create a second token participant. Ties share rank. Downloaded ranks are dated snapshots among participating users, not all AI users. Local records are editable and are labelled community submissions, never provider verified. A technical guest identity is not proof of one human.

Public receipt links are hosted separately from the local preview and have a raster certificate link preview. Owner deletion removes the hosted certificate and board entry; downloaded images and posts on other platforms cannot be recalled. GitHub OAuth remains available to manage older account-owned entries.

The recap command selects 2026 explicitly. Without `--year`, January 1–14 defaults to the previous year. Other dates default to the current year.

## Hosting the optional service

1. Apply `web/supabase.sql`, then `web/guest-sharing.sql`, then `web/board-gateway.sql` for mounted hosting, followed by `web/recognition.sql` to the intended Supabase project. Tables remain private; the backend uses service-only RPCs. The guest migration is additive and retains legacy-owner management and API-value participation.
2. Configure Supabase anonymous sign-in, email confirmation/manual identity linking, SMTP for public email delivery and the Auth site URL https://www.postmodel.ai/tokenbill/manage for email links. Review anonymous-signup/CAPTCHA limits. Configure a Turnstile site for the public `/verify` page and set `TOKENBILL_CAPTCHA_REQUIRED=1` plus its site key. The browser challenge is only opened after the user's publication action; it returns a token to the protected local report. Test the actual project configuration, including client IP handling.
3. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TOKENBILL_BASE_URL` and a long random `TOKENBILL_RATE_LIMIT_KEY`. Never put backend secrets in the CLI. Keep the configured destination stable; credentials are isolated by destination.
4. Install dependencies and run `node web/server.mjs` behind HTTPS. `HOST` defaults to loopback and `PORT` to 3000. Use a proxy/edge limiter, request-size limits and operational monitoring. `TRUST_PROXY=1` is safe only when the proxy overwrites forwarded IP headers. The backend also has durable database request/write limits; without their secret, HTTP API access fails closed.
5. For existing GitHub owners, configure OAuth callback/PKCE and the restricted supported loopback callback URLs in the provider allowlist. No repository scopes are needed.
6. Configure retention/cleanup of old rate-limit records and provider network/access logs. Do not indiscriminately delete anonymous auth users: they can still own active public entries. Document a moderation contact and removal procedure before opening public submission.
7. In a configured test environment verify anonymous publish, rerun, both boards, ties, actual email delivery/conversion/recovery, cross-owner denial, public preview and deletion. Local mocks are not evidence that production works.

On the mounted site, set the runtime secret `TOKENBILL_BOARD_CONFIG` with fields `url`, `publicKey`, `gateway`, `rateKey`, `publicBase`, `captchaRequired` (boolean) and `captchaSiteKey`. Match the public base URL including the mount path. Enable CAPTCHA in Supabase too. Test in staging.

Founding badges start paused. After staging checks, a database operator can run `update tokenbill_private.regular_count set enabled=true where singleton`. Existing owners retain badges across unlisting. Account deletion frees a slot. To reclaim a test badge, pause allocation with `enabled=false`, call `select tokenbill_private.release_regular(owner_uuid)` with the verified test owner's UUID, then resume. No automatic backfill.

## Verification

```sh
npm test
npm audit --omit=dev
```

Tests use synthetic homes and injected auth responses. SQL integration scripts: `test/database-bootstrap.sql`, `web/supabase.sql`, `web/guest-sharing.sql`, `test/database.sql`, `test/database-guest.sql`. Run only in a disposable database with `psql -v ON_ERROR_STOP=1`. The bootstrap deliberately exposes a legacy fixture to verify the migration revokes access.

The CLI uses exact-pinned jsPDF and JSZip for local exports. The server uses unmodified `@resvg/resvg-js` for public PNG previews (MPL-2.0); keep its notice. JSZip is used under its MIT option. The approved artwork and actual Host Grotesk/OFL fonts are bundled; static TTFs support the server rasterizer. See `THIRD-PARTY-NOTICES.md`. Node 18 is the declared minimum; platform/Node-version validation must be reported with each release.


### Dollar-first presentation

The bill and certificate lead with API-equivalent cost in USD; token totals are supporting detail. Menu shares and peak days use the same dollar metric. The original Postmodel half-sun precedes TokenBill. Public ranking defaults to API cost, with explicit opt-in and token ranking still available. Standard-rate valuation is not actual invoice or subscription spend. Incomplete pricing is labelled as a priced portion; completely unpriced usage never appears as a zero-dollar bill.


### Hosted candidate

`npm run build:web` prepares a fixed allowlist of public files. `vercel.json` sends requests to a Node function using the same tested app as `node web/server.mjs`; backend files and environment files are never copied into static output. Function assets include the original font and certificate artwork. `/healthz` reports process availability and whether required configuration is present; it does not prove a database/auth round-trip. Configure the dedicated Supabase target before treating the leaderboard as live. See `RELEASE.md`.

CI checks declared Node18/20/22/24 on Linux/macOS, plus Windows CLI/export smoke on22/24. Windows smoke does not certify publication credential ACLs; Windows public participation remains experimental until those checks are completed. A configured workflow is not evidence that CI has run.

For several accounts, use the [profile and subscription guide](TOOL-GUIDE.md#several-accounts-profiles-or-computers). The preview supports repeated --claude-dir, --codex-dir, --include-home and --plan options. Model usage comes from retained requests. Subscription amounts come from you.

### Recap pages

Open `/tokenbill/demo` for the fictional sample and `/tokenbill/leaderboard` for The Usual Suspects. The private comparison runs in the browser against the highest 100 matching public entries. When fewer than three entries match, visitors can explicitly switch to 121 fictional examples. Examples never reach the API or count towards a badge.

The recognition migration awards the Founding 100 badge to the first 100 distinct listing accounts across years, metrics and scopes. A guest account is not proof of a unique person. For existing entries the migration uses each account’s earliest remaining listed update. The private account marker survives unlisting, disappears when the auth account is deleted and never reuses a slot. Only separately opted-in public receipts get a link. Apply the migration after the guest schema, including on upgrades, before enabling the badges. Test it using `test/database-recognition.sql` in a disposable database.
