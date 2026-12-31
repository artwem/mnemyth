'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const openMenu=require('./menu.cjs');

async function check(browser,mode,partial){
  const page=await browser.newPage({viewport:{width:320,height:670},offline:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(4000);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(()=>document.documentElement.style.fontSize='20px');
  const atlas=page.locator('#v-atlas');
  const start=atlas.locator('[data-act=start]');
  const filter=atlas.locator('#filter');
  const tab=name=>page.click('.primary-nav [data-tab='+name+']');
  const policy=async value=>{
    await page.click('#moreMenu');
    await page.selectOption('#contextVisibility',value);
    await page.waitForSelector('#sections',{state:'hidden'});
  };
  async function protectedEntry(book){
    if(!await start.isVisible())await atlas.locator('.notice summary').click();
    await start.waitFor();
    assert.match(await start.innerText(),/Временно/);
    assert.equal(await filter.inputValue(),book);
    assert.equal(await atlas.locator('[data-act=read],[data-act=character],[data-act=episode]').count(),0);
    if(!partial||mode==='names')assert.equal(await atlas.locator('img,svg,article,[data-act=place]').count(),0);
    assert.equal(await page.locator('.episode[open]').count(),0);
    assert.equal(await page.inputValue('#visibility'),mode);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  if(partial){
    await openMenu(page,'settings','protection');
    await page.click('#readingSettings [data-book=k]');
    await page.locator('.chapter-checklist input').nth(122).check();
    await page.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 1 из")');
    await page.click('#chapterProgress button:has-text("Готово")');
    await page.click('#closeOptions');
  }
  await openMenu.selectBook(page,'k');
  await tab('great');
  await page.click('#treeAtlas');
  await atlas.locator('.earth-map').waitFor();
  await policy(mode);
  await protectedEntry('k');
  await start.press('Enter');
  await atlas.locator('[data-act=search]').press('Enter');
  await atlas.locator('input[type=search]').fill('Фасис');
  assert.deepEqual(await atlas.locator('[data-act=result]').allInnerTexts(),['Фасис (река)']);
  await atlas.locator('[data-act=result]').press('Enter');
  await page.goBack();
  await atlas.locator('[data-act=result]').waitFor();
  await tab('cards');
  await tab('great');
  await protectedEntry('k');
  await start.press('Enter');
  assert.equal(await atlas.locator('input[type=search]').inputValue(),'Фасис');
  await tab('cards');
  await page.goBack();
  await protectedEntry('k');
  await openMenu.selectBook(page,'h');
  await protectedEntry('h');
  await tab('home');
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  await policy('all');
  await tab('great');
  await page.click('#treeFamily');
  await page.waitForSelector('#v-great');
  await policy(mode);
  assert.equal(await page.isVisible('#v-great'),false);
  assert.equal(await page.isVisible('#branchArea'),false);
  await page.locator('#treeAtlas').press('Enter');
  await protectedEntry('h');
  await atlas.locator('[data-act=back]').press('Enter');
  await page.waitForSelector('#treeAtlas:focus');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(mode,partial?'partial':'empty','✓');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const mode of ['read','names'])for(const partial of [false,true])await check(browser,mode,partial);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
