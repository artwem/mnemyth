const openMenu=require('./menu.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const {extname} = require('node:path');
const {chromium} = require('playwright');
const {profile} = require('./profile.cjs');
const buildWorker = require('../tools/cache.cjs');

const types = {'.js':'text/javascript', '.html':'text/html', '.css':'text/css',
  '.webmanifest':'application/manifest+json', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml'};

function release(marker) {
  const files = new Map();
  const worker = buildWorker(path => {
    let data = fs.readFileSync(path);
    if (marker && path === 'mnem.css') data = data + '\n:root { --test-release: ' + marker + '; }';
    files.set(path, data);
    return data;
  });
  if (!marker) assert.equal(worker.source, files.get('sw.js').toString(), 'Run node tools/cache.cjs');
  files.set('sw.js', worker.source);
  return {...worker, files};
}

async function main() {
  let current = release('');
  let failed = false;
  const server = http.createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
    if (!current.files.has(path)) return res.writeHead(404).end();
    if (current.broken === path) {
      failed = true;
      return res.writeHead(503).end();
    }
    res.writeHead(200, {'Content-Type': types[extname(path)], 'Cache-Control':'no-store'});
    res.end(current.files.get(path));
  });
  const browser = await chromium.launch();
  try {
    await new Promise(resolve => server.listen(0, 'localhost', resolve));
    const url = 'http://localhost:' + server.address().port + '/';
    const context = await browser.newContext();
    context.setDefaultTimeout(10000);
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    async function offline(expected, marker) {
      await context.setOffline(true);
      const tab = await context.newPage();
      const response = await tab.goto(url);
      assert(response.fromServiceWorker());
      await tab.click('header [data-tab=favorites]');
      await tab.click('[data-saved=history]');
      await openMenu(tab,'settings');
      await tab.waitForSelector('#palette');
      await tab.click('#closeOptions');
      await tab.click('.primary-nav [data-tab=home]');
      await tab.click('#practice');
      const question=await tab.locator('#v-study h2').first().innerText();
      await tab.click('.primary-nav [data-tab=home]');
      await openMenu(tab,'study');
      assert.equal(await tab.locator('#v-study h2').first().innerText(),question);
      await tab.click('#v-study button:has-text("Завершить")');
      await tab.click('.primary-nav [data-tab=home]');
      await tab.fill('#homeSearch','печень орёл');
      await tab.waitForSelector('#globalResults [data-key=prometheus]');
      await tab.click('.primary-nav [data-tab=cards]');
      await tab.check('#pictured');
      await tab.click('#out [data-person=poseidon]');
      await tab.click('[data-zoom=poseidon]');
      const sheet = await tab.locator('.enlarged [data-art=poseidon]').evaluate(async portrait => {
        const image = new Image();
        image.src = getComputedStyle(portrait).backgroundImage.slice(5, -2);
        await image.decode();
        return image.src;
      });
      assert.equal(sheet, url + 'icons/olympians.webp');
      await tab.keyboard.press('Escape');
      await tab.click('#profile [data-act=pedigree]');
      await tab.waitForSelector('#personaltree .tree-map small:has-text("Мини-карта")');
      await tab.click('#personaltree [data-person=cronus]');
      await tab.click('#centerTree');
      await tab.waitForSelector('#personaltree .focus[data-person=cronus]');
      await tab.click('.primary-nav [data-tab=facts]');
      await tab.locator('#v-facts').getByText('Галерея',{exact:true}).click();
      await tab.click('[data-picture=athena]');
      await tab.locator('.picture-frame').press('ArrowRight');
      await tab.locator('.picture-frame [data-art=zeus]').waitFor();
      await tab.locator('.picture-frame').press('+');
      await tab.locator('.picture-viewer').getByText('150%').waitFor();
      await openMenu(tab,'library');
      if(!marker)await tab.locator('#importEPUB').setInputFiles({
        name:'test.epub',mimeType:'application/epub+zip',
        buffer:require('node:child_process').execFileSync('python',['tests/sample_epub.py'])
      });
      await tab.click('#bookList button:has-text("Читать")');
      await tab.waitForSelector('#readerContent .name-link');
      await tab.waitForFunction(()=>document.querySelector('#readerContent').getBoundingClientRect().top<innerHeight);
      await tab.click('#showMarks');
      await tab.click('#closeReaderTools');
      assert.equal(await tab.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--test-release').trim()), marker);
      assert.deepEqual(await tab.evaluate(() => caches.keys()), [expected.cache]);
      const paths = await tab.evaluate(async key =>
        (await (await caches.open(key)).keys()).map(r => new URL(r.url).pathname.slice(1)), expected.cache);
      assert.deepEqual(paths.sort(), [...expected.paths].sort());
      await tab.close();
      await context.setOffline(false);
      // Finish the automatic online check before switching the server to another build.
      await page.waitForFunction(() => navigator.onLine);
      await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
    }
    await openMenu(page,'study');
    await page.selectOption('#v-study select[aria-label="Тематика"]','Римские имена');
    await page.click('#v-study .primary');
    await page.getByRole('button',{name:'Показать варианты',exact:true}).click();
    await page.locator('.learn-answer').first().click();
    await page.locator('#v-study .primary:enabled').first().waitFor();
    const original = await profile(page);
    assert.equal(Object.keys(original.learning.reviews).length, 1);
    await offline(current, '');
    const before = await profile(page);
    assert.deepEqual(before.learning,original.learning);
    assert.equal(before.positions.m.p,1);
    console.log('Clean install and offline launch OK');

    const good = release('second');
    assert.notEqual(current.cache, good.cache);
    current = good;
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
    await page.waitForFunction(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--test-release').trim() === 'second');
    await offline(good, 'second');
    assert.deepEqual(await profile(page), before);
    console.log('CSS update and offline relaunch OK');

    current = release('third');
    current.broken = 'quiz.js';
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker.addEventListener('statechange', () => { window.updateState = worker.state; });
      }, {once:true});
      await registration.update();
    });
    await page.waitForFunction(() => window.updateState === 'redundant');
    assert(failed, 'Missing simulated HTTP 503');
    await offline(good, 'second');
    assert.deepEqual(await profile(page), before);
    console.log('Failed update preserved working offline release');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
