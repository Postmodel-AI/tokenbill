import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs } from '../src/cli-options.mjs';

test('recovery opens the same recap year as the CLI across New Year', async () => {
  const RealDate = Date;
  const originals = new Map(
    ['Date', 'document', 'location', 'fetch'].map((key) => [key, globalThis[key]]),
  );
  try {
    globalThis.location = { hash: '' };
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ captchaRequired: false }) });
    for (const [month, day, expected] of [
      [0, 1, 2026],
      [11, 31, 2027],
      [0, 4, 2026],
      [0, 14, 2026],
      [0, 15, 2027],
    ]) {
      const now = new RealDate(2027, month, day);
      globalThis.Date = class extends RealDate {
        constructor(...args) {
          super(...(args.length ? args : [now.getTime()]));
        }
      };
      const year = {};
      globalThis.document = { getElementById: (id) => (id === 'year' ? year : {}) };
      await import('../web/manage.mjs?date=' + now.getTime());
      assert.equal(Number(year.value), expected);
      assert.equal(Number(year.value), parseArgs([], now).year);
      assert.equal(Number(year.max), 2027);
    }
  } finally {
    for (const [key, value] of originals) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});
