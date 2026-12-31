import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { writeFile, mkdtemp, readFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import JSZip from 'jszip';
import { claude } from '../../test/fixtures.mjs';
import { twoHomes } from '../../test/seven-tools.mjs';
import { scanAll } from '../../src/scanner.mjs';
import { startPreview } from '../../src/preview.mjs';
import { choicesFor, embeddedAssets, loadPreferences } from '../../src/preferences.mjs';
const cleanup = [];
const folder = process.env.QA_OUTPUT
  ? resolve(process.env.QA_OUTPUT)
  : await mkdtemp(resolve(tmpdir(), 'tokenbill-qa-'));
if (process.env.QA_OUTPUT) await mkdir(folder, { recursive: true });
else cleanup.push(() => rm(folder, { recursive: true, force: true }));
try {
  const args = await twoHomes({ after: (f) => cleanup.push(f) });
  const days = Array.from({ length: 8 }, (_, i) =>
    claude('day' + i, '2026-04-0' + (i + 1) + 'T12:00:00Z', 'claude-sonnet-5-6', {
      input_tokens: 100,
    }),
  );
  await writeFile(
    resolve(args.home, '.claude/projects/days.jsonl'),
    days.map((x) => JSON.stringify(x)).join('\n'),
  );
  const data = await scanAll({ ...args, historyWrites: '1h' });
  const tier = (data.tier ?? data.provisionalTier).tier;
  const choices = choicesFor(tier);
  const preview = await startPreview({
    data,
    choices,
    assets: embeddedAssets(choices),
    preferences: loadPreferences(args.home, tier),
    outPath: resolve(args.home, 'bill.html'),
  });
  cleanup.push(() => preview.close());
  const browser = await chromium.launch({
    ...(process.env.QA_CHROME ? { executablePath: process.env.QA_CHROME } : { channel: 'chrome' }),
    headless: true,
    args: ['--disable-background-networking'],
  });
  cleanup.push(() => browser.close());
  const page = await browser.newPage({
    acceptDownloads: true,
    viewport: { width: 1250, height: 840 },
  });
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.route(/^https?:/, (r) => {
    if (
      r
        .request()
        .url()
        .startsWith(preview.origin + '/')
    )
      return r.continue();
    errors.push('Unexpected network request');
    return r.abort();
  });
  const shot = async (name) => {
    await page.waitForTimeout(1400);
    return page.screenshot({ path: resolve(folder, name + '.png') });
  };
  const total = async () => (await page.locator('#cost-total').innerText()).trim();
  const save = async (id, name) => {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 95000 }),
      page.locator(id).click(),
    ]);
    const path = resolve(folder, name);
    await download.saveAs(path);
    const bytes = await readFile(path);
    assert(bytes.length > 1000);
    assert(!bytes.includes('PRIVATE SENTINEL') && !bytes.includes(preview.token));
    console.log(name, bytes.length);
    return bytes;
  };
  const reopen = async (name) => {
    await page.goto(pathToFileURL(resolve(folder, name)).href);
    await page.locator('#stage svg').first().waitFor();
  };
  const html = async (name) => {
    await page.locator('#method-details').evaluate((e) => (e.open = true));
    await save('#html', name);
  };
  await page.goto(preview.url);
  await shot('initial');
  const count = await page.locator('#filmstrip button').count();
  assert.equal(count, 7);
  assert.equal(await total(), '$22.00');
  await page.getByRole('button', { name: 'Sources', exact: true }).click();
  await shot('sources');
  await page.locator('#estimate').uncheck();
  const recorded = await total();
  assert.equal(recorded, '$14.00');
  await html('recorded.html');
  await page.context().setOffline(true);
  await reopen('recorded.html');
  assert.equal(await total(), recorded);
  await page.getByRole('button', { name: 'Sources', exact: true }).click();
  await page.locator('#estimate').check();
  assert.equal(await total(), '$22.00');
  await html('estimate.html');
  await reopen('estimate.html');
  assert.equal(await total(), '$22.00');
  await page.getByRole('button', { name: 'Your recap', exact: true }).click();
  await shot('formats');
  for (const [target, name, pages] of [
    ['bill', 'bill.png'],
    ['certificate', 'certificate.png'],
    ['bestof', 'pair.pdf', 2],
    ['carousel', 'carousel.pdf', count],
  ]) {
    await page.locator('[data-share="' + target + '"]').click();
    const bytes = await save('#download', name);
    if (pages) {
      assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
      assert.equal(bytes.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length, pages);
    } else {
      assert.equal(bytes.readUInt32BE(16), 2160);
      assert.equal(bytes.readUInt32BE(20), 2700);
    }
  }
  const zip = await JSZip.loadAsync(await save('#zip', 'slides.zip'), { checkCRC32: true });
  const images = zip.file(/\.png$/);
  assert.equal(images.length, count);
  assert.deepEqual(
    await images[0].async('nodebuffer'),
    await readFile(resolve(folder, 'bill.png')),
  );
  assert(await page.locator('#movie').isVisible(), 'Chrome must support MP4');
  const movie = await save('#movie', 'video.mp4');
  assert.equal(movie.toString('ascii', 4, 8), 'ftyp');
  assert(movie.includes('avc1'));
  await page.setViewportSize({ width: 390, height: 844 });
  await reopen('estimate.html');
  await shot('mobile');
  assert.equal(await total(), '$22.00');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log('Offline exports passed');
} finally {
  for (const fn of cleanup.reverse()) await fn();
}
