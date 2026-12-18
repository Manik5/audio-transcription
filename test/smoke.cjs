const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright-core');

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
    const url = process.env.APP_URL || 'http://127.0.0.1:8765/';
    const unexpected = [];
    page.on('pageerror', err => unexpected.push(err.message));
    page.on('request', req => {
      if (new URL(req.url()).origin !== new URL(url).origin || req.method() !== 'GET') unexpected.push(req.url());
    });
    await page.goto(url);
    assert.equal(await page.inputValue('#language'), 'it');
    await page.click('#enlarge');
    await page.reload();
    assert.equal(await page.innerText('#enlarge span'), 'Testo normale');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    await page.setInputFiles('#file', { name: 'rotto.opus', mimeType: 'audio/ogg', buffer: Buffer.from('invalid') });
    await page.waitForSelector('#problem');
    await page.click('#back');
    await page.click('#sample');
    await page.click('#cancel');
    await page.setInputFiles('#file', path.join(__dirname, '../web/esempio.opus'));
    await page.waitForSelector('#result', { timeout: 120000 });
    assert.match(await page.innerText('#text'), /domani.*farmacia/i);
    await page.click('#copy');
    await page.getByText('Testo copiato').waitFor();
    await page.click('#play');
    await page.getByText('Pausa').waitFor();
    await page.click('#again');
    assert.equal(await page.textContent('#text'), '');
    assert.deepEqual(unexpected, []);
    console.log('Italian audio, large text, invalid file, cancel, replay and copy passed.');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
