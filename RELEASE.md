# TokenBill release acceptance

The npm name `tokenbill` is an unrelated project. This repository distributes an exact GitHub release tarball, source and checksums. Do not publish into or install from that npm namespace.

## Candidate build

1. Use a clean checkout of the reviewed commit. `npm ci --ignore-scripts`, `npm test`, `npm audit --omit=dev`, `npm run build:web`.
2. Check Linux/macOS Node18/20/22/24 CI and the Windows CLI/export smoke jobs. Windows credential ACL acceptance is separate; do not describe the smoke job as full Windows certification.
3. Run `npm pack --ignore-scripts`. Clean-install that tarball in a temporary directory, run numeric JSON/offline report/headless preview against synthetic logs, and inspect actual private exports. Confirm no raw prompts, preview access token or publication credentials enter the report or tarball.
4. Create a draft GitHub release at the exact reviewed commit with `tokenbill-0.15.0.tgz`, source ZIP and `SHA256SUMS`. The manual draft-release workflow can build these assets. It does not publish the release.
5. The alternate release-asset command becomes valid only after the release is published:

   `npm exec --yes --ignore-scripts --package=https://github.com/Postmodel-AI/tokenbill/releases/download/v0.15.0/tokenbill-0.15.0.tgz -- tokenbill --year 2026`

   Verify the public download/checksum/command after publication. Never substitute bare `npx tokenbill`.

## Dedicated leaderboard target

Create a separate TokenBill Supabase project in the owner's chosen organization. Confirm any nonzero quoted cost first. Do not use unrelated application databases. Apply `web/supabase.sql`, then `web/guest-sharing.sql`, followed by `web/recognition.sql`. Inspect grants and security advisors. Configure anonymous auth, CAPTCHA and optional SMTP/email recovery. Review retention and moderation contact before public submissions.

Vercel configuration is included at the repo root. Deploy from the same commit to an isolated TokenBill project in the owner's personal team. Bind backend secrets as environment variables, never Git or CLI assets. Set stable `TOKENBILL_BASE_URL` and `TOKENBILL_API_URL`. `TRUST_PROXY=1` requires an edge that overwrites forwarded headers. `/healthz` is process/configuration status; prove actual backend health using real API round-trips.

Required isolated synthetic journey: explicit guest publish; rerun/refresh; cost board and token board; metric/scope consent; timestamped rank; public PNG; owner update/delete; cross-owner denial; retry/limits; hosted management and actual optional email/CAPTCHA flow. No real personal usage or third-party email is needed. Publication and ranking checkboxes must start unchecked. Remove synthetic entries afterwards.

## Final acceptance

Configured-service evidence, exact commit and unresolved limits must accompany the release. A green local test or an unconfigured hosted preview is not a completed live service. Keep the release in draft until these gates and the owner's launch decision are complete.

## Release checks for 0.15.0

Run `npm run check:package` to install the packed CLI under a temporary home and verify a known price, private HTML and the empty state. Run `npm run check:release` to compare the README and desktop install links. The pinned calculator commit must be reachable on GitHub before changing the public page. Compare its bin, src, assets, package.json and lockfile against the release commit. Only documentation and site links should differ.

After deployment, run `npm run check:release -- --live`. This checks the public install command and the active board pricing version without sending usage. Verify opt-in submission and deletion separately before promoting rankings. Do not mix ranking entries across rate snapshots.

## Update both installer links

Commit reviewed runtime files first. Run `node scripts/pin-release.mjs` in a clean checkout, then `npm run check:release`. Commit the two links together. Preserve the pinned SHA during merge. Verify its public archive after merge and before tagging. Require successful ARM, Intel and browser export runs on the same release commit. If a hosted runner stays queued, retain the failed evidence and retry using the manual workflow on that commit. Never tag from an unverified branch.
