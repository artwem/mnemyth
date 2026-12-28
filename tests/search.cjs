'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');

async function check(browser,width,colorScheme){
  const page=await browser.newPage({viewport:{width,height:670},colorScheme,reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  const query=q=>page.fill('#homeSearch',q);
  const results=page.locator('#globalResults');
  const first=results.locator('.search-hit').first();
  for(const [text,key] of [
    ['Зевс','zeus'],['Аида','hades'],['Афин','athena'],['Юпитер','zeus'],
    ['камень гора наказание','sisyphus'],['наказание камнем в гору','sisyphus'],
    ['валун склон наказание','sisyphus'],['печень орёл','prometheus'],['орла ПЕЧЕНИ','prometheus']
  ]){
    await query(text);
    assert.equal(await first.getAttribute('data-key'),key,text);
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  }
  assert.match(await first.innerText(),/До следующего утра/);
  assert(await first.locator('mark').count()>=2);
  await first.click();
  await page.click('#sheetClose');
  assert(await first.evaluate(e=>document.activeElement===e));
  await page.selectOption('#book','m');
  assert(!await results.locator('[data-key=k26d]').count());
  await page.selectOption('#book','k');
  await results.locator('[data-key=k26d]').click();
  await page.waitForSelector('#v-facts [data-fact=k26d]');
  await page.click('.primary-nav [data-tab=home]');
  await query('абракадабраззз');
  assert.equal(await results.locator('.search-hit').count(),0);
  assert.match(await page.innerText('#globalCount'),/Совпадений нет/);
  await page.click('#clearGlobal');
  assert(await page.isVisible('#practice'));
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,colorScheme,'OK');
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])await check(browser,width,theme);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
