function showSlide(index) {
  if (roastMode()) index = slides.findIndex((s) => s.id === 'certificate');
  selected = (index + slides.length) % slides.length;
  const certificate = slides[selected].id === 'certificate';
  document.querySelector('aside').classList.toggle('on-certificate', certificate && !!DATA.tier);
  $('quick-editor').hidden = !DATA.tier || !certificate || roastMode();
  $('promotion').hidden = !DATA.tier || certificate || roastMode();
  $('cost-mix').hidden =
    !DATA.totals.totalTokens || certificate || useEstimate() || !DATA.sources.length;
  $('stage').classList.toggle('plaque-reveal', certificate);
  $('report-star').hidden =
    !certificate || roastMode() || !$('download-thanks').hidden || $('dismiss-star').disabled;
  document.querySelector('.identity').classList.toggle('waiting', !!DATA.tier && !certificate);
  $('reveal').hidden = !DATA.tier || certificate;
  $('stage').innerHTML = slides[selected].svg;
  {
    shareTarget = ['bill', 'certificate'].includes(slides[selected].id)
      ? slides[selected].id
      : 'carousel';
  }
  updateShare();
  $('stage-label').textContent =
    String(selected + 1).padStart(2, '0') +
    ' / ' +
    String(slides.length).padStart(2, '0') +
    ' · ' +
    slides[selected].title;
  $('slide-position').textContent =
    selected + 1 + ' / ' + slides.length + ' · ' + slides[selected].title;
  for (const [i, b] of [...$('filmstrip').children].entries())
    b.setAttribute('aria-pressed', String(i === selected));
}
function render() {
  if (DATA.totals.totalTokens) {
    const recorded =
      DATA.totals.apiCostUsd >= 1000 ? exactUsd(DATA.totals.apiCostUsd) : apiAmount(DATA);
    $('cost-total').textContent = useEstimate() ? usd(historyData.estimatedUsd) : recorded;
    $('cost-summary-label').textContent = useEstimate()
      ? 'Estimated API cost'
      : DATA.quality.complete
        ? 'At API rates'
        : apiLabel(DATA);
  }
  const previousId = slides[selected]?.id;
  slides = makeSlides(
    { ...DATA, rankSnapshot: roastMode() ? null : rankSnapshot },
    roastMode()
      ? { ...prefs, name: 'Anonymous', hideMoney: true }
      : {
          ...prefs,
          estimate: useEstimate(),
          shareGit: $('share-git').checked,
          sharePaid: $('include-paid').checked ? $('paid').valueAsNumber : null,
        },
    ASSETS,
    CHOICES,
  );
  $('filmstrip').replaceChildren();
  $('slides').replaceChildren();
  for (const [i, s] of slides.entries()) {
    const button = document.createElement('button');
    button.setAttribute('aria-label', s.title);
    const thumb = document.createElement('div');
    thumb.innerHTML = s.svg;
    const text = document.createElement('span');
    text.textContent = i + 1 + ' · ' + s.title;
    button.append(thumb, text);
    button.onclick = () => showSlide(i);
    $('filmstrip').append(button);
    const figure = document.createElement('figure');
    figure.innerHTML = s.svg;
    figure.dataset.slide = s.id;
    $('slides').append(figure);
  }
  $('filmstrip').style.gridTemplateColumns = 'repeat(' + slides.length + ',minmax(0,1fr))';
  selected = Math.max(
    0,
    slides.findIndex((s) => s.id === previousId),
  );
  showSlide(selected);
  $('personal-preview').innerHTML = slides.find((s) => s.id === 'certificate').svg;
  for (const [i, b] of [...$('avatars').children].entries()) {
    b.setAttribute('aria-pressed', String(b.dataset.id === prefs.avatarId));
    b.hidden =
      !expandedCharacters &&
      i >= 2 &&
      b.dataset.id !== 'neutral' &&
      b.dataset.id !== prefs.avatarId;
  }
  for (const button of $('portraits').children) {
    button.setAttribute('aria-pressed', String(button.dataset.id === prefs.avatarId));
  }
  if ($('plaque-name').value !== prefs.name) $('plaque-name').value = prefs.name;
  $('private-price').checked = $('hide-money').checked = !!prefs.hideMoney;
  $('preferences').textContent = JSON.stringify(prefs).replace(/</g, '\\u003c');
  $('greeting').textContent = prefs.name ? prefs.name + ', the bill is in.' : 'The bill is in.';
}
function persist() {
  revision++;
  prepared = null;
  $('continue-post').hidden = true;
  $('save-post').hidden = true;
  rankSnapshot = null;
  render();
  if (!RUNTIME.local) {
    $('save-status').textContent = 'Save an offline copy to keep edits.';
    return Promise.resolve();
  }
  const next = { ...prefs };
  $('quick-status').textContent = '';
  $('save-status').textContent = 'Saving…';
  saving = saving
    .catch(() => {})
    .then(() =>
      local('/api/preferences', {
        name: next.name,
        avatarId: next.avatarId,
        hideMoney: !!next.hideMoney,
      }),
    )
    .then(() => ($('save-status').textContent = 'Saved on this device.'))
    .catch((e) => {
      $('quick-status').textContent = $('save-status').textContent = 'Not saved. ' + e.message;
      throw e;
    });
  return saving;
}
for (const [i, choice] of CHOICES.entries()) {
  const b = document.createElement('button');
  b.dataset.id = choice.id;
  if (i >= 2 && choice.id !== 'neutral') b.hidden = true;
  b.setAttribute(
    'aria-label',
    choice.id === 'neutral' ? 'Postmodel halfsun' : 'Character ' + (i + 1),
  );
  if (choice.file) {
    const img = document.createElement('img');
    img.src = ASSETS[choice.file];
    img.alt = '';
    b.append(img);
  } else {
    const icon = new Image(32, 16);
    icon.src = ASSETS['tokenbill-mark.svg'];
    icon.alt = '';
    b.append(icon);
  }
  b.onclick = () => {
    prefs.avatarId = choice.id;
    selected = slides.findIndex((s) => s.id === 'certificate');
    persist().catch(() => {});
  };
  $('avatars').append(b);
  const inline = b.cloneNode(true);
  inline.hidden = false;
  inline.onclick = b.onclick;
  $('portraits').append(inline);
}
$('cost-total').title = DATA.valuation;
$('active-days').textContent = DATA.totals.activeDays.toLocaleString('en-US');
$('more-characters').hidden = CHOICES.length <= 3;
let expandedCharacters = false;
$('more-characters').onclick = () => {
  expandedCharacters = !expandedCharacters;
  for (const [i, b] of [...$('avatars').children].entries())
    if (i >= 2 && b.dataset.id !== 'neutral')
      b.hidden = !expandedCharacters && b.dataset.id !== prefs.avatarId;
  $('more-characters').textContent = expandedCharacters ? 'Fewer characters' : 'More characters';
};
$('plaque-name').oninput = () => {
  $('name').value = $('plaque-name').value;
  $('name').oninput();
};
$('private-price').onchange = () => {
  $('hide-money').checked = $('private-price').checked;
  $('hide-money').onchange();
};
$('name').value = prefs.name;
$('name').oninput = () => {
  prefs.name = $('name').value;
  persist().catch(() => {});
};
$('customise').onclick = () => {
  shareTarget = 'certificate';
  showSlide(slides.findIndex((s) => s.id === 'certificate'));
  $('personalize').showModal();
};
$('personal-done').onclick = async () => {
  try {
    await saving;
    $('personalize').close();
  } catch (e) {
    $('save-status').textContent = e.message;
  }
};
$('shuffle').onclick = () => {
  const choices = CHOICES.filter((a) => a.file && a.id !== prefs.avatarId);
  if (choices.length) {
    prefs.avatarId = choices[Math.floor(Math.random() * choices.length)].id;
    selected = slides.findIndex((s) => s.id === 'certificate');
    persist().catch(() => {});
  }
};
$('reset').onclick = () => {
  prefs = { ...prefs, name: '', avatarId: CHOICES[0].id };
  $('name').value = '';
  persist().catch(() => {});
};
$('previous').onclick = () => showSlide(selected - 1);
$('next').onclick = () => showSlide(selected + 1);
$('stage').onkeydown = (e) => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    showSlide(selected + (e.key === 'ArrowRight' ? 1 : -1));
  }
};
function updateShare() {
  const carousel = shareTarget === 'carousel' && !roastMode();
  $('formats').classList.toggle('all-slides', carousel);
  $('git-option').hidden =
    !carousel || !DATA.git?.dailyCommits || !DATA.git.totalCommits || !!prefs.hideMoney;
  $('roast-option').hidden = !DATA.tier || (!roastMode() && shareTarget !== 'certificate');
  $('share-help').hidden = !roastMode() && shareTarget !== 'bestof' && !carousel;

  if (roastMode()) {
    shareTarget = 'certificate';
    $('download').textContent = 'Save roast · PNG';
    $('share-help').textContent =
      'Only your character, year, title and joke. Your title still hints at your usage tier.';
    return;
  }
  for (const b of document.querySelectorAll('[data-share]'))
    b.setAttribute('aria-pressed', String(b.dataset.share === shareTarget));
  $('download').textContent =
    shareTarget === 'bestof'
      ? 'Save both · PDF'
      : shareTarget === 'carousel'
        ? 'Save carousel · PDF'
        : 'Save ' + shareTarget + ' · PNG';
  $('share-help').textContent =
    shareTarget === 'bestof'
      ? 'Two pages. Your bill and your title.'
      : shareTarget === 'carousel'
        ? slides.length + ' slides, including your bill and certificate.'
        : 'One image. ' +
          (shareTarget === 'bill'
            ? useEstimate()
              ? 'Estimated API cost by tool.'
              : 'Your recorded usage, itemised.'
            : 'Your name, character and earned title.');
}
$('tier-name').textContent =
  DATA.tier?.name || (DATA.totals.totalTokens ? 'Recorded usage' : 'No usage found');
$('roast').textContent =
  DATA.tier?.roast ||
  (DATA.totals.totalTokens
    ? 'Your tokens are counted. A complete priced record is needed for a title.'
    : 'No supported usage found on this computer. Check your retained Claude Code or Codex logs, then run TokenBill again.');
$('scope').textContent = DATA.coverage.start
  ? DATA.totals.totalTokens.toLocaleString('en-US') +
    ' recorded tokens · ' +
    pricedCoverage(DATA.totals) +
    ' · ' +
    DATA.coverage.start +
    ' to ' +
    DATA.coverage.end
  : 'No dated usage found. Check the supported logs on this computer.';
$('method').textContent =
  DATA.valuation +
  '. Pricing version: ' +
  DATA.pricingVersion +
  '. Sources: ' +
  (DATA.sources.map((s) => s.label).join(', ') || 'none found') +
  '.';
if (historyData) {
  const note = document.createElement('p');
  note.textContent =
    'Other computers or accounts? Use --include-home for another computer’s backup, --claude-dir or --codex-dir for other profiles, and --cursor-csv for Cursor. Only available records can be counted.';
  if (historyData.available)
    note.textContent +=
      ' Claude summary periods: ' +
      [...new Set(historyData.windows.map((w) => w.start + ' to ' + w.end))].join(', ') +
      '. The estimate assumes maximum overlap and ' +
      (historyData.writesMode === '1h' ? 'one-hour' : 'five-minute') +
      ' cache writes.';
  if (historyData.skipped)
    note.textContent +=
      ' Skipped ' + historyData.skipped + ' summaries with missing, invalid or out-of-period data.';
  if (historyData.unpricedTokens)
    note.textContent +=
      ' Extra tokens without prices: ' + historyData.unpricedTokens.toLocaleString('en-US') + '.';
  $('issues').append(note);
}
for (const warning of DATA.warnings) {
  const p = document.createElement('p');
  p.textContent = warning;
  $('warnings').append(p);
}
async function openPublish() {
  if (!RUNTIME.local) {
    status(
      'Rerun TokenBill in the terminal for optional public participation. Private downloads work here.',
    );
    return;
  }
  const eligible = DATA.tokenLeaderboardEligible ?? DATA.leaderboardEligible;
  $('board-year').textContent = DATA.year;
  $('handle').value = '';
  $('public-receipt').checked = false;
  $('leaderboard').checked = true;
  $('entry-metric').value = DATA.leaderboardEligible ? 'api-value' : 'tokens';
  $('entry-metric').disabled = !DATA.leaderboardEligible;
  $('publish-title').textContent = eligible ? 'See where you rank' : 'Check your usage first';
  const tokens = new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(DATA.totals.totalTokens);
  $('publish-fields').hidden = prefs.hideMoney || roastMode();
  $('publish-fields').textContent = !eligible
    ? 'We need consistent, dated requests to rank your usage. Check the source warnings and scan again. Your report stays private.'
    : DATA.leaderboardEligible
      ? apiAmount(DATA) + ' at API rates · ' + tokens + ' tokens'
      : tokens + ' tokens · Some rates are missing, so you can rank by tokens only.';
  $('publish-status').textContent = 'Checking leaderboard access…';
  publishingConfigured = false;
  updatePublishAvailability();
  $('publish').showModal();
  if (!$('join-options').hidden) $('handle').focus();
  try {
    const state = await local('/api/auth/status');
    publishingConfigured = state.configured;
    updatePublishAvailability();
    $('owned-entries').replaceChildren();
    for (const e of state.entries || []) {
      const o = document.createElement('option');
      o.value = e.id;
      o.textContent = e.year + ' · ' + e.scope;
      $('owned-entries').append(o);
    }
    $('owned-label').hidden = !state.entries?.length;
    $('delete-public').hidden = !state.entries?.length;
    $('recovery').hidden = !state.authenticated;
    if (state.destination) {
      $('recover-link').href = state.destination + '/manage';
      $('recover-link').target = '_blank';
      $('recover-link').rel = 'noopener noreferrer';
      $('recover-link').hidden = false;
    }
    $('publish-status').textContent = !state.configured
      ? 'Public service is not configured. Private exports work normally.'
      : state.destination === 'https://www.postmodel.ai/tokenbill'
        ? ''
        : 'Publishing to ' + state.destination;
  } catch (e) {
    $('publish-status').textContent = e.message;
  }
}
$('public-receipt').onchange = $('leaderboard').onchange = updatePublishAvailability;
$('review-sources').onclick = () => {
  $('publish').close();
  selectView('source-coverage');
  $('source-coverage').scrollIntoView({ block: 'start' });
};
$('handle').oninput = updatePublishAvailability;
$('entry-metric').onchange = updatePublishAvailability;
$('share').onclick = openPublish;
$('manage').onclick = openPublish;
$('github-login').onclick = async () => {
  try {
    const auth = await local('/api/login', {});
    location.assign(auth.url);
  } catch (e) {
    $('publish-status').textContent = e.message;
  }
};
$('publish-action').onclick = async () => {
  if (publishing || prefs.hideMoney || roastMode() || !$('handle').reportValidity()) return;
  publishing = true;
  updatePublishAvailability();
  try {
    await saving;
    const visibility = {
      publicReceipt: $('public-receipt').checked,
      leaderboard: $('leaderboard').checked,
    };
    if (!visibility.publicReceipt && !visibility.leaderboard)
      throw new Error('Choose a public link or ranking entry first.');
    const response = await local('/api/publish', {
      visibility,
      hideMoney: !!prefs.hideMoney,
      handle: $('handle').value,
      scope: $('entry-scope').value,
      metric: $('entry-metric').value,
      guest: true,
      captchaToken,
    });
    rankSnapshot = response.rank
      ? {
          rank: response.rank,
          participants: response.participants,
          asOf: response.asOf,
          metric: response.metric || $('entry-metric').value,
        }
      : null;
    render();
    const certificateIndex = slides.findIndex((s) => s.id === 'certificate');
    if (certificateIndex >= 0) {
      shareTarget = 'certificate';
      showSlide(certificateIndex);
    }
    $('publish-status').textContent = response.rank
      ? 'Published. #' + response.rank + ' of ' + response.participants + ' participants.'
      : 'Public certificate created.';
    if (response.linkUnavailable)
      $('publish-status').textContent += ' Link unavailable. Manage or remove the entry below.';
    if (response.url) {
      const a = document.createElement('a');
      a.href = response.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = ' Open public certificate ↗';
      $('publish-status').append(a);
    }
    $('recovery').hidden = false;
    const own = document.createElement('option');
    own.value = response.id;
    own.textContent = DATA.year + ' · ' + $('entry-scope').value;
    if (![...$('owned-entries').options].some((o) => o.value === response.id))
      $('owned-entries').append(own);
    $('owned-entries').value = response.id;
    $('owned-label').hidden = false;
    $('delete-public').hidden = false;
  } catch (e) {
    $('publish-status').textContent = e.message + ' Your private report is unchanged.';
    if (e.message.includes('verification challenge')) $('verify-human').hidden = false;
  } finally {
    captchaToken = null;
    publishing = false;
    updatePublishAvailability();
  }
};
$('delete-public').onclick = async () => {
  try {
    const chosen = $('owned-entries').value;
    await local('/api/delete', { id: chosen });
    for (const o of [...$('owned-entries').options]) if (o.value === chosen) o.remove();
    rankSnapshot = null;
    render();
    $('publish-status').textContent = 'Public entry removed.';
    $('delete-public').hidden = !$('owned-entries').options.length;
    $('owned-label').hidden = !$('owned-entries').options.length;
  } catch (e) {
    $('publish-status').textContent = e.message;
  }
};
$('email-send').onclick = async () => {
  try {
    await local('/api/email/request', { email: $('email').value });
    $('email-status').textContent =
      'Open the link in your email to confirm your address. You can close this window.';
  } catch (e) {
    $('email-status').textContent = e.message;
  }
};
$('email-verify').onclick = async () => {
  try {
    await local('/api/email/verify', { email: $('email').value, code: $('email-code').value });
    $('email-code').value = '';
    $('email-status').textContent = 'Email verified. You can recover access on another device.';
  } catch (e) {
    $('email-status').textContent = e.message;
  }
};
render();

$('verify-human').onclick = async () => {
  try {
    const popup = window.open('about:blank', '_blank', 'width=500,height=650');
    if (!popup) {
      $('publish-status').textContent =
        'Allow popups for this report, then try verification again.';
      return;
    }
    challengeWindow = popup;
    const config = await local('/api/challenge', {});
    if (challengeWindow !== popup || popup.closed) return;
    challengeState = crypto.randomUUID();
    const u = new URL(config.url);
    challengeOrigin = u.origin;
    u.searchParams.set('origin', location.origin);
    u.searchParams.set('state', challengeState);
    popup.location.replace(u.href);
  } catch (e) {
    challengeWindow?.close();
    challengeWindow = null;
    $('publish-status').textContent = e.message;
  }
};
window.addEventListener('message', (e) => {
  if (
    !challengeWindow ||
    !challengeState ||
    !e.data?.captchaToken ||
    e.source !== challengeWindow ||
    e.origin !== challengeOrigin ||
    e.data?.state !== challengeState ||
    typeof e.data?.captchaToken !== 'string' ||
    e.data.captchaToken.length > 5000
  )
    return;
  captchaToken = e.data.captchaToken;
  challengeWindow = null;
  challengeState = null;
  $('verify-human').hidden = true;
  $('publish-status').textContent =
    'Browser verification complete. Review your choices and publish.';
});

// A queued close event can belong to a previous opening of this dialog.
$('social').addEventListener('close', () => {
  if ($('social').open) return;
  panelGeneration++;
  prepared = null;
});

const provisional = !!DATA.provisionalTier,
  hasTitle = !!DATA.tier;
const community = document.querySelector('.community');
community.hidden = !RUNTIME.configured;
$('share').hidden = !DATA.tokenLeaderboardEligible;
if (!DATA.leaderboardEligible && DATA.tokenLeaderboardEligible) $('entry-metric').value = 'tokens';
$('shuffle').hidden = CHOICES.length < 2;
$('customise').hidden = !hasTitle;
$('reveal').hidden = !hasTitle;
const views = [...document.querySelectorAll('[data-view]')];
const compactPanel = matchMedia('(max-width:900px)');
function placeReportNav() {
  const parent = document.querySelector(compactPanel.matches ? '.workspace' : '.workspace aside');
  parent.prepend($('report-nav'));
}
placeReportNav();
compactPanel.addEventListener('change', placeReportNav);
function selectView(id) {
  document.querySelector('aside').classList.toggle('on-recap', id === 'formats');
  for (const b of views) {
    const active = b.dataset.view === id;
    b.setAttribute('aria-pressed', String(active));
    $(b.dataset.view).hidden = !active;
  }
}
for (const b of views) {
  b.setAttribute('aria-controls', b.dataset.view);
  b.onclick = () => {
    selectView(b.dataset.view);
    if (compactPanel.matches) $('report-nav').scrollIntoView({ block: 'start' });
  };
  if (b.dataset.view === 'activity-info')
    b.hidden = !DATA.activity?.length && !DATA.annualActivity?.days && !DATA.git;
  if (['formats', 'break-panel'].includes(b.dataset.view)) b.hidden = !DATA.totals.totalTokens;
}
selectView(DATA.totals.totalTokens > DATA.totals.unpricedTokens ? 'formats' : 'source-coverage');
$('add-history').onclick = () => $('import-guide').showModal();
$('reveal').onclick = () => {
  if (!hasTitle) return;
  showSlide(slides.findIndex((s) => s.id === 'certificate'));
  $('portraits').querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
  if (compactPanel.matches) $('report-nav').scrollIntoView({ block: 'start' });
};
$('hide-money').onchange = () => {
  prefs.hideMoney = $('hide-money').checked;
  persist().catch(() => {});
};
$('hide-money').checked = !!prefs.hideMoney;
$('roast-option').hidden = !hasTitle || shareTarget !== 'certificate';
$('roast-only').onchange = () => {
  revision++;
  panelGeneration++;
  prepared = null;
  const active = roastMode();
  if (active) {
    $('include-paid').checked = false;
    historyChoice.checked = false;
    refreshComparison();
  }
  document.body.classList.toggle('anonymous', active);
  for (const selector of [
    '.intro',
    '#break-panel',
    '#activity-info',
    '#source-coverage',
    'footer',
    '#warnings',
    '.share-choices',
    '#more-formats',
    '#filmstrip',
    '#slide-nav',
    '#customise',
    '#reveal',
    '#report-nav',
    '#print',
    '#html',
  ]) {
    const control = document.querySelector(selector);
    if (active) {
      control.dataset.restoreHidden = String(control.hidden);
      control.hidden = true;
    } else control.hidden = control.dataset.restoreHidden === 'true';
  }
  $('movie').hidden =
    active ||
    !globalThis.MediaRecorder?.isTypeSupported(movieType) ||
    !HTMLCanvasElement.prototype.captureStream ||
    !hasTitle;
  community.hidden = active || !RUNTIME.configured;
  $('name').value = prefs.name;
  render();
  status(active ? 'The exported roast hides your name and amount. Keep the HTML private.' : '');
};
renderCoverage(DATA);
for (const source of DATA.sources) {
  const row = document.createElement('p');
  const amount = source.pricedCostUsd ?? source.costUsd;
  row.textContent =
    source.label +
    ' · ' +
    (amount == null || source.unpricedTokens >= source.totalTokens
      ? 'Unpriced'
      : usd(amount) + ' at API rates') +
    (source.unpricedTokens
      ? ' · ' + source.unpricedTokens.toLocaleString('en-US') + ' unpriced tokens'
      : '');
  if (source.firstDay)
    row.append(
      ' · ' +
        source.firstDay +
        ' to ' +
        source.lastDay +
        ' · ' +
        source.activeDays +
        ' active days',
    );
  const file =
    source.provider === 'claude'
      ? 'brands/claude-code.png'
      : source.provider === 'codex'
        ? 'brands/codex.png'
        : null;
  if (file && ASSETS[file]) {
    const icon = new Image(24, 24);
    icon.alt = '';
    icon.src = ASSETS[file];
    row.prepend(icon);
  }
  $('cost-lines').append(row);
  const item = document.createElement('div');
  const label = document.createElement('span');
  label.textContent = source.label;
  const amountLabel = document.createElement('strong');
  const priced = amount != null && source.unpricedTokens < source.totalTokens;
  amountLabel.textContent = priced ? usd(amount) : 'Unpriced';
  const meter = document.createElement('progress');
  meter.max = 1;
  meter.value = priced && DATA.totals.apiCostUsd ? amount / DATA.totals.apiCostUsd : 0;
  meter.setAttribute('aria-label', source.label + ' share of recorded cost');
  if (row.firstElementChild) label.prepend(row.firstElementChild.cloneNode());
  item.append(label, meter, amountLabel);
  $('mix-lines').append(item);
}
if (provisional)
  document.querySelector('.eyebrow').textContent = 'Provisional title · priced usage';
if (DATA.annualActivity?.days) {
  $('request-calendar').hidden = false;
  const counts = DATA.annualActivity.months;
  const peak = Math.max(...counts, 1);
  counts.forEach((count, i) => {
    const month = new Date(Date.UTC(DATA.year, i, 1)).toLocaleString('en', {
      month: 'short',
      timeZone: 'UTC',
    });
    const column = document.createElement('div');
    const bar = document.createElement('i');
    bar.style.height = (count / peak) * 68 + 'px';
    column.title = month + ' · ' + count + ' active days';
    column.append(String(count), bar, month);
    $('request-bars').append(column);
  });
}
if (DATA.annualActivity?.days) {
  const title = document.createElement('strong');
  const n = DATA.annualActivity.days;
  title.textContent = n + (n === 1 ? ' active day in ' : ' active days in ') + DATA.year;
  const detail = document.createElement('p');
  detail.textContent =
    'Each local date counts once across tools and agents. Missing logs can leave days uncounted.';
  $('activity-lines').append(title, detail);
}
$('share-git').onchange = () => {
  revision++;
  prepared = null;
  $('continue-post').hidden = $('save-post').hidden = true;
  render();
  const idx = slides.findIndex((s) => s.id === 'commits');
  if (idx >= 0) showSlide(idx);
  else {
    shareTarget = 'carousel';
    updateShare();
  }
};
if (DATA.git?.summary) {
  if (DATA.git.totalCommits && DATA.git.dailyCommits) {
    const count = document.createElement('p');
    count.textContent =
      DATA.git.totalCommits.toLocaleString('en-US') +
      ' non-merge Git commits across ' +
      Object.keys(DATA.git.dailyCommits).length +
      ' active Git days. Add the calendar under All slides.';
    $('activity-lines').append(count);
  }
  const title = document.createElement('strong');
  title.textContent =
    DATA.git.totalDays + (DATA.git.totalDays === 1 ? ' day' : ' days') + ' of activity';
  const detail = document.createElement('p');
  detail.textContent = DATA.git.summary;
  $('activity-lines').append(title, detail);
}
for (const a of DATA.activity || []) {
  const row = document.createElement('p');
  row.className = 'activity-summary';
  row.textContent =
    (a.tool === 'claude' ? 'Claude Code' : 'Codex') +
    ' · ' +
    a.days +
    (a.days === 1 ? ' activity day · ' : ' activity days · ') +
    a.weekends +
    (a.weekends === 1 ? ' weekend day · ' : ' weekend days · ') +
    a.longest +
    '-day streak';
  if (a.inputDays)
    row.textContent +=
      ' · ' +
      a.inputDays +
      (a.inputDays === 1 ? ' day with inputs · ' : ' days with inputs · ') +
      a.lateDays +
      ' with inputs before 5 am';
  if (a.estimatedMinutes >= 60)
    row.textContent +=
      ' · about ' +
      Math.round(a.estimatedMinutes / 60) +
      (a.estimatedMinutes < 90 ? ' hour' : ' hours') +
      ' between nearby inputs';
  $('activity-lines').append(row);
}
if (!DATA.totals.totalTokens) {
  $('greeting').textContent = DATA.git?.addedDates?.length
    ? 'Activity found without token counts'
    : 'No dated usage found';
  $('rate-note').hidden = true;
  $('cost-total').textContent = '—';
  $('cost-summary-label').textContent = 'No priced requests';
  $('stage-label').textContent = 'Check your sources';
  $('warnings').append(
    'Browser-only chats are not included. Run --verify to check folders. Try --include-home for another computer, --claude-dir or --codex-dir for a profile, or --cursor-csv for Cursor. ',
  );
  if (historyData?.additionalUsd > 0)
    $('warnings').append(
      'Summary-only estimate: ' +
        exactUsd(historyData.estimatedUsd) +
        '. No dated requests to verify it. ',
    );
}
const t = DATA.totals;
if (DATA.warnings.length || DATA.coverage.review) {
  $('issues').append(...$('warnings').querySelectorAll('p'));
  const quality = DATA.usageQuality || {};
  const { observed, elapsed } = DATA.coverage;
  const link = document.createElement('button');
  link.className = 'text-action';
  link.textContent = 'View sources';
  link.onclick = () => {
    selectView('source-coverage');
    document.querySelector('[data-view=source-coverage]').focus();
    $('report-nav').scrollIntoView({ block: 'start' });
  };
  if (t.totalTokens) {
    const thin = observed < elapsed;

    const notes = [];
    if (thin) notes.push('Requests in ' + observed + ' of ' + elapsed + ' months.');
    else if (t.unpricedTokens) notes.push('Some tokens have no price.');
    else if (quality.claudeSummaryGapDays) notes.push('Older Claude activity found.');
    else notes.push('Check coverage before sharing.');
    const detail = document.createElement('p');
    if (t.unpricedTokens)
      detail.textContent =
        t.unpricedTokens.toLocaleString('en-US') + ' tokens excluded from the price. ';
    if (quality.claudeSummaryGapDays)
      detail.textContent +=
        'Claude reports ' +
        quality.claudeSummaryGapDays +
        ' more activity ' +
        (quality.claudeSummaryGapDays === 1 ? 'day.' : 'days.');
    if (detail.textContent) $('coverage-list').after(detail);
    $('warnings').append(notes.join(' ') + ' ', link);
  }
  const details = document.createElement('button');
  details.className = 'text-action';
  details.textContent = 'Calculation details';
  details.onclick = () => {
    $('method-details').open = true;
    $('method-details').scrollIntoView();
  };
  $('coverage-note').after(details);
}
const missing = (DATA.topModels || [])
  .filter((m) => m.unpricedTokens > 0)
  .sort((a, b) => b.unpricedTokens - a.unpricedTokens);
if (missing.length) {
  const details = document.createElement('details'),
    summary = document.createElement('summary');
  summary.textContent = 'Excluded from the price · ' + missing.length + ' model labels';
  details.append(summary);
  for (const m of missing) {
    const line = document.createElement('p');
    line.textContent =
      m.model + ' · ' + m.unpricedTokens.toLocaleString('en-US') + ' unpriced tokens';
    details.append(line);
  }
  $('cost-lines').append(details);
}
if (AUDIT.length) {
  $('price-audit').hidden = false;
  for (const values of AUDIT.sort((a, b) => b[5] - a[5])) {
    const row = $('audit-lines').insertRow();
    values.forEach((v, i) => {
      row.insertCell().textContent =
        i === 5
          ? v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })
          : i === 3
            ? v.toLocaleString('en-US')
            : String(v);
    });
  }
}
$('audit-source').textContent =
  'Source scope · ' +
  (DATA.usageQuality?.scope || 'retained records') +
  '. Dates use UTC. Rates · ' +
  DATA.pricingVersion +
  '.';
const billMonth = $('bill-month'),
  paidInput = $('paid'),
  consent = $('include-paid');
let monthlyMode = false,
  paymentShared = false;
let reportPayment = t.subPaidUsd ?? '';
const monthEdits = new Map();
const monthPayment = () =>
  monthEdits.get(billMonth.value) ??
  DATA.planSummary?.months?.[billMonth.value] ??
  t.subMonthly ??
  '';
if (DATA.planSummary)
  $('plan-note').textContent =
    DATA.planSummary.count +
    ' payment periods entered. Monthly amounts include all overlapping plans. Review any direct API use before comparing.';
billMonth.min = DATA.year + '-01';
billMonth.max = DATA.coverage.asOf?.startsWith(DATA.year + '-')
  ? DATA.coverage.asOf.slice(0, 7)
  : DATA.year + '-12';
billMonth.value = DATA.coverage.end?.slice(0, 7) || billMonth.max;
function refreshComparison() {
  const amount = paidInput.valueAsNumber,
    month = monthlyMode ? billMonth.value : '';
  const invalidMonth = monthlyMode && (!month || !billMonth.validity.valid);
  const r = breakEven(DATA, invalidMonth || !paidInput.validity.valid ? NaN : amount, month);
  const valid = ['free', 'below', 'reached'].includes(r.state);
  $('permission-copy').textContent = useEstimate()
    ? 'Show my payment on the estimated receipt and video'
    : 'Include payment, difference and break-even in carousel and video';
  consent.disabled =
    roastMode() ||
    monthlyMode ||
    !valid ||
    !Number.isFinite(t.apiCostUsd) ||
    t.totalTokens <= t.unpricedTokens;
  if (consent.disabled) consent.checked = false;
  $('paid-permission').hidden = monthlyMode;
  const fmt = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const date = r.day
    ? new Date(r.day + 'T00:00:00Z').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : '';
  const text = {
    free: 'Free plan. There is no paid threshold.',
    empty: 'No recorded usage for these dates.',
    unpriced: 'No priced records for these dates.',
    invalid: invalidMonth
      ? 'Choose a month in this report year.'
      : 'Enter a nonnegative amount in dollars and cents.',
    reached: r.partial
      ? 'Priced usage reached your payment by ' + date + '.'
      : 'Break-even on ' + date + '.',
    below: r.partial
      ? 'Priced records alone did not reach your payment.'
      : 'API cost stayed below your payment.',
  };
  const delta = r.total - amount;
  const gap =
    delta === 0
      ? ' Exactly equal.'
      : ' ' +
        (Math.abs(delta) < 0.01 ? 'Less than 1¢' : fmt(Math.abs(delta))) +
        (delta > 0 ? ' above' : ' below') +
        ' the entered payment.';
  $('compare-values').replaceChildren();
  if (valid && Number.isFinite(r.total)) {
    for (const [label, value] of [
      ['Subscriptions', amount],
      [r.partial ? 'Priced requests' : 'At API rates', r.total],
    ]) {
      const row = document.createElement('div');
      const price = document.createElement('strong');
      const bar = document.createElement('progress');
      price.textContent = fmt(value);
      bar.max = Math.max(amount, r.total, 0.01);
      bar.value = value;
      bar.setAttribute('aria-label', label);
      row.append(label, price, bar);
      $('compare-values').append(row);
    }
  }
  $('subscriptions').textContent =
    (paidInput.value === '' && !invalidMonth && !paidInput.validity.badInput ? '' : text[r.state]) +
    (r.total != null
      ? ' ' +
        fmt(r.total) +
        ' at API rates.' +
        gap +
        (r.partial ? ' Partial coverage.' + (r.day ? ' The exact date is uncertain.' : '') : '')
      : '');
  if (consent.checked || paymentShared || slides.some((s) => s.id === 'comparison')) {
    paymentShared = consent.checked;
    revision++;
    prepared = null;
    panelGeneration++;
    $('continue-post').hidden = $('save-post').hidden = true;
    render();
  }
}
function changePeriod(monthly) {
  monthlyMode = monthly;
  $('plans').hidden = monthly;
  paidInput.readOnly = !monthly && $('plan-list').childElementCount > 0;
  $('whole').setAttribute('aria-pressed', String(!monthly));
  $('monthly').setAttribute('aria-pressed', String(monthly));
  $('month-row').hidden = !monthly;
  $('paid-label').textContent = monthly ? 'Paid that month ($)' : 'Total paid for this report ($)';
  paidInput.value = monthly ? monthPayment() : reportPayment;
  consent.checked = false;
  refreshComparison();
}
$('whole').onclick = () => changePeriod(false);
$('monthly').onclick = () => changePeriod(true);
const planList = $('plan-list');
let directTotal = reportPayment;
function updatePlans() {
  const rows = [...planList.children];
  let cents = 0;
  for (const row of rows) {
    const fields = [...row.querySelectorAll('input[type=number]')];
    if (!fields.every((f) => f.validity.valid)) {
      cents = NaN;
      break;
    }
    const [price, months, accounts] = fields.map((f) => f.valueAsNumber);
    cents += Math.round(price * 100) * months * accounts;
  }
  paidInput.readOnly = rows.length > 0;
  reportPayment = rows.length
    ? Number.isSafeInteger(cents)
      ? (cents / 100).toFixed(2)
      : ''
    : directTotal;
  paidInput.value = reportPayment;
  consent.checked = false;
  refreshComparison();
}
$('add-plan').onclick = () => {
  if (!planList.childElementCount) directTotal = paidInput.value;
  const row = $('plan-template').content.firstElementChild.cloneNode(true);
  row.querySelector('button').onclick = () => {
    row.remove();
    updatePlans();
  };
  row.oninput = updatePlans;
  planList.append(row);
  updatePlans();
  row.querySelector('input').focus();
};
consent.onchange = refreshComparison;
paidInput.oninput = () => {
  if (monthlyMode) monthEdits.set(billMonth.value, paidInput.value);
  else reportPayment = paidInput.value;
  consent.checked = false;
  refreshComparison();
};
billMonth.oninput = () => {
  paidInput.value = monthPayment();
  consent.checked = false;
  refreshComparison();
};
changePeriod(false);

function captionForSelection() {
  if (DATA.tier && (roastMode() || (prefs.hideMoney && shareTarget === 'certificate'))) {
    return (
      (DATA.provisionalTier ? 'Provisional title · ' : '') +
      DATA.tier.name +
      ' · ' +
      DATA.tier.roast +
      '\nWhat did you get?\nhttps://postmodel.ai/tokenbill'
    );
  }
  if (useEstimate())
    return (
      'At API rates, my ' +
      DATA.year +
      ' AI usage would have cost about ' +
      usd(historyData.estimatedUsd) +
      '.\n\nThat’s an estimate from my usage logs and Claude summaries. My subscriptions were billed separately.\n\nWhat would yours cost? https://postmodel.ai/tokenbill'
    );
  return reportCaption(DATA);
}

if (RUNTIME.local && new URLSearchParams(location.search).get('publish') === '1') openPublish();
