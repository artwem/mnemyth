'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const openMenu=require('./menu.cjs');

async function check(browser,width){
  const page=await browser.newPage({viewport:{width,height:750},hasTouch:true,isMobile:true,colorScheme:'light'});
  page.setDefaultTimeout(4000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const click=selector=>page.click(selector);
  const cards=()=>click('.primary-nav [data-tab=cards]');
  const fit=async()=>assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll(
    'body,header,.primary-nav,.bottom-tab,dialog[open],#v-cards>.learn-row,.profile-links,.identity,.filter-actions,#leg button'
  )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.className)),[]);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  const palette=value=>page.waitForFunction(v=>document.documentElement.dataset.palette===v,value);
  for(const theme of ['system','light','dark','olympus']){
    await openMenu(page,'settings','appearance');
    await page.selectOption('#palette',theme);
    await palette(theme==='system'?'light':theme);
    await click('#closeOptions');
    await cards();
    await fit();
    await click('#openFilters');
    await page.check('#multipleKinds');
    await fit();
    await page.keyboard.press('Escape');
    assert.equal(await page.isChecked('#multipleKinds'),false);
    await click('#openFilters');
    await click('#filterKinds [data-kind=o]');
    await click('#applyFilters');
    const ids=await page.locator('#out .tile').evaluateAll(nodes=>nodes.map(b=>b.dataset.person));
    assert.equal(ids.length,16);
    await page.locator('#out .tile').first().click();
    await fit();
    assert(await page.isDisabled('.profile-pager button:first-child'));
    await click('.profile-pager button:last-child');
    assert.equal(await page.getAttribute('.identity [data-zoom]','data-zoom'),ids[1]);
    await click('#goBack');
    await page.waitForSelector('#v-cards');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.person),ids[0]);
    console.log(width,theme,'OK');
  }
  await openMenu(page,'quickTheme');
  await palette('dark');
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  await openMenu(page,'quickTheme');
  await palette('olympus');
  await cards();
  assert.equal(await page.locator('#out .tile').count(),require('../data/people.json').length);
  await page.evaluate(()=>window.scrollTo(0,1100));
  const y=await page.evaluate(()=>scrollY);
  assert((await page.locator('#q').boundingBox()).y>=0);
  await click('.primary-nav [data-tab=home]');
  await cards();
  assert.equal(await page.evaluate(()=>scrollY),y);
  await click('#openFilters');
  await click('#filterKinds [data-kind=r]');
  await click('#applyFilters');
  assert.equal(await page.innerText('#openFilters'),'1');
  const ids=await page.locator('#out .tile').evaluateAll(nodes=>nodes.map(b=>b.dataset.person));
  await page.locator('#out .tile').nth(10).click();
  const client=await page.context().newCDPSession(page);
  const rect=await page.locator('#profile .identity').boundingBox();
  const touch=(type,x)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:rect.y+50}]:[]});
  await touch('touchStart',145);
  for(const x of [120,95,70,45])await touch('touchMove',x);
  await touch('touchEnd');
  await page.waitForSelector('.identity [data-zoom="'+ids[11]+'"]');
  assert.equal(await page.locator('dialog[open]').count(),0);
  await click('#goBack');
  await page.waitForSelector('#v-cards');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.person),ids[10]);
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const width of [320,375,430])await check(browser,width)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
