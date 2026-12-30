import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../src/report-state.mjs', import.meta.url), 'utf8');
function dialog(priced, consistent) {
  const elements = {};
  const $ = id => elements[id] ??= {};
  $('handle').checkValidity = () => true;
  const context = { $, prefs: {}, roastMode: () => false, publishingConfigured: true,
    publishing: false, DATA: {leaderboardEligible: priced, tokenLeaderboardEligible: consistent} };
  runInNewContext(source.slice(source.indexOf('function updatePublishAvailability'),source.indexOf('let prefs')), context);
  return { $, refresh: context.updatePublishAvailability };
}
test('inconsistent logs show a source action instead of an unusable form', () => {
  const {$, refresh} = dialog(false,false);
  refresh();
  assert.equal($('review-sources').hidden,false);
  assert.equal($('join-options').hidden,true);
  assert.equal($('publish-action').disabled,true);
});
test('partial pricing allows token ranking and certificate-only stays explicit', () => {
  const {$, refresh} = dialog(false,true);
  $('entry-metric').value = 'api-value';
  refresh();
  assert.equal($('publish-action').disabled,true);
  $('entry-metric').value = 'tokens';
  refresh();
  assert.equal($('publish-action').disabled,false);
  $('public-receipt').checked = true;
  $('leaderboard').checked = false;
  refresh();
  assert.match($('publish-action').textContent,/certificate only/);
  $('public-receipt').checked = false;
  refresh();
  assert.equal($('leaderboard').checked,true);
  assert.match($('publish-action').textContent,/see my rank/);
});
