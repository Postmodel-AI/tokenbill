import { reportAudit } from './report-audit.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
const script = (name) =>
  fs
    .readFileSync(fileURLToPath(new URL(name, import.meta.url)), 'utf8')
    .replace(/^import .* from .*;$/gm, '')
    .replace(/^export /gm, '');
const json = (x) =>
  JSON.stringify(x)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
const require = createRequire(import.meta.url);
const dependency = (name) => {
  const [pkg, ...parts] = name.split('/');
  return fs
    .readFileSync(path.join(path.dirname(require.resolve(pkg + '/package.json')), ...parts), 'utf8')
    .replace(/<\/script/gi, '<\\/script');
};
export function renderReport(data, preferences, assets, choices, runtime = { local: false }) {
  if (data.provisionalTier && !data.tier) data = { ...data, tier: data.provisionalTier };
  const audit = reportAudit(data);
  const nonce = randomBytes(18).toString('base64');
  const css = fs.readFileSync(fileURLToPath(new URL('report.css', import.meta.url)), 'utf8');
  const libraries = [
    dependency('jspdf/dist/jspdf.umd.min.js'),
    dependency('jszip/dist/jszip.min.js'),
  ]
    .map((code) => `<script nonce="${nonce}">${code}</script>`)
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; font-src data:; media-src blob:; img-src data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'"><title>TokenBill · ${data.year}</title><link rel="icon" href="${assets['tokenbill-mark.svg']}"><style>@font-face{font-family:Host;src:url(${assets['host-grotesk.woff2']});font-weight:100 900}${css}</style></head><body><main>
 <header><div class="brand"><img class="tokenbill-mark" src="${assets['tokenbill-mark.svg']}" alt=""><span>TokenBill</span><small>${data.year}</small></div><div class="header-links"><span id="privacy">Private on this device</span><span class="brand-by">by</span><img class="postmodel-wordmark" src="${assets['postmodel-logo.png']}" alt="Postmodel"></div></header>
 <div class="workspace"><section class="artwork" aria-label="Your carousel"><div class="stage-wrap"><span id="stage-label"></span><div id="stage" tabindex="0" aria-label="Selected slide; use arrow keys to browse"></div></div><nav id="slide-nav" aria-label="Carousel"><button id="previous" aria-label="Previous slide">←</button><span id="slide-position" aria-live="polite"></span><button id="next" aria-label="Next slide">→</button></nav><div id="filmstrip" role="group" aria-label="Choose a slide"></div></section>
 <aside><nav id="report-nav" aria-label="Report views"><button data-view="formats">Your recap</button><button data-view="source-coverage">Sources</button><button data-view="activity-info">Activity</button><button data-view="break-panel">Compare</button></nav><section class="intro"><h1 id="greeting">Your ${data.year} AI bill</h1>
<div class="amount"><strong id="cost-total"></strong><span id="cost-summary-label"></span></div>
<p id="rate-note">What you’d pay at API rates. Subscription fees are separate.</p>
<section id="warnings" aria-label="Report coverage"></section></section>
<p id="status" role="status" aria-live="polite"></p>
<section id="formats"><div class="identity"><p class="eyebrow">House recognition · ${data.year}</p><h2 id="tier-name"></h2><p id="roast"></p><div id="quick-editor">
 <label for="plaque-name">Name on your plaque</label>
 <input id="plaque-name" maxlength="40" autocomplete="off" placeholder="Optional nickname">
 <div class="picker-head"><strong>Choose your character</strong><button id="customise" class="text-action">More options</button></div>
 <div id="portraits" role="group" aria-label="Certificate portraits"></div>
 <label class="check"><input type="checkbox" id="private-price"> Hide spending on certificate</label>
 <p id="quick-status" role="status"></p></div></div>

 <section id="cost-mix" aria-label="Recorded costs by tool"><h3>Recorded API cost by tool</h3><div id="mix-lines"></div></section>
 <p id="promotion">Apparently, you’ve earned a promotion.</p>
 <button id="reveal" class="primary wide">Reveal my title</button>
 <section class="sharing"><div class="section-label"><h3>Share your recap</h3></div><label class="check" id="roast-option"><input id="roast-only" type="checkbox"> Share just the roast</label><div class="share-choices" role="group" aria-label="Choose your download"><button data-share="bill" aria-pressed="true">Bill</button><button data-share="certificate" aria-pressed="false">Certificate</button><button data-share="bestof">Bill + title</button><button data-share="carousel" aria-pressed="false">All slides</button></div><label class="check" id="git-option" hidden><input type="checkbox" id="share-git"> Include my Git commit calendar</label><p id="share-help"></p><div class="save-row"><button id="download" class="primary wide">Download bill · PNG ↓</button><button id="bestof" class="text-action quick-share" hidden>Bill + certificate · 2-page PDF ↓</button><div class="platforms"><button data-platform="linkedin" title="Share on LinkedIn" aria-label="Share on LinkedIn"><img src="${assets['brands/linkedin.png']}" alt=""></button><button data-platform="x" title="Share on X" aria-label="Share on X"><img src="${assets['brands/x.png']}" alt=""></button><button data-platform="instagram" title="Share on Instagram" aria-label="Share on Instagram"><img src="${assets['brands/instagram.svg']}" alt=""></button></div></div><div id="download-thanks" hidden role="region" aria-label="Support TokenBill"><span>Enjoyed your recap?</span><a class="github-star" href="https://github.com/Postmodel-AI/tokenbill" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">☆</span> Star on GitHub</a><button type="button" aria-label="Dismiss GitHub prompt" id="dismiss-star">×</button></div><div class="minor-actions"><button id="caption">Copy caption</button><div id="more-formats"><button id="pdf" hidden>All slides · PDF</button><button id="zip">Images · ZIP</button></div></div><button id="movie" hidden>Video · MP4</button></section> <a id="report-star" class="github-star" href="https://github.com/Postmodel-AI/tokenbill" target="_blank" rel="noopener noreferrer" hidden><span aria-hidden="true">☆</span> Star on GitHub</a></section>
 <section class="even" id="source-coverage" hidden>
 <section id="history-panel" hidden><label class="check"><input id="estimate" type="checkbox" autocomplete="off"><strong id="estimate-label"></strong></label>
<button type="button" class="text-action" id="show-math">How it works</button><dialog id="estimate-math" aria-labelledby="math-title"><form method="dialog"><button class="close" aria-label="Close estimate">×</button></form><h2 id="math-title">Inside the estimate</h2>
<p id="estimate-detail"></p><div id="estimate-lines"></div><p id="cache-scenario"></p>
<p>The calculator subtracts matching recorded usage from Claude summaries by model and token category. It assumes the largest possible overlap. Missing logs and uncertain cache durations can change the total.</p>
<button type="button" class="text-action" id="inspect-rates">See model estimates and recorded rates</button></dialog></section>
 <h3 id="year-heading">Year in review</h3>
 <div id="year-strip" role="group" aria-labelledby="year-heading"></div>
 <div id="year-key"><span>Requests</span><span>Activity only</span><span>No records</span></div>
 <p id="month-detail" role="status"></p>
 <h3>Usage by tool</h3><p><strong id="active-days"></strong> request days · UTC</p>
 <p>Browser chats are excluded.</p>
 <div id="coverage-list"></div>
 <p id="coverage-note"></p>
 <button class="import-trigger" id="add-history">Import another source</button>
<dialog id="import-guide" aria-labelledby="import-title"><form method="dialog"><button class="close" aria-label="Close instructions">×</button></form><h2 id="import-title">Bring in more history</h2>
 <p>Run the same command again with the matching option. Replace the example path with your local file or folder.</p>
 <p>Missing older sessions? Add <code>--git</code> to check your commits for Claude credits. See extra days under Activity. The bill stays the same.</p>
 <p>Cursor export<br><code>--cursor-csv "path/to/usage.csv"</code></p>
 <p>Second computer or backup<br><code>--include-home "path/to/home"</code></p>
 <p>Additional profiles<br><code>--claude-dir "path/to/profile"</code><br><code>--codex-dir "path/to/profile"</code></p>
 <p>Browser-only Claude.ai and ChatGPT chats aren’t included.</p></dialog>
 </section>
 <section class="even" id="activity-info" hidden><h3>Your activity</h3><div id="activity-lines"></div><section id="request-calendar" hidden><h4>Active days by month · local time</h4><div id="request-bars"></div></section><p>Activity includes agent requests and Claude summary dates. Hours add gaps of up to 15 minutes between inputs across devices. They can include automation and waiting. These are local calendar days. The bill uses UTC request dates.</p></section>
 <section class="even" id="break-panel" hidden><h3>Subscriptions vs. API rates</h3>
<p id="plan-note">Enter what you paid for the same tools and dates. Count each subscription once, even across devices.</p>
<div class="period"><button type="button" id="whole" aria-pressed="true">Full report</button><button type="button" id="monthly" aria-pressed="false">One month</button></div>
<label id="month-row" hidden>Calendar month<input id="bill-month" type="month"></label>
<div id="plans">
<button id="add-plan" type="button">+ Add a subscription</button>
<div id="plan-list"></div>
<template id="plan-template"><fieldset style="border:1px solid #ccd3cb;border-radius:12px;padding:12px;margin:12px 0">
<legend>Subscription</legend><label>Tool<input placeholder="Claude Code" autocomplete="off"></label>
<div style="display:grid;grid-template-columns:2fr 1fr 1fr;gap:8px">
<label>USD / month<input type="number" step=".01" min="0" max="1000000" required></label>
<label>Months<input type="number" min="1" max="12" value="1" required></label>
<label>Accounts<input type="number" min="1" max="10000" value="1" required></label></div>
<button type="button" class="text-action">Remove</button></fieldset></template>
<p id="plan-help">Enter a total below or add plans. Use a separate row for each price change. For other currencies use the USD amount on your statement.</p></div>
<label><span id="paid-label">Total paid for this report ($)</span><input id="paid" type="number" min="0" step="0.01" autocomplete="off"></label>
<div id="compare-values"></div><output id="subscriptions" aria-live="polite"></output>
<p id="break-note">Only priced usage counts. Dates use UTC. Check for API purchases or other accounts in your logs before comparing.</p>
<label id="paid-permission"><input id="include-paid" type="checkbox" disabled autocomplete="off"> <span id="permission-copy">Include payment, difference and break-even in carousel and video</span></label>
</section>
<section class="community"><h3>Where do you rank?</h3><button id="share" class="text-action">Join the leaderboard</button><p class="muted">Optional · review before publishing</p><button id="manage" class="text-action">Manage existing entries</button><a id="recover-link" class="text-action" hidden>Recover access by email ↗</a></section></aside></div>
 ${data.demo ? '<p class="demo-label">Illustrative preview · not personal usage</p>' : ''}<footer><p id="scope"></p><details id="method-details"><summary>Usage coverage &amp; calculations</summary><p id="method"></p><p>We multiply each model’s recorded input, output and cache counts by their separate rates. Unknown prices are excluded. Deleted sessions can leave gaps. This comparison cannot tell you how much you saved.</p><div id="cost-lines"></div><section id="model-estimates" hidden><h3>Estimated additions from Claude summaries</h3><div id="estimated-models"></div></section><p id="audit-source"></p><details id="price-audit" hidden><summary>Check the math by model</summary><p>Priced records only. Multiply tokens by the USD rate per million and divide by one million. Totals use full precision.</p><div class="price-table"><table><thead><tr><th>Model</th><th>Context</th><th>Category</th><th>Tokens</th><th>USD / million</th><th>USD</th></tr></thead><tbody id="audit-lines"></tbody></table></div></details><p>Independent project. No affiliation with Anthropic or OpenAI.</p><p>Keep this HTML file private. It contains your usage breakdown and personalization. For a public post, use an image, PDF or video. Choose “Share just the roast” to leave out your name and dollar amount.</p><div id="issues"></div></div><div class="minor-actions"><button id="html">Save offline report</button><button id="print">Print</button></div></details></footer>
 <div id="slides" aria-hidden="true"></div></main>
 <dialog id="personalize" aria-labelledby="personal-title"><form method="dialog"><button class="close" aria-label="Close personalization">×</button></form><h2 id="personal-title">Make it yours.</h2><p class="personal-subtitle">Your title. Your character. Your questionable token habits.</p><div class="personal-grid"><div id="personal-preview" aria-label="Your certificate preview"></div><div class="personal-controls"><label for="name">Your name</label><input id="name" maxlength="40" autocomplete="off" placeholder="Your name, optional"><p class="muted">Shown on your private exports. A public name is chosen separately.</p><label id="characters-label">Pick your character</label><div id="avatars" role="group" aria-labelledby="characters-label"></div><button id="more-characters" class="text-action" hidden>More characters</button><div class="minor-actions"><button id="shuffle">Surprise me ↻</button><button id="reset">Reset</button></div><p class="muted">Your title follows your recorded API-equivalent value. Your character is entirely up to you.</p><label class="check"><input type="checkbox" id="hide-money"> Hide amount on my certificate</label><button id="personal-done" class="primary wide">Done</button><p id="save-status" role="status" aria-live="polite"></p></div></div></dialog>
 <dialog id="social" aria-labelledby="social-title"><form method="dialog"><button class="close" aria-label="Close sharing panel">×</button></form><h2 id="social-title">Prepare your post.</h2><p id="social-help"></p><label for="post-caption">Your caption</label><textarea id="post-caption" rows="6"></textarea><div class="actions"><button id="copy-post">Copy caption</button><button id="prepare-post" class="primary">Prepare image</button><button id="save-post" hidden>Download prepared file</button><button id="continue-post" hidden>Continue</button></div><p id="social-status" role="status" aria-live="polite"></p></dialog>
 <dialog id="publish" aria-labelledby="publish-title"><form method="dialog"><button class="close" aria-label="Close public options">×</button></form><strong class="board-brand">TokenBill · <span id="board-year"></span> leaderboard</strong>
<h2 id="publish-title">See where you rank</h2>
<p id="publish-fields"></p>
<p id="publish-privacy" role="status" hidden>Public entries include usage and available costs. Turn off private sharing and “Hide amount” to join.</p>
<button id="review-sources" class="primary" hidden>Review my sources</button>
<section id="join-options">
<label>Public nickname<input id="handle" autocomplete="off" required pattern="[A-Za-z0-9._\\-]{1,32}" maxlength="32" placeholder="Pick a nickname" aria-describedby="name-error"></label>
<small id="name-error" hidden>Use letters, numbers, dots, underscores or hyphens. No spaces.</small>
<div class="board-choices">
<label>Compare with<select id="entry-scope"><option value="personal">Individuals</option><option value="team">Teams</option></select></label>
<label>Rank by<select id="entry-metric"><option value="api-value">API cost</option><option value="tokens">Tokens</option></select></label>
</div>
<label class="check"><input type="checkbox" id="public-receipt"> Also create a public certificate link</label>
<label class="check" id="list-option" hidden><input type="checkbox" id="leaderboard" checked> Include me on the leaderboard</label>
<p class="muted">People can see your nickname, avatar, dates, token count and, when available, API cost and title. We send totals by model for calculation. Your prompts, code and files stay on this device.</p>
<button id="verify-human" hidden>Complete browser verification</button>
<button id="publish-action" class="primary">Join leaderboard and see my rank</button>
</section>
<p id="publish-status" role="status" aria-live="polite"></p>
<button id="github-login" class="text-action">Sign in to an existing GitHub entry</button><label id="owned-label" hidden>Your published entries<select id="owned-entries"></select></label><button id="delete-public" hidden>Remove selected public entry</button><section id="recovery" hidden><h3>Keep access on another device.</h3><p>Guest access stays on this device. Link an email to recover your entry if you lose it.</p><label>Email<input id="email" type="email" autocomplete="email"></label><button id="email-send">Send confirmation email</button><details><summary>Received a code instead?</summary><label>Verification code<input id="email-code" inputmode="numeric" autocomplete="one-time-code" maxlength="8"></label><button id="email-verify">Verify email</button></details><p id="email-status" role="status"></p></section></dialog>
 <script id="preferences" type="application/json">${json({ estimate: preferences.estimate, name: preferences.name, avatarId: preferences.avatarId, hideMoney: preferences.hideMoney === true, keepSubscription: preferences.keepSubscription === true })}</script>${libraries}<script nonce="${nonce}" type="module">const AUDIT=${json(audit)};const DATA=${json(data)};const ASSETS=${json(assets)};const CHOICES=${json(choices)};const RUNTIME=${json(runtime)};${script('story.mjs')}\n${script('slides.mjs')}
${script('exports.mjs')}
${script('sharing.mjs')}
${script('coverage-ui.mjs')}
${script('report-state.mjs')}
${script('report-estimate.mjs')}
${script('report-ui.mjs')}
${script('report-downloads.mjs')}
${script('report-movie.mjs')}</script></body></html>`;
}
