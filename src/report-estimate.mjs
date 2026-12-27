const historyData = DATA.historical;
const historyChoice = $('estimate');
const exactUsd = (n) =>
  n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: n > 0 && n < 0.01 ? 4 : 2,
  });
historyChoice.checked =
  (prefs.estimate ?? historyData?.writesMode === '1h') &&
  !!historyData?.additionalUsd &&
  DATA.totals.totalTokens > DATA.totals.unpricedTokens;
const useEstimate = () =>
  historyChoice.checked && !roastMode() && historyData?.available && historyData.additionalUsd > 0;
if (
  historyData?.available &&
  historyData.additionalUsd > 0 &&
  DATA.totals.totalTokens > DATA.totals.unpricedTokens
) {
  $('history-panel').hidden = false;
  $('estimate-label').textContent =
    'Include older Claude activity · ' + usd(historyData.estimatedUsd) + ' estimated';
  const share = historyData.additionalUsd / historyData.estimatedUsd;
  $('estimate-detail').textContent =
    exactUsd(DATA.totals.apiCostUsd) +
    ' recorded + ' +
    exactUsd(historyData.additionalUsd) +
    ' from Claude summaries. Rankings and break-even use recorded requests only.';
  const addAmount = (label, amount, target = 'estimate-lines') => {
    const row = document.createElement('div'),
      name = document.createElement('span'),
      value = document.createElement('strong');
    name.textContent = label;
    value.textContent = amount;
    row.append(name, value);
    $(target).append(row);
  };
  addAmount(
    'Estimated share of total',
    share.toLocaleString('en-US', { style: 'percent', maximumFractionDigits: 1 }),
  );
  for (const m of [...(historyData.models || [])].sort(
    (a, b) => b.additionalUsd - a.additionalUsd,
  )) {
    if (m.additionalUsd > 0) addAmount(m.model, exactUsd(m.additionalUsd), 'estimated-models');
  }
  $('model-estimates').hidden = !$('estimated-models').childElementCount;
  const hour = historyData.ifHourWritesUsd;
  $('cache-scenario').textContent =
    historyData.writesMode === '1h'
      ? 'Assuming one-hour cache writes for missing Claude history. Five-minute writes would give ' +
        exactUsd(historyData.ifShortWritesUsd) +
        '. The summaries omit the duration.'
      : Number.isFinite(hour) && Math.abs(hour - historyData.estimatedUsd) >= 0.01
        ? 'We assumed five-minute cache writes for missing requests. At one-hour rates the total would be ' +
          exactUsd(hour) +
          '. The summaries don’t specify the duration.'
        : 'The estimate uses the same rate table as your recorded requests.';
  $('show-math').onclick = () => $('estimate-math').showModal();
  $('inspect-rates').onclick = () => {
    $('estimate-math').close();
    const panel = $('method-details');
    panel.open = true;
    panel.querySelector('summary').focus();
    panel.scrollIntoView();
  };
  historyChoice.onchange = () => {
    revision++;
    panelGeneration++;
    prepared = null;
    $('save-post').hidden = $('continue-post').hidden = true;
    $('include-paid').checked = false;
    refreshComparison();
    render();
    showSlide(0);
    if (platform) $('post-caption').value = captionForSelection();
  };
}
