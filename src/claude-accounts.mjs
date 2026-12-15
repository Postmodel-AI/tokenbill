// Session ownership is evidence of association, not billing or payment.
export function accountLedger() {
  const owners = new Map(), sessions = new Map(), accounts = new Set();
  const valid = id => typeof id === 'string' && id.trim().length > 0;
  function link(map, key, value) {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(value);
  }
  const buckets = new Map();
  return {
    owner(row) {
      if (!valid(row.sessionId) || !valid(row.accountUuid)) return;
      accounts.add(row.accountUuid);
      link(owners, row.sessionId, row.accountUuid);
    },
    request(key, session) {
      if (valid(session)) link(sessions, key, session);
    },
    record(key, day, tokens, cost) {
      const candidates = new Set();
      for (const session of sessions.get(key) || [])
        for (const owner of owners.get(session) || []) candidates.add(owner);
      const owner = candidates.size > 1 ? null : candidates.values().next().value;
      const month = day.slice(0,7);
      if (!buckets.has(month)) buckets.set(month, new Map());
      const rows = buckets.get(month);
      if (!rows.has(owner)) rows.set(owner, {pricedCostUsd:0,totalTokens:0,unpricedTokens:0,requests:0});
      const row = rows.get(owner);
      row.requests++;
      row.totalTokens += tokens;
      if (cost == null) row.unpricedTokens += tokens;
      else row.pricedCostUsd += cost;
    },
    report(year, cutoff, gaps) {
      const ids = [...accounts].sort();
      const months = [];
      for (let i=1;i<=12;i++) {
        const month = year+'-'+String(i).padStart(2,'0');
        if (month > cutoff.slice(0,7)) break;
        const rows = buckets.get(month);
        months.push({month, missingActivityDays:gaps.filter(d=>d.startsWith(month)),
          accounts:ids.map(id=>rows?.get(id) ?? null),
          unknown:rows?.get(undefined) ?? null, conflicting:rows?.get(null) ?? null});
      }
      return {accountCount:ids.length,months};
    }
  };
}
