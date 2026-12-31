'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');

async function check(browser,width,colorScheme,size){
  const page=await browser.newPage({offline:true,colorScheme,viewport:{width,height:670},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.addStyleTag({content:'html{font-size:'+size+'px!important}'});
  await menu.selectBook(page,'h');
  const feed=page.locator('#v-facts');
  const tab=id=>page.click('.primary-nav [data-tab='+id+']');
  const press=name=>feed.getByRole('button',{name,exact:true}).press('Enter');
  const theme=feed.getByLabel('Цикл',{exact:true}),plot=feed.getByLabel('Сюжет',{exact:true});
  const search=feed.locator('input[type=search]');
  const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const selected=async()=>{
    assert.equal(await theme.inputValue(),'Эпоха героев');
    assert.equal(await plot.inputValue(),'theseus');
    assert.equal(await search.inputValue(),'лабиринт');
    assert.equal(await page.evaluate(()=>bookScope),'h');
    await fits();
  };
  await tab('facts');
  await fits();
  await theme.selectOption('Эпоха героев');
  assert.equal(await feed.locator('[data-cycle=odyssey]').count(),0);
  await plot.selectOption('theseus');
  await search.fill('лабиринт');
  const ids=await feed.locator('[data-plot]').evaluateAll(nodes=>nodes.map(n=>n.dataset.plot));
  assert(ids.length>=2&&ids.every(id=>id.endsWith('-h')));
  await press('Галерея');
  await selected();
  assert.deepEqual(await feed.locator('[data-picture]').evaluateAll(ns=>ns.map(n=>n.dataset.picture)),
    ids.map(id=>'episode-'+id.slice(0,-2)));
  await press('Список');
  await selected();
  await press('Галерея');
  await search.fill('Тесей');
  const tiles=feed.locator('[data-picture]');
  const tile=tiles.last();
  await tile.evaluate(n=>n.scrollIntoView({block:'center'}));
  const y=await page.evaluate(()=>scrollY);
  assert(y>0);
  await tile.press('Enter');
  const frame=feed.locator('.picture-frame');
  await frame.press('ArrowLeft');
  await frame.dblclick();
  await feed.getByText('200%').waitFor();
  await fits();
  const art=()=>frame.locator('[data-art]').getAttribute('data-art');
  const id=await art();
  await press('Открыть эпизод');
  const dialog=page.locator('.episode[open]');
  assert.equal('episode-'+await dialog.getAttribute('data-episode'),id);
  await page.goBack();
  await feed.locator('button:focus').filter({hasText:'Открыть эпизод'}).waitFor();
  await tab('home');
  await tab('facts');
  assert.equal(await art(),id);
  await feed.getByText('200%').waitFor();
  await press('К галерее');
  await feed.locator('[data-picture]:focus').waitFor();
  assert(await tile.evaluate(n=>n===document.activeElement&&n.getBoundingClientRect().bottom<=
    document.querySelector('.primary-nav').getBoundingClientRect().top));
  assert.equal(await search.inputValue(),'Тесей');
  assert.equal(await plot.inputValue(),'theseus');
  assert.equal(await page.evaluate(()=>scrollY),y);
  await fits();
  assert.deepEqual(errors,[]);
  console.log(width,colorScheme,size,id,y);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const scheme of ['light','dark'])
      for(const size of [16,20])await check(browser,width,scheme,size);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
