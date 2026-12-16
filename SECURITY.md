# TokenBill security and privacy

## Reporting a concern

[Check the repository security page](https://github.com/snoopydoppy/tokenbill/security). If private reporting is available, choose **Report a vulnerability**. Otherwise [request a private contact](https://github.com/snoopydoppy/tokenbill/issues/new?title=Private%20security%20contact%20requested) with just the affected release and a request for a confidential channel. Wait for a maintainer before sharing details. Never attach real logs, access tokens, private URLs, screenshots of credentials, or your full HTML report. Reproduce with synthetic records wherever possible.

## Where the data goes

```text
Public website  → sample slides, branding and public board from the site
Install         → GitHub source and npm dependencies
Local log files → local parser → usage counters → private HTML on your computer
                                      ├─ your chosen PDF, PNG, ZIP or MP4
                                      └─ optional publication → TokenBill service → Supabase
```

### Before installing

The website cannot automatically scan your computer. The demo uses a fixed fictional dataset. Website requests can expose ordinary connection details such as IP addresses to the host. A browser-only Claude.ai or ChatGPT account supplies no local CLI logs.

The installer runs code with your account’s permissions. It downloads dependencies even with install scripts disabled. Inspect the pinned source, package manifest and lockfile. Use a standard user account. Ask IT first on a managed device. A matching checksum confirms the published bytes. It cannot certify software safety. For a locked install, use a reviewed Git checkout and `npm ci --ignore-scripts`. The shortcut using npm exec does not guarantee identical transitive versions.

### Private use

- In the preview, `--verify` lists source counts and explains the planned scan. `--dry-run` lists counts. Both run code and inspect file metadata. Neither parses usage log contents. Inventory labels can be abbreviated for privacy.
- The [scanner](src/scanner.mjs) and [tool readers](src/tools.mjs) parse supported session logs, summaries, SQLite files and optional imports. Files may contain prompts, project paths, source code and identifiers. Parsing happens locally. Model labels, usage counters and dates may appear in the report. Custom labels can disclose internal names.
- Local reports use `~/tokenbill-YEAR.html` unless you specify `--out`. Running again can replace that file. Keep backups outside shared folders. The CLI writes preferences under `~/.config/tokenbill`. POSIX file modes do not establish Windows ACLs.
- The [preview](src/preview.mjs) uses a temporary URL on 127.0.0.1. Do not share it. Ctrl+C stops it. Use `--no-open` to skip the server and browser. Private calculation requires no external service after installation. Git metadata requires `--git`. Account reconciliation output may identify accounts.
- The report and terminal output are private. Inspect the exported file before posting. Even a title can imply a range of usage. Removing a public entry cannot retract copies already downloaded or cached elsewhere.

### Optional connections

The ranking option or a configured API endpoint can contact TokenBill for configuration and account status. Guest identity and recovery can use Supabase. An anti-abuse challenge may contact Cloudflare. Credentials for managing submissions live under `~/.config/tokenbill/auth`. Preserve them if you want to remove an entry later.

Publishing sends a selected handle, avatar, year, scope, coverage, category and model aggregates, pricing and metric versions and visibility choices. The [server](src/submission.mjs) validates submissions. Rankings are self-reported. Historical additions stay out. Social composers contact their respective providers when opened.

### Reproduce the checks

After a locked install, run `npm test` and `npm run check:package`. The latter performs an additional installation in a temporary directory. The synthetic privacy tests check selected Node network paths, private markers in reports, slide markup and captions, and report destination handling. They do not monitor every operating system call, audit every dependency or constitute an independent security audit.
