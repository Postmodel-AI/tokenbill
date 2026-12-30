// Capture before rendering. Serializing the live DOM duplicates dynamic rows
// and can retain transient form and dialog content on every export.
const blankReport = RUNTIME.local ? null : document.documentElement.cloneNode(true);
const $ = (id) => document.getElementById(id);
let shareTarget = 'bill',
  publishingConfigured = false;
function updatePublishAvailability() {
  const privateAmount = prefs.hideMoney || roastMode();
  $('publish-privacy').hidden = !privateAmount;
  const eligible = DATA.tokenLeaderboardEligible ?? DATA.leaderboardEligible;
  const certificate = $('public-receipt').checked;
  $('list-option').hidden = !certificate;
  if (!certificate) $('leaderboard').checked = true;
  $('join-options').hidden = privateAmount || !eligible;
  $('review-sources').hidden = !!eligible;
  $('name-error').hidden = !$('handle').value || $('handle').checkValidity();
  $('publish-action').textContent = publishing
    ? 'Publishing…'
    : $('leaderboard').checked
      ? 'Join leaderboard and see my rank'
      : 'Create public certificate only';
  $('publish-action').disabled =
    privateAmount ||
    !eligible ||
    publishing ||
    !publishingConfigured ||
    ($('entry-metric').value === 'api-value' && !DATA.leaderboardEligible);
}
let prefs = JSON.parse($('preferences').textContent),
  slides = [],
  selected = 0,
  saving = Promise.resolve(),
  publishing = false,
  exporting = false,
  platform = null,
  prepared = null,
  panelGeneration = 0,
  revision = 0,
  rankSnapshot = null,
  captchaToken = null,
  challengeWindow = null,
  challengeState = null,
  challengeOrigin = null;
function status(text) {
  $('status').textContent = text;
}
async function local(path, body) {
  if (!RUNTIME.local)
    throw new Error(
      'Rerun TokenBill in your terminal to manage public entries. Private exports work here.',
    );
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'X-TokenBill-Token': RUNTIME.token,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || 'Action failed');
  return value;
}
const roastMode = () => $('roast-only').checked;
$('roast-only').checked = false;
