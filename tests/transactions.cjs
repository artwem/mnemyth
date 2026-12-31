const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {execFileSync} = require('node:child_process');

(async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    context.setDefaultTimeout(5000);
    await context.route('http://localhost/**', route => route.fulfill({contentType:'text/html', body:'<body></body>'}));
    async function tab() {
      const page = await context.newPage();
      page.on('pageerror',console.error); await page.goto('http://localhost/');
      await page.addScriptTag({path:'src/materials.js'});
      await page.addScriptTag({path:'src/storage.js'});
      return page;
    }
    const a = await tab(), b = await tab();
    const epub = execFileSync('python',['-X','utf8','tests/sample_epub.py']).toString('base64');
    await a.evaluate(async bytes => {
      const books = await new Promise((resolve,reject) => {
        const request = indexedDB.open('MNEMYTH-local',1);
        request.onupgradeneeded = () => request.result.createObjectStore('books');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const blob = new Blob([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))]);
      await new Promise((resolve,reject) => {
        const tx = books.transaction('books','readwrite');
        tx.objectStore('books').put({blob},'m');
        tx.oncomplete = resolve;
        tx.onabort = reject;
      });
      books.close();
      localStorage.setItem('mnem-favorites','["zeus"]');
      window.ready = userStorage.open();
    },epub);
    await a.locator('#storageUpgrade').waitFor();
    const [file] = await Promise.all([a.waitForEvent('download'),
      a.getByRole('button',{name:'Скачать прежнюю копию'}).click()]);
    const legacy = JSON.parse(await fs.readFile(await file.path(),'utf8'));
    assert.equal(legacy.version,2);
    assert.deepEqual(legacy.favorites,['zeus']);
    a.once('dialog', d => d.accept());
    await a.getByRole('button',{name:'Начать заново'}).click();
    assert.deepEqual(await a.evaluate(async () => {
      window.store = await window.ready;
      return [store.data.favorites, localStorage.getItem('mnem-favorites')];
    }), [[], '["zeus"]']);
    const retained = await a.evaluate(() => new Promise((resolve,reject) => {
      const request = indexedDB.open('MNEMYTH-local',1);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const get = request.result.transaction('books').objectStore('books').get('m');
        get.onsuccess = async () => resolve(btoa(String.fromCharCode(...new Uint8Array(await get.result.blob.arrayBuffer()))));
        get.onerror = () => reject(get.error);
      };
    }));
    assert.equal(retained,epub);
    await b.evaluate(async () => { window.store = await userStorage.open(); });
    await Promise.all([a,b].map((page,i) => page.evaluate(async id => {
      await store.update(data => data.favorites.push(id));
    }, ['athena','zeus'][i])));
    const read = () => a.evaluate(async () => (await store.read()).favorites.sort());
    assert.deepEqual(await read(), ['athena','zeus']);
    await assert.rejects(b.evaluate(() => store.update(data => {
      data.favorites = [];
      throw Error('rollback');
    })), /rollback/);
    assert.deepEqual(await read(), ['athena','zeus']);
    const denied = await tab();
    await assert.rejects(denied.evaluate(async () => {
      indexedDB.open = () => { throw new DOMException('Denied','SecurityError'); };
      await userStorage.open();
    }), /Denied/);
    assert.deepEqual(await read(), ['athena','zeus']);
    await b.evaluate(()=>store.local.setItem('mnem-contrast','high'));
    await a.evaluate(() => store.restore({favorites:['athena']}));
    await assert.rejects(b.evaluate(() => store.update(data => data.favorites.push('zeus'))), /восстановлены/);
    await assert.rejects(b.evaluate(() => store.restore({favorites:[]})), /восстановлены/);
    await assert.rejects(b.evaluate(() => store.backup()), /восстановлены/);
    await b.evaluate(()=>store.local.setItem('mnem-contrast','normal'));
    assert.deepEqual(await a.evaluate(async () => {
      const current=await userStorage.open();
      try{return [current.data.favorites,current.data.saved,current.local.getItem('mnem-contrast')]}
      finally{current.close()}
    }), [['athena'],[{type:'person',key:'athena'}],'high']);
    console.log('Legacy export, clean start, concurrent tabs, rollback and denied access OK');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
