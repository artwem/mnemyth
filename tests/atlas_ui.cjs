'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const url=pathToFileURL(path.resolve('prototypes/atlas/index.html')).href;
const files=['M','G','T','K'].map(prefix=>path.resolve('books',fs.readdirSync('books')
  .find(n=>n.startsWith(prefix)&&n.endsWith('.epub'))));

async function cards(page,keyboard,books) {
  const button=(act,val)=>page.locator('[data-act="'+act+'"]'+(val===undefined?'':'[data-value="'+val+'"]')).first();
  const hit=async b=>keyboard?b.press('Enter'):b.click();
  const press=(a,val)=>hit(button(a,val));
  const back=()=>press('back');
  const filter=id=>page.selectOption('#filter',id);
  async function check(key) {
    const target=button('ref',key);
    if(!await target.isVisible()) await hit(target.locator('xpath=ancestor::details/summary'));
    await hit(target);
    const p='§'+key.split('|').at(-1);
    await press('read');
    if(books) {
      await page.locator('main h1').filter({hasText:p}).waitFor();
      assert.ok((await page.locator('main p').first().innerText()).length>6);
      await back();
    } else await page.locator('[role=status]').filter({hasText:p}).waitFor();
    await back();
    assert.equal(await page.locator(':focus').getAttribute('data-value'),key);
  }
  await press('earth-frame',1);
  if(!keyboard) await press('earth-group','Парнас');
  const delphi=page.locator((keyboard?'.earth-list ':'.earth-choice ')+'[data-value="Дельфы"]');
  await hit(delphi);
  await back();
  await press('earth-zoom',2);
  await press('earth-zoom',3);
  const mark=page.locator((keyboard?'.earth-list ':'.earth-map ')+'[data-value="Дельфы"]');
  await hit(mark);
  if(books) {
    for(const key of ['Дельфы|m|ch1-10.xhtml|47','Дельфы|m|ch1-10.xhtml|51','Дельфы|m|ch1-13.xhtml|56']) {
      await press('scene',key);
      assert.equal(await button('scene',key).getAttribute('aria-pressed'),'true');
      assert.ok(await button('again',key).isVisible());
    }
    for(const n of ['Фокида','Омфал']) {
      await press('place',n);
      await check(n==='Фокида'?'Фокида|m|ch1-18.xhtml|37':'Дельфы|k|ch1-33.xhtml|43');
      await back();
    }
    for(const ref of ['m|ch1-10.xhtml|47','m|ch1-10.xhtml|51','m|ch1-13.xhtml|56','k|ch1-6.xhtml|27','k|ch1-6.xhtml|64'])
      await check('Дельфы|'+ref);
    await press('person','artemis');
    assert.match(await page.innerText('main h1'),/Артемида/);
    await back();
    await press('place','Офрис');
    for(const p of [63,149,163]) await check('Офрис|m|ch1-5.xhtml|'+p);
    await press('place','Олимп');
    await check('Олимп|m|ch1-9.xhtml|48');
    await back();
    await back();
    await press('place','Парнас');
    await filter('k');
    assert.equal(await button('place','Дельфы').count(),0);
    await check('Парнас|k|ch1-31.xhtml|43');
    await press('place','Итака');
    await press('routes');
    const second='Остров Эола|k|ch1-30.xhtml|42';
    await press('stop',second);
    await press('read');
    await page.locator('main h1').filter({hasText:'§42'}).waitFor();
    await back();
    await back();
    assert.equal(await button('stop',second).getAttribute('aria-pressed'),'true');
    for(const key of ['Остров Эола|40','Итака|41','Остров Эола|42','Ээя|50','Ээя|69','Остров сирен|74','Остров сирен|78','Тринакрия|95','Итака|101'])
      await check(key.replace('|','|k|ch1-30.xhtml|'));
    await back();
    await back();
    await back();
    await press('search');
    const query=page.locator('input[type=search]');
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
    await back();
    await back();
    await filter('');
    for(const [term,n,key] of [
      ['Пифо','Дельфы','h|ch1-26.xhtml|80'],['Пифос','Дельфы','t|ch2-110.xhtml|2'],
      ['Ида','Ида (Крит)','m|ch1-5.xhtml|158'],['Ида (Фригия)','Ида (Фригия)','t|ch1-3.xhtml|14']]) {
      await query.fill(term);
      await press('result',n);
      await check(n+'|'+key);
      await back();
      assert.equal(await query.inputValue(),term);
      assert.equal(await page.locator(':focus').getAttribute('data-value'),n);
    }
    await query.fill('Идааа');
    assert.match(await page.innerText('#results'),/Ничего/);
    await back();
  }
  await filter('h');
  await press('search');
  const query=page.locator('input[type=search]');
  await query.fill('Фасис');
  for(const [n,part] of [['Фасис (река)','21.xhtml|372'],['Фасис (порт)','22.xhtml|216']]) {
    await press('result',n);
    await press('locate','earth');
    assert.match(await page.innerText('.earth h2'),/Восток.*8°/);
    await press('earth-group','Устье Фасиса');
    assert.equal(await page.locator('.earth-choice button').count(),2);
    await back();
    await check(n+'|h|ch1-'+part);
    await back();
  }
  await filter('k');
  await query.fill('Фазиса');
  await press('result','Фасис (река)');
  await press('info');
  assert.match(await page.innerText('aside'),/Риони/);
  await check('Фасис (река)|k|ch1-17.xhtml|88');
  await check('Фасис (река)|k|ch2.xhtml|351');
  await press('info');
  await back();
  await back();
  await back();
  assert.ok(await mark.evaluate(el=>el===document.activeElement));
  assert.match(await page.innerText('.earth h2'),/0,32°/);
}

async function run(browser,width,colorScheme,books) {
  const page=await browser.newPage({viewport:{width,height:720},colorScheme,reducedMotion:'reduce',offline:true});
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{if(!req.url().startsWith('file:')) errors.push(req.url());});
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
