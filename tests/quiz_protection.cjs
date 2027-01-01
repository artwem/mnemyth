'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');

async function check(browser,intro){
  const page=await browser.newPage({offline:true,viewport:{width:375,height:670}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  const tab=name=>page.click('.primary-nav [data-tab='+name+']');
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(async intro=>{
    const store=await userStorage.open();
    try{
      await store.update(data=>{
        data.bookScope='m';
        data.learning={done:[],stars:[],seen:[],reviews:{},safe:!intro,intro};
      });
    }finally{store.close()}
  },intro);
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  assert.equal(await page.locator('#book,#contextVisibility,#visibility,#directoryPolicy').count(),0);
  assert(await page.isVisible('#featured [data-art]'));
  await page.fill('#homeSearch','Ахилл');
  const hero=page.locator('#globalResults [data-key=achilles]').first();
  assert(await hero.locator('[data-art=achilles]').isVisible());
  const hits=await page.locator('#globalResults').innerText();
  assert.match(hits,/Троя/);
  assert.match(hits,/Кун/);
  await hero.click();
  await page.click('#profile [data-zoom=achilles]');
  assert(await page.isVisible('.enlarged [data-art=achilles]'));
  await page.keyboard.press('Escape');
  assert(await page.isVisible('#profile [data-act=family]'));
  await tab('cards');
  assert(await page.evaluate(()=>directory.candidates().length===DATA.people.length));
  assert.equal(await page.locator('#out .initial').count(),0);
  await tab('facts');
  assert(await page.locator('#v-facts [data-art]').count()>0);
  await tab('great');
  await page.waitForSelector('.olive-node [data-art]');
  await page.click('#treeAtlas');
  await page.waitForSelector('#v-atlas #filter',{state:'attached'});
  assert.equal(await page.inputValue('#v-atlas #filter'),'');
  assert.equal(await page.locator('#v-atlas [data-act=start]').count(),0);
  await tab('study');
  assert(await page.isDisabled('#studyStart'));
  await menu(page,'settings','protection');
  assert.equal(await page.inputValue('#protectionMode'),'read');
  await menu.protection(page,'all');
  await page.click('#closeOptions');
  assert(await page.isEnabled('#studyStart'));
  const data=await profile(page);
  assert.equal(data.bookScope,'m');
  assert.deepEqual(data.learning.done,[]);
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const intro of [false,true])await check(browser,intro);
    console.log('All books, portraits and quiz protection OK');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
