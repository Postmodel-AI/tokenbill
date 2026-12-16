# Third-party notices and reuse record

10 December 2026. Runtime dependencies are exact-pinned in package.json/package-lock.json. No lifecycle scripts were run on installation. npm audit reported zero known issues in the installed dependency tree at the implementation checkpoints; this is not a security guarantee.

- jsPDF 4.2.1: MIT. Copyright James Hall and yWorks. Source/repository and maintainer metadata agree; no install scripts, no OSV finding reported for this version. Accepted screening warnings about revived release history/low recent activity after maintainer check and actual PDF browser spike. Complete license travels in the npm dependency and its embedded distribution header.
- JSZip 3.10.2: used under the MIT option of its MIT OR GPL-3.0-or-later dual license. Copyright Stuart Knightley, David Duponchel, Franz Buchinger and António Afonso. Maintainer/repository/license text inspected. Accepted screening warnings about release history/Scorecard after browser ZIP extraction verification. Complete notice travels in the dependency/embedded distribution header.
- @resvg/resvg-js 2.6.2: unmodified MPL-2.0 dependency. Source: https://github.com/yisibl/resvg-js. No OSV finding reported for this version, no install scripts. Accepted low-churn/adoption screening signals: 9.4M weekly downloads, repository pushed within 180 days; isolated behind src/public-preview.mjs and tested by rendering the real plaque. No library source was copied or modified. Native binary portability still requires target-host verification. Source and license remain available through the npm package and linked repository.
- Host Grotesk: SIL Open Font License, full notice assets/OFL.txt. Existing supplied WOFF2 retained. Server static Regular/Medium/SemiBold TTFs copied from the user's installed Host Grotesk family, matching the actual Paper font choices. No external font requests at runtime.
- Existing approved Postmodel marks, restaurant backgrounds and fictional character illustrations retained. They are not representations of a real user's appearance.

Rejected: fflate 0.8.2 had a reported OSV vulnerability; 0.8.4 was below the minimum release-age threshold. Neither was installed. No custom ZIP/PDF encoder or custom public-claim-token system was introduced.

Keep this notice, package license files and the font OFL when redistributing. The project remains MIT; individual third-party licenses still apply.

## Local usage readers

The additional readers use Node built-ins (fs, readline, crypto and node:sqlite). No new installer, executable or network client is needed. The public [Tokscale session readers](https://github.com/junhoyeo/tokscale/tree/main/crates/tokscale-core/src/sessions) were consulted for format conventions. TokenBill implements its own readers to retain the existing pricing, validation and privacy rules. No third-party parser code is bundled.
