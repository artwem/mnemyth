const openMenu=require('./menu.cjs');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const fs = require('node:fs');
const {profile} = require('./profile.cjs');
const {release, serve, failUpdate} = require('./pwa-server.cjs');

async function decodeSheet(portrait) {
  const image = new Image();
  image.src = getComputedStyle(portrait).backgroundImage.slice(5, -2);
  await image.decode();
  return image.src;
}

async function main() {
  let current = release('');
  const server = serve(() => current);
  const browser = await chromium.launch();
  try {
    await new Promise(resolve => server.listen(0, 'localhost', resolve));
    const url = 'http://localhost:' + server.address().port + '/';
    const context = await browser.newContext();
    context.setDefaultTimeout(10000);
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    // Serve a prototype alongside the release, outside the precache.
    for (const file of ['index.html','base.css','gallery.css','sample.js','app.js']) {
      const path = 'prototypes/v2/' + file;
      current.files.set(path, fs.readFileSync(path));
    }
    const prototype = await context.newPage();
    const response = await prototype.goto(url + 'prototypes/v2/index.html?variant=gallery');
    assert(!response.fromServiceWorker(), 'Prototype navigation intercepted by the app');
    assert.equal(await prototype.getAttribute('html','data-variant'), 'gallery');
    await prototype.evaluate(() => { window.keepOpen = true; });
    const practice = tab => tab.evaluate(async () => {
      const store = await userStorage.open();
      try { return store.practice; } finally { store.close(); }
    });
    async function offline(expected, marker) {
      await context.setOffline(true);
      const tab = await context.newPage();
      const response = await tab.goto(url);
      assert(response.fromServiceWorker());
      await tab.click('.primary-nav [data-tab=great]');
      await tab.click('#treeAtlas');
      await tab.locator('#v-atlas .earth-map img').evaluate(img=>img.decode());
      await tab.evaluate(async()=>{
        const crop=new Image();
        crop.src='assets/atlas/earth-aegean.svg#svgView(viewBox(300,300,100,110))';
        await crop.decode();
        crop.src='assets/atlas/map-cosmos.svg#ocean';
        await crop.decode();
        for(const sample of atlasSamples){
          for(const file of [sample.file,sample.thumb]){
            const img=new Image();
            img.src='assets/atlas/'+file;
            await img.decode();
          }
        }
      });
      await tab.click('#v-atlas [data-act=map][data-value=cosmos]');
      const sky=tab.locator('#v-atlas [data-act=place]').first();
      await sky.waitFor();
      assert(await sky.evaluate(el=>getComputedStyle(el).minHeight==='44px'));
      await tab.goBack();
      await tab.waitForSelector('#treeAtlas');
      await tab.goBack();
      await tab.waitForSelector('#homeSearch');
      await tab.click('header [data-tab=favorites]');
      await tab.click('[data-saved=history]');
      await openMenu(tab,'settings','appearance');
      await tab.waitForSelector('#palette');
      await tab.click('#closeOptions');
      await tab.click('.primary-nav [data-tab=home]');
      await openMenu(tab,'study');
      assert.deepEqual(await practice(tab), draft);
      await tab.locator('#v-study').getByRole('button',{name:/^Продолжить · 1 \/ 5/}).click();
      await tab.locator('#v-study').getByText('Дальше →').waitFor();
      assert.deepEqual((await profile(tab)).learning,original.learning);
      const question=await tab.locator('#v-study h2').first().innerText();
      assert(!await tab.isVisible('.primary-nav'));
      await tab.getByRole('button',{name:'Отложить',exact:true}).click();
      await openMenu(tab,'study');
      assert.equal(await tab.locator('#v-study h2').first().innerText(),question);
      if (marker === 'third') {
        await tab.click('#v-study button:has-text("Завершить")');
        await tab.click('#studyStart');
        await tab.click('#v-study button:has-text("Завершить")');
      } else {
        await tab.getByRole('button',{name:'Отложить',exact:true}).click();
      }
      await tab.click('.primary-nav [data-tab=home]');
      await tab.fill('#homeSearch','печень орёл');
      await tab.waitForSelector('#globalResults [data-key=prometheus]');
      await tab.click('.primary-nav [data-tab=cards]');
      await tab.click('#openFilters');
      await tab.click('#filterKinds [data-kind=o]');
      await tab.click('#applyFilters');
      await tab.click('#out [data-person=poseidon]');
      await tab.click('[data-zoom=poseidon]');
      const sheet = await tab.locator('.enlarged [data-art=poseidon]').evaluate(decodeSheet);
      assert.equal(sheet, url + 'icons/olympians.webp');
      await tab.keyboard.press('Escape');
      await tab.click('#profile [data-act=pedigree]');
      await tab.waitForSelector('#personaltree .tree-nav select option:has-text("Кронос")',{state:'attached'});
      await tab.click('#personaltree [data-person=cronus]');
      await tab.click('#centerTree');
      await tab.waitForSelector('#personaltree .focus[data-person=cronus]');
      await tab.click('.primary-nav [data-tab=facts]');
      await tab.locator('#v-facts').getByText('Галерея',{exact:true}).click();
      await tab.locator('[data-picture]').first().click();
      const frame=tab.locator('.picture-frame');
      await frame.press('ArrowLeft');
      const last=await frame.locator('[data-art]').evaluate(decodeSheet);
      assert.equal(last,url+'icons/events-76.webp');
      await frame.press('ArrowRight');
      assert.equal(await frame.locator('[data-art]').evaluate(decodeSheet),url+'icons/events-01.webp');
      await frame.press('+');
      await tab.locator('.picture-viewer').getByText('150%').waitFor();
      await tab.click('.primary-nav [data-tab=great]');
      if(await tab.isVisible('#v-atlas'))await tab.click('#treeFamily');
      await tab.selectOption('#treeTabs','great');
      await tab.waitForSelector('[data-olive=zeus]');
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
      const hashes = await tab.evaluate(async key => {
        const cache = await caches.open(key);
        const entries = {};
        for (const request of await cache.keys()) {
          const bytes = await (await cache.match(request)).arrayBuffer();
          const hash = await crypto.subtle.digest('SHA-256', bytes);
          entries[request.url] = Array.from(new Uint8Array(hash));
        }
        return entries;
      }, expected.cache);
      assert.deepEqual(Object.keys(hashes).sort(), expected.paths.map(path => url + path).sort());
      for (const path of expected.paths) {
        assert.deepEqual(hashes[url + path], [...createHash('sha256').update(expected.files.get(path)).digest()], path);
      }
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
    const draft = await practice(page);
    assert(draft);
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
    assert(await prototype.evaluate(() => window.keepOpen), 'Update reloaded the prototype');
    await prototype.close();
    assert.deepEqual(await profile(page), before);
    console.log('CSS update and offline relaunch OK');

    current = release('third');
    await failUpdate(page, current);
    await offline(good, 'second');
    assert.deepEqual(await profile(page), before);
    console.log('Failed update preserved working offline release');
    delete current.broken;
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
    await page.waitForFunction(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--test-release').trim() === 'third');
    await offline(current, 'third');
    assert.deepEqual(await profile(page), before);
    console.log('Retry installed the complete release offline');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
