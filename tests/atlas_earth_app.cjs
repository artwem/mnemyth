'use strict';
const openMenu=require('./menu.cjs');

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const files=['K','G','M','T'].map(k=>'books/'+fs.readdirSync('books').find(n=>n.startsWith(k)&&n.endsWith('.epub')));

// Сценарии 1 и 16 в приложении. Каждый профиль проходит оба способа выбора.
async function check(browser,width,colorScheme,books) {
  const page=await browser.newPage({viewport:{width,height:720},colorScheme,offline:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(!/^(file|blob):/.test(r.url())) errors.push(r.url())});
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
  const atlas=page.locator('#v-atlas');
  const button=(act,val,scope='')=>atlas.locator(scope+' [data-act="'+act+'"]'+
    (val===undefined?'':'[data-value="'+val+'"]')).first();
  const focus=el=>el.evaluate(n=>n.getRootNode().activeElement===n);
  async function fit() {
    await atlas.locator('.earth-map img').evaluate(i=>i.decode());
    assert.ok(await atlas.locator('.earth-map').evaluate(map=>{
      const r=map.getBoundingClientRect();
      const pins=[...map.querySelectorAll('button')].map(b=>b.getBoundingClientRect());
      return document.documentElement.scrollWidth<=innerWidth && map.querySelector('img').alt &&
        pins.every((p,i)=>p.width>=44&&p.height>=44&&p.left>=r.left&&p.right<=r.right&&p.top>=r.top&&p.bottom<=r.bottom&&
          pins.slice(i+1).every(q=>q.left>=p.right||p.left>=q.right||q.top>=p.bottom||p.top>=q.bottom));
    }));
  }
  await button('earth-frame',0).click();
  for(const keyboard of [false,true]) {
    const hit=el=>keyboard?el.press('Enter'):el.click();
    const press=(...args)=>hit(button(...args));
    const back=()=>press('back');
    const filter=async id=>{
      await require('./atlas_menu.cjs')(atlas);
      await atlas.locator('#filter').selectOption(id);
    };
    async function read(key,expected) {
      const ref=button('ref',key);
      if(!await ref.isVisible())await hit(ref.locator('xpath=ancestor::details/summary'));
      await hit(ref);
      await press('read');
      if(books) {
        const target=page.locator('#readerContent .target');
        await target.waitFor();
        await page.waitForFunction(()=>history.state.reader?.atlas);
        assert.equal(await page.evaluate(()=>history.state.reader.place.file),'OPS/'+key.split('|')[2]);
        assert.match(await target.innerText(),expected);
        await hit(page.locator('#backToAtlas'));
        await button('read').waitFor();
      } else {
        await atlas.locator('[role=status]').filter({hasText:'Добавьте книгу'}).waitFor();
        assert.match(await atlas.locator('[role=status]').innerText(),/§216/);
        assert.equal(await page.isVisible('#reader'),false);
      }
      await back();
      assert.ok(await focus(ref));
    }
    await fit();
    if(!keyboard)await press('earth-preview','aegean');
    await press('earth-frame',1,keyboard?'.earth-scales':'.earth-preview');
    await fit();
    await require('./atlas_menu.cjs')(atlas);
    await press('overlay');
    assert.equal(await atlas.locator('.earth-map button').count(),0);
    assert.ok(await atlas.locator('.earth-list button').count());
    await require('./atlas_menu.cjs')(atlas);
    await press('overlay');
    if(!keyboard)await press('earth-preview','pair');
    for(const z of [1,2,3]){
      if(z>1)await press('earth-zoom',z);
      for(const name of ['Парнас','Дельфы']){
        const choice=button('place',name,keyboard?'.earth-list':z===1?'.earth-choice':'.earth-map');
        await hit(choice);
        assert.match(await atlas.locator('h1').innerText(),new RegExp(name));
        await back();
        assert.ok(await focus(choice));
        assert.equal(await choice.getAttribute('aria-pressed'),'true');
        await fit();
      }
    }
    const a=await button('place','Парнас','.earth-map').boundingBox();
    const b=await button('place','Дельфы','.earth-map').boundingBox();
    assert.ok(a.x>b.x&&a.y<b.y);
    const pin=button('place','Дельфы',keyboard?'.earth-list':'.earth-map');
    await hit(pin);
    await filter('h');
    await press('search');
    const query=atlas.locator('input[type=search]');
    const river='Фасис (река)',port='Фасис (порт)';
    await query.fill('Фасис');
    for(const name of books?[river,port]:[port]){
      await press('result',name);
      await press('locate','earth');
      assert.match(await atlas.locator('.earth h2').innerText(),/Восток.*8°/);
      await fit();
      if(!keyboard)await press('earth-group','Устье Фасиса');
      const scope=keyboard?'.earth-list':'.earth-choice';
      for(const value of [river,port])assert.ok(await button('place',value,scope).isVisible());
      const choice=button('place',name,scope);
      await hit(choice);
      if(name===river) {
        await read(river+'|h|ch1-21.xhtml|372',/Фасиса.*течению/s);
        await read(river+'|h|ch1-22.xhtml|161',/искала.*Фасиса/s);
        assert.match(await button('ref',river+'|h|ch1-22.xhtml|161').locator('xpath=ancestor::article').innerText(),/неясно/);
      } else {
        assert.equal(await button('ref',port+'|h|ch1-22.xhtml|161').count(),0);
        await read(port+'|h|ch1-22.xhtml|216',/порта.*едой/s);
      }
      await back();
      assert.ok(await focus(choice));
      await back();
      await back();
      assert.ok(await focus(button('result',name)));
    }
    if(books){
      await filter('k');
      await query.fill('Фазиса');
      await press('result',river);
      await require('./atlas_menu.cjs')(atlas);
      await press('info');
      assert.match(await atlas.locator('aside').innerText(),/Поти.*Риони.*не установлено.*https:/s);
      await read(river+'|k|ch1-17.xhtml|88',/устье.*Фазиса/s);
      await read(river+'|k|ch2.xhtml|351',/Рион/);
      await require('./atlas_menu.cjs')(atlas);
      await press('info');
      assert.equal(await atlas.locator('aside').count(),0);
      await back();
      await filter('h');
      await query.fill('Фасис');
      await press('result',port);
      await back();
    }
    await back();
    await back();
    assert.ok(await focus(pin));
    assert.match(await atlas.locator('.earth h2').innerText(),/0,32°/);
    await filter('');
    await press('earth-frame',0,'.earth-scales');
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,colorScheme,books?'EPUB':'empty','✓');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])
      for(const theme of ['light','dark'])
        for(const books of [true,false])await check(browser,width,theme,books);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
