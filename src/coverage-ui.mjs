export function pricedCoverage({ totalTokens, unpricedTokens }) {
  if (!totalTokens) return 'No recorded tokens';
  const priced = totalTokens - unpricedTokens;
  const share = Math.floor((priced * 10000) / totalTokens) / 100;
  return (
    priced.toLocaleString('en-US') +
    ' priced (' +
    share +
    '%) · ' +
    unpricedTokens.toLocaleString('en-US') +
    ' unpriced'
  );
}
export function renderCoverage(data) {
  const list = document.getElementById('coverage-list');
  list.replaceChildren();
  renderYear(data);
  for (const source of data.sources) {
    const row = document.createElement('div'),
      heading = document.createElement('strong');
    heading.textContent = source.label;
    const dates = document.createElement('span');
    dates.textContent = source.firstDay
      ? source.firstDay + ' – ' + source.lastDay
      : 'No dated requests';
    const days = document.createElement('span');
    days.textContent = source.activeDays + ' request day' + (source.activeDays === 1 ? '' : 's');
    const status = document.createElement('span');
    status.textContent = pricedCoverage(source);
    if (source.unpricedTokens) status.className = 'coverage-gap';
    row.append(heading, days, dates, status);
    list.append(row);
  }
  const notes = [];
  if (!data.sources.length) {
    notes.push('No supported requests found. Check the year and local log folders.');
  }
  const missing = ['Claude Code', 'Codex', 'Cursor'].filter(
    (name) => !data.sources.some((s) => s.label === name),
  );
  if (missing.length) notes.push('No recorded usage found for ' + missing.join(', ') + '.');
  if (data.historical?.additionalUsd > 0)
    notes.push('Claude summary estimates are separate from these records.');
  document.getElementById('coverage-note').textContent = notes.join(' ');
}

function renderYear(data) {
  const { calendar, observed, elapsed } = data.coverage;
  if (!calendar) return;
  const strip = document.getElementById('year-strip');
  strip.replaceChildren();
  const description = document.getElementById('month-detail');
  document.getElementById('year-heading').textContent =
    data.year + ' · ' + observed + ' of ' + elapsed + ' months with requests';
  const labels = {
    future: 'Upcoming',
    empty: 'No records',
    summary: 'Claude summary',
    activity: 'Activity only',
    recorded: 'Recorded',
  };
  function show(m, button, extra) {
    for (const item of strip.children) item.setAttribute('aria-pressed', String(item === button));
    const row = data.monthly.find((r) => r.month === m.month);
    const title = button.textContent + ' · ';
    if (row) {
      const dollars =
        row.totalTokens === row.unpricedTokens
          ? 'No price available'
          : exactUsd(row.pricedCostUsd) + ' at API rates';
      description.textContent =
        title +
        m.requests +
        ' request day' +
        (m.requests === 1 ? '' : 's') +
        ' · ' +
        dollars +
        (row.unpricedTokens
          ? ' · ' + row.unpricedTokens.toLocaleString('en-US') + ' unpriced tokens'
          : '') +
        (m.summary || m.history ? '. Some Claude activity has no matching request.' : '');
    } else
      description.textContent =
        title +
        {
          empty: 'No requests found. If you used AI then, check other profiles or backups.',
          summary: 'Claude reported activity. Summary estimates are separate from monthly costs.',
          activity: 'Claude activity found without request counts. No cost assigned.',
          future: 'This month has not started.',
        }[m.state];
    if (extra.length) {
      const dates = extra.map((d) => Number(d.slice(-2))).join(', ');
      const note =
        'Claude credit in Git on ' + button.textContent + ' ' + dates + '. No cost added.';
      description.textContent =
        m.state === 'empty' ? 'No requests found. ' + note : description.textContent + ' ' + note;
    }
  }
  for (const m of calendar) {
    const button = document.createElement('button');
    button.textContent = new Date(m.month + '-01T00:00Z').toLocaleString('en-US', {
      month: 'short',
      timeZone: 'UTC',
    });
    const extra = (data.git?.addedDates || []).filter((day) => day.startsWith(m.month + '-'));
    const state = extra.length && m.state === 'empty' ? 'activity' : m.state;
    const label =
      button.textContent + ' · ' + labels[state] + (extra.length ? ' · Claude credit in Git' : '');
    button.setAttribute('aria-label', label);
    button.title = label;
    button.dataset.state = state;
    button.setAttribute('aria-pressed', 'false');
    button.onclick = () => show(m, button, extra);
    strip.append(button);
  }
  description.textContent = data.git?.addedDates?.length
    ? 'Select a month to see requests and extra days from Git.'
    : 'Select a month to check its records. No records can also mean time off.';
}
