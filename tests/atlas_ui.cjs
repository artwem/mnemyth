'use strict';
const openMenu=require('./menu.cjs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const url=pathToFileURL(path.resolve('prototypes/atlas/index.html')).href;
const files=['M','G','T','K'].map(prefix=>path.resolve('books',fs.readdirSync('books')
  .find(n=>n.startsWith(prefix)&&n.endsWith('.epub'))));

async function cards(page,keyboard,books,app=false) {
  const root=app?page.locator('#v-atlas'):page;
  const focused=target=>target.evaluate(el=>el===el.getRootNode().activeElement);
  const button=(act,val)=>root.locator('[data-act="'+act+'"]'+(val===undefined?'':'[data-value="'+val+'"]')).first();
  const hit=async b=>keyboard?b.press('Enter'):b.click();
  const press=async(a,val)=>{if(app&&a==='info')await require('./atlas_menu.cjs')(root);await hit(button(a,val))};
  const back=async()=>{
    if(app) await page.goBack();
    else await press('back');
  };
  async function reader(key){
    const target=page.locator('#readerContent .target');
    await target.waitFor();
    await page.waitForFunction(()=>history.state.reader?.atlas);
    assert.equal(await page.evaluate(()=>history.state.reader.place.file),'OPS/'+key.split('|')[2]);
    assert.ok((await target.innerText()).trim());
    await page.click('#backToAtlas');
    await button('read').waitFor();
  }
  const filter=async id=>{
    await require('./atlas_menu.cjs')(root);
    await root.locator('#filter').selectOption(id);
  };
  async function check(key) {
    const target=button('ref',key);
    if(!await target.isVisible()) await hit(target.locator('xpath=ancestor::details/summary'));
    await hit(target);
    const p='§'+key.split('|').at(-1);
    await press('read');
    if(app&&books) await reader(key);
    else if(books) {
      await root.locator('main h1').filter({hasText:p}).waitFor();
      assert.ok((await root.locator('main p').first().innerText()).length>6);
      await back();
    } else await root.locator('[role=status]').filter({hasText:p}).waitFor();
    await back();
    assert.ok(await focused(target),key);
  }
  await press('earth-frame',1);
  if(!keyboard) await (app?press('earth-preview','pair'):press('earth-group','Парнас'));
  const delphi=root.locator((keyboard?'.earth-list ':'.earth-choice ')+'[data-value="Дельфы"]');
  await hit(delphi);
  await back();
  await press('earth-zoom',2);
  await press('earth-zoom',3);
  const mark=root.locator((keyboard?'.earth-list ':'.earth-map ')+'[data-value="Дельфы"]');
  await hit(mark);
  if(books) {
    for(const key of ['Дельфы|m|ch1-10.xhtml|47','Дельфы|m|ch1-10.xhtml|51','Дельфы|m|ch1-13.xhtml|56']) {
      await press('scene',key);
      assert.equal(await button('scene',key).getAttribute('aria-pressed'),'true');
      assert.ok(await button('again',key).isVisible());
    }
    for(const n of ['Фокида','Омфал']) {
      await press('place',n);
      if(n==='Фокида') assert.ok(await button('place','Дельфы').isVisible());
      await check(n==='Фокида'?'Фокида|m|ch1-18.xhtml|37':'Дельфы|k|ch1-33.xhtml|43');
      await back();
    }
    for(const ref of ['m|ch1-10.xhtml|47','m|ch1-10.xhtml|51','m|ch1-13.xhtml|56','k|ch1-6.xhtml|27','k|ch1-6.xhtml|64'])
      await check('Дельфы|'+ref);
    if(app){
      await press('scene','Дельфы|m|ch1-10.xhtml|51');
      await press('again');
      await press('episode');
      await page.waitForSelector('dialog.episode[open] [data-version="delphi-riddle-m"]');
      await page.click('[aria-label="Закрыть эпизод"]');
      await page.waitForFunction(()=>!history.state.episode);
      await back();
      assert.ok(await focused(button('again')));
      await press('character','artemis');
      await page.waitForSelector('#profile .directory-card');
    }else{
      await press('person','artemis');
      assert.match(await page.innerText('main h1'),/Артемида/);
    }
    await back();
    await press('place','Офрис');
    for(const p of [63,149,163]) await check('Офрис|m|ch1-5.xhtml|'+p);
    for(const p of [19,20]) await check('Бросок камня|m|ch1-6.xhtml|'+p);
    await check('Офрис|m|ch1-10.xhtml|47');
    await press('place','Олимп');
    await check('Олимп|m|ch1-9.xhtml|48');
    await back();
    await back();
    await press('place','Парнас');
    for(const part of ['10.xhtml|47','13.xhtml|55','13.xhtml|56']) await check('Парнас|m|ch1-'+part);
    await filter('k');
    assert.equal(await button('place','Дельфы').count(),0);
    for(const p of [12,13]) await check('Парнас|k|ch1-10.xhtml|'+p);
    await check('Олимп|k|ch1-10.xhtml|18');
    await check('Парнас|k|ch1-31.xhtml|43');
    await press('place','Итака');
    await press('routes');
    const second='Остров Эола|k|ch1-30.xhtml|42';
    await press('stop',second);
    await press('read');
    if(app) await reader(second);
    else {
      await root.locator('main h1').filter({hasText:'§42'}).waitFor();
      await back();
    }
    await back();
    assert.equal(await button('stop',second).getAttribute('aria-pressed'),'true');
    for(const key of ['Остров Эола|40','Итака|41','Остров Эола|42','Ээя|50','Ээя|69','Остров сирен|74','Остров сирен|78','Тринакрия|95','Итака|101'])
      await check(key.replace('|','|k|ch1-30.xhtml|'));
    await back();
    await back();
    await back();
    await press('search');
    const query=root.locator('input[type=search]');
    await filter('h');
    await query.fill('Симплегады');
    await press('result','Симплегады');
    await press('routes');
    await check('Симплегады|h|ch1-21.xhtml|256');
    await press('plans');
    assert.equal(await button('ref','Симплегады|h|ch1-21.xhtml|256').count(),0);
    await check('Симплегады|h|ch1-21.xhtml|316');
    await filter('k');
    await press('plans');
    await press('info');
    for(const part of ['ch1-18.xhtml|6','ch1-18.xhtml|12','ch2.xhtml|381']) await check('Истр|k|'+part);
    await press('place','Адриатическое море');
    assert.ok(await button('again','Адриатическое море|k|ch1-18.xhtml|12').isVisible());
    await back();
    await back();
    await back();
    await filter('');
    for(const [term,n,key] of [
      ['Пифо','Дельфы','h|ch1-26.xhtml|80'],['Пифос','Дельфы','t|ch2-110.xhtml|2'],
      ['Ида','Ида (Крит)','m|ch1-5.xhtml|158'],['Ида (Фригия)','Ида (Фригия)','t|ch1-3.xhtml|14']]) {
      await query.fill(term);
      await press('result',n);
      await check(n+'|'+key);
      if(n.startsWith('Ида')) await check(n+'|m|ch2-122.xhtml|2');
      await back();
      assert.equal(await query.inputValue(),term);
      assert.ok(await focused(button('result',n)),n);
    }
    await query.fill('Идааа');
    assert.match(await root.locator('#results').innerText(),/Ничего/);
    await back();
  }
  await filter('h');
  await press('search');
  const query=root.locator('input[type=search]');
  await query.fill('Фасис');
  for(const [n,part] of [['Фасис (река)','21.xhtml|372'],['Фасис (порт)','22.xhtml|216']]) {
    await press('result',n);
    await press('locate','earth');
    assert.match(await root.locator('.earth h2').innerText(),/Восток.*8°/);
    if(keyboard) {
      await hit(root.locator('.earth-list [data-value="'+n+'"]'));
      await back();
    } else {
      await press('earth-group','Устье Фасиса');
      assert.equal(await root.locator('.earth-choice button').count(),2);
    }
    await back();
    await check(n+'|h|ch1-'+part);
    await back();
  }
  await filter('k');
  await query.fill('Фазиса');
  await press('result','Фасис (река)');
  await press('info');
  assert.match(await root.locator('aside').first().innerText(),/Риони/);
  await check('Фасис (река)|k|ch1-17.xhtml|88');
  await check('Фасис (река)|k|ch2.xhtml|351');
  await press('info');
  await back();
  await back();
  await back();
  assert.ok(await focused(mark));
  assert.match(await root.locator('.earth h2').innerText(),/0,32°/);
}

async function run(browser,width,colorScheme,books) {
  const page=await browser.newPage({viewport:{width,height:720},colorScheme,reducedMotion:'reduce',offline:true});
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{if(!/^(file|blob):/.test(req.url())) errors.push(req.url());});
  const app=process.argv.includes('--app');
  if(app){
    await page.goto(pathToFileURL('index.html').href);
    await page.waitForFunction(()=>window.mnemTab);
    await page.evaluate(()=>document.documentElement.style.fontSize='20px');
    if(books){
      await openMenu(page,'library');
      await page.setInputFiles('#importEPUB',files);
      await page.waitForFunction(()=>document.querySelector('#bookList').innerText.split('Точные ссылки').length===5);
      await page.click('.brand');
    }
    await page.click('.primary-nav [data-tab=great]');
    await page.click('#treeAtlas');
    const root=page.locator('#v-atlas');
    await require('./atlas_menu.cjs')(root);
    await root.locator('[data-act=overlay]').click();
    assert.equal(await root.locator('.earth-map button').count(),0);
    await require('./atlas_menu.cjs')(root);
    await root.locator('[data-act=overlay]').click();
    await root.locator('[data-act=search]').click();
    const images=root.locator('.result img');
    assert.equal(await images.count(),19);
    const names=await page.evaluate(()=>atlasSamples.filter(x=>x.id.startsWith("p")).map(x=>[x.id,AtlasData.graphics[x.id].place,x.alt]));
    for(const [id,name,alt] of names){
      const result=root.locator('.result[data-value="'+name+'"]');
      const thumb=result.locator('img');
      await thumb.scrollIntoViewIfNeeded();
      await thumb.evaluate(img=>img.decode());
      assert.equal(await thumb.getAttribute('alt'),'');
      await result.press('Enter');
      const full=root.locator('img[data-art="'+id+'"]');
      await full.evaluate(img=>img.decode());
      assert.equal(await full.getAttribute('alt'),alt);
      assert.ok(await full.evaluate(img=>Math.abs(img.width-2*img.height)<=1&&img.width<=innerWidth));
      await page.goBack();
      await result.waitFor();
    }
    await page.goBack();
    await page.evaluate(()=>{
      window.overflow=[];
      const main=document.querySelector('#v-atlas').shadowRoot.querySelector('section');
      new MutationObserver(()=>{
        if(document.documentElement.scrollWidth>innerWidth) overflow.push(main.innerText.slice(0,100));
      }).observe(main,{childList:true,subtree:true});
    });
    for(const keyboard of [false,true]){
      try{
        await cards(page,keyboard,books,true);
        assert.deepEqual(errors,[]);
        assert.deepEqual(await page.evaluate(()=>overflow.slice(0,2)),[]);
      }catch(e){
        console.error({width,colorScheme,books,keyboard,errors},await root.locator('section.atlas').innerText().then(x=>x.slice(0,180)));
        throw e;
      }
    }
    console.log(width,colorScheme,books?'EPUB':'без книг','11–16 ✓');
    return page.close();
  }
  await page.goto(url);
  assert.match(await page.innerText('main'),/спойлеры/);
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).fontSize),'20px');
  if(books) {
    await page.setInputFiles('#books',files);
    await page.locator('[role=status]').filter({hasText:'Кун'}).waitFor();
  }
  await page.click('[data-act=start]');
  await page.evaluate(()=>{
    window.overflow=[];
    new MutationObserver(()=>{
      if(document.documentElement.scrollWidth>innerWidth) overflow.push(document.querySelector('main').innerText.slice(0,100));
    }).observe(document.querySelector('main'),{childList:true,subtree:true});
  });
  for(const keyboard of [false,true]) {
    for(const [name,test] of Object.entries({earth:require('./atlas_earth.cjs'),cosmos:require('./atlas_cosmos.cjs'),
      ...(books?{plans:require('./atlas_plans.cjs')}:{}),cards})) {
      if(process.env.ONLY&&process.env.ONLY!==name) continue;
      try {
        await page.click('[data-act=map][data-value=earth]');
        await test(page,keyboard,books);
        assert.deepEqual(errors,[]);
        assert.deepEqual(await page.evaluate(()=>overflow.slice(0,2)),[]);
      } catch(e) {
        console.error({width,colorScheme,books,keyboard,name,errors},(await page.innerText('main')).slice(0,260));
        throw e;
      }
    }
  }
  await page.close();
  console.log(width,colorScheme,books?'EPUB':'без книг','✓');
}
(async()=>{
  const browser=await chromium.launch();
  try {
    for(const width of process.env.WIDTH?[Number(process.env.WIDTH)]:[320,375,430])
      await Promise.all(['light','dark'].flatMap(theme=>[true,false].map(books=>run(browser,width,theme,books))));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
