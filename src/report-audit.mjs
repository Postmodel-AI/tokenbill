import { getRate, PRICING_VERSION, CATEGORIES } from './rates.mjs';
export function reportAudit(data) {
  const audit = [];
  if (data.pricingVersion === PRICING_VERSION) {
    const labels = [
      'New input',
      'Output',
      'Cache reads',
      'Short cache writes',
      'Long cache writes',
    ];
    for (const row of data.aggregates || []) {
      const price = getRate(row.model);
      const rates = row.band === 'long' ? price?.long : price?.rates;
      if (!rates) continue;
      CATEGORIES.forEach((key, i) => {
        const count = row[key];
        if (count > 0 && Number.isSafeInteger(count) && rates[i] != null) {
          audit.push([row.model, row.band, labels[i], count, rates[i], (count * rates[i]) / 1e6]);
        }
      });
    }
  }
  return audit;
}
