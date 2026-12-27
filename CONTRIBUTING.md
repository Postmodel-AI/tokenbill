# Contributing to TokenBill

Start with Node 24, Git and a full clone. Run `npm ci --ignore-scripts`, then `npm test`. For a fast accounting check, run `node --test test/tools.test.mjs test/history.test.mjs test/coverage-recovery.test.mjs`.

## Report a wrong total

Use a fictional input with one known request and the total you expected. Include the provider, model, date, token categories and rate source. Never upload real session logs, private receipts, access tokens or account identifiers. Send sensitive findings through [private disclosure](https://github.com/Postmodel-AI/tokenbill/security/advisories/new).

## Make a change

- Put provider parsing in `src/tools.mjs` or the native Claude and Codex paths in `src/scanner.mjs`. Show how duplicated, incomplete and conflicting records behave on two computers.
- Put dated model rates in `src/rates.mjs`. Link the provider’s source and specify dollars per million tokens. Test cache reads, write duration, long context and unknown routes. Change the pricing snapshot when valuations change.
- Keep summary estimates separate from dated totals. Replaying a second copy of the same records must leave both the receipt and ranking unchanged.
- For an export change, open a fictional report offline, inspect the receipt, change the selection, export and reopen it. Check the visible numbers and privacy settings.
- Keep formatting changes in a separate commit. Include a short reproduction and the checks you ran in your pull request.

## Release verification

Run `npm run check:package` and `npm run build:web`. The release check compares runtime files with the exact commit in the install command. During development an intentional runtime change can make that check fail. Document the mismatch. The maintainer must pin the final runtime commit in both the README and web page and verify the source is reachable before distributing it. Preserve that commit when merging. See [RELEASE.md](RELEASE.md).
