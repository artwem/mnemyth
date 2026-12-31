'use strict';
const openMenu=require('./menu.cjs');
// Сценарии 2–7 в приложении с итоговыми иллюстрациями.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const files=['K','G','M','T'].map(k=>'books/'+fs.readdirSync('books').find(n=>n.startsWith(k)&&n.endsWith('.epub')));

async function check(browser,width,colorScheme,books) {
  const page=await browser.newPage({viewport:{width,height:690},colorScheme,offline:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(()=>document.documentElement.style.fontSize='20px');
  if(books) {
    await openMenu(page,'library');
    await page.setInputFiles('#importEPUB',files);
    await page.waitForFunction(()=>document.querySelector('#bookList').innerText.split('Точные ссылки').length===5);
    await page.click('.brand');
  }
  await page.click('.primary-nav [data-tab=great]');
  await page.click('#treeAtlas');
  const root=page.locator('#v-atlas');
  const action=(a,v,scope='')=>root.locator(scope+' [data-act="'+a+'"]'+(v===undefined?'':'[data-value="'+v+'"]'));
  const filter=async id=>{
    await require('./atlas_menu.cjs')(root);
    await root.locator('#filter').selectOption(id);
  };

  for(const keyboard of [false,true]) {
    const use=button=>keyboard?button.press('Enter'):button.click();
    const hit=(...args)=>use(action(...args));
    const panel=keyboard?'.cosmos-list':'.cosmos-map';
    const earth=keyboard?'.earth-list':'.earth-map';
    const place=name=>action('place',name,panel);
    async function back(button) {
      await page.goBack();
      await button.waitFor();
      await button.evaluate(el=>{
        const rect=el.getBoundingClientRect();
        if(el!==el.getRootNode().activeElement||rect.top<0||rect.bottom>innerHeight)
          throw Error('Фокус после возврата: '+el.outerHTML);
      });
    }
    async function layout() {
      const map=root.locator('.cosmos-map');
      await map.locator('img').evaluate(el=>el.decode());
      assert.ok(await map.evaluate(el=>{
        const bounds=el.getBoundingClientRect();
        const rects=[...el.querySelectorAll('button')].map(b=>b.getBoundingClientRect());
        return el.querySelector('img').alt && document.documentElement.scrollWidth<=innerWidth &&
          rects.every((r,i)=>r.width>=44&&r.height>=44&&r.left>=bounds.left&&r.right<=bounds.right&&
            rects.slice(i+1).every(b=>b.left>=r.right||b.right<=r.left||b.top>=r.bottom||b.bottom<=r.top));
      }));
    }
    async function read(button,book,chapter,p) {
      if(!await button.isVisible())await use(button.locator('xpath=ancestor::details/summary'));
      await use(button);
      await root.getByText(new RegExp(chapter+' §'+p+'(?![0-9])')).first().waitFor();
      await hit('read');
      if(books) {
        const node=page.locator('#readerContent .target');
        await node.waitFor();
        await page.waitForFunction(book=>history.state.reader?.atlas===book,book);
        assert.equal(await page.evaluate(()=>history.state.reader.place.file),'OPS/ch1-'+chapter+'.xhtml');
        assert.ok((await node.innerText()).trim());
        if(p===159)assert.match(await node.evaluate(el=>el.nextElementSibling.nextElementSibling.innerText),/Тартар/i);
        await page.click('#backToAtlas');
        await action('read').waitFor();
      } else {
        const status=root.locator('[role=status]');
        await status.filter({hasText:'Добавьте книгу'}).waitFor();
        assert.match(await status.innerText(),new RegExp('§'+p));
        assert.equal(await page.isVisible('#reader'),false);
      }
      await back(button);
    }
    const key=(name,book,ch,p)=>[name,book,'ch1-'+ch+'.xhtml',p].join('|');
    const stop=async(name,book,ch,p)=>{
      const button=action('ref',key(name,book,ch,p),panel);
      await read(button,book,ch,p);
      assert.equal(await button.getAttribute('aria-pressed'),'true');
    };
    await filter('');
    await hit('map','cosmos');
    await layout();
    assert.deepEqual(await action('place',undefined,'.cosmos-list').allTextContents(),
      ['Олимп','Земля','Океан','Царство Аида','Тартар']);
    await require('./atlas_menu.cjs')(root);
    await hit('overlay');
    assert.equal(await root.locator('.cosmos-map button').count(),0);
    await require('./atlas_menu.cjs')(root);
    await hit('overlay');
    const arcs=place('Океан');
    assert.equal(await arcs.count(),keyboard?1:2);
    for(let i=0;i<await arcs.count();i++) {
      await use(arcs.nth(i));
      await back(arcs.nth(i));
      assert.equal(await arcs.nth(i).getAttribute('aria-pressed'),'true');
    }
    await use(place('Земля'));
    await hit('locate','earth');
    await back(action('locate','earth'));
    await back(place('Земля'));
    for(const name of ['царство Аида','Тартар']) {
      await use(place(name));
      assert.equal(await action('locate','earth').count(),0);
      await back(place(name));
    }

    await filter('m');
    const mountain=place('Олимп');
    await use(mountain);
    await hit('locate','earth');
    assert.match(await root.locator('.earth h2').innerText(),/8°/);
    await hit('earth-zoom',2);
    const pin=action('place','Олимп',earth);
    for(const [book,ch,p] of [['m',12,121],['h',13,268],['t',12,73],['k',5,42]]) {
      await filter(book);
      await use(pin);
      const ref=key('Олимп',book,ch,p);
      await hit('scene',ref);
      await read(action('again',ref),book,ch,p);
      await hit('locate','cosmos');
      await use(mountain);
      await read(action('again',ref),book,ch,p);
      await back(mountain);
      await hit('map','earth');
      assert.match(await root.locator('.earth h2').innerText(),/1,6°/);
      await back(action('locate','cosmos'));
      await back(pin);
    }
    await back(action('locate','earth'));
    await back(mountain);
    await hit('cosmos-depth','deep');
    await layout();
    await stop('Стикс','m',13,76);
    await stop('царство Аида','m',13,77);
    await stop('царство Аида','m',18,15);
    await stop('Тартар','m',13,80);
    async function sisyphus(button) {
      await use(button);
      await read(action('panorama','p19'),'m',21,159);
      await back(button);
    }
    await sisyphus(action('place','Тартар','.cosmos-list'));
    assert.equal(await action('ref',key('Тартар','m',13,80),panel).getAttribute('aria-pressed'),'true');
    await hit('cosmos-depth','overview');
    await sisyphus(place('Тартар'));
    await hit('cosmos-depth','deep');
    await filter('h');
    await stop('Стикс','h',17,6);
    const tartarus=action('place','Тартар','.cosmos-list');
    await use(tartarus);
    assert.match(await root.locator('figcaption').innerText(),/Миф/);
    await read(action('ref',key('Тартар','h',37,94)).first(),'h',37,94);
    await back(tartarus);
    await filter('t');
    await stop('Стикс','t',7,92);
    assert.equal(await root.locator('.cosmos-deep path').count(),0);
    await hit('cosmos-depth','overview');
    assert.equal(await arcs.count(),0);
    assert.doesNotMatch(await root.locator('.cosmos-map img').getAttribute('alt'),/Океан/);
    await hit('cosmos-depth','deep');
    await filter('k');
    await hit('cosmos-path','k');
    await stop('Ахерон','k',5,64);
    await hit('cosmos-path','ko');
    await stop('Стикс','k',15,103);
    await filter('');
    await hit('cosmos-path','m');
    assert.equal(await action('ref',undefined,panel).count(),7);
    await hit('cosmos-depth','overview');
    await hit('map','earth');
    console.log(width,colorScheme,books?'EPUB':'без книг',keyboard?'список':'карта','✓');
  }
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch();
  try {
    for(const width of [320,375,430])for(const theme of ['light','dark'])
      await Promise.all([true,false].map(books=>check(browser,width,theme,books)));
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
