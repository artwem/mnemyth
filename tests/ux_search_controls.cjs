'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');

async function controls(browser,colorScheme){
  const page=await browser.newPage({offline:true,colorScheme,reducedMotion:'reduce',viewport:{width:320,height:568}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(()=>document.documentElement.style.fontSize='20px');
  const input=page.locator('#homeSearch');
  const tips=page.locator('#searchTips');
  const filter=page.locator('#searchFilters summary');
  const clear=()=>page.click('#clearGlobal');
  const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
    [...document.querySelectorAll('#atlasFields,#searchTips,#globalResults button')].every(e=>e.scrollWidth<=e.clientWidth+1)));
  await input.focus();
  await tips.getByText('лабиринт',{exact:true}).click();
  assert.equal(await input.inputValue(),'лабиринт');
  assert(await tips.isHidden());
  for(const type of ['episode','place','person'])
    assert(await page.locator('#globalResults [data-type='+type+'] :is([data-art],img)').count(),type);
  await fits();
  assert(await page.isHidden('#resultKind'));
  await filter.click();
  await page.selectOption('#resultKind','person');
  await filter.click();
  assert.match(await filter.innerText(),/Персонажи/);
  assert(!await page.locator('#globalResults [data-type]:not([data-type=person])').count());
  await input.fill('мать Аякса Великого');
  await input.press('Enter');
  await fits();
  await clear();
  const recent=tips.getByText('мать Аякса Великого',{exact:true});
  await recent.waitFor();
  await page.click('.primary-nav [data-tab=cards]');
  await page.click('#findAtlas');
  await recent.click();
  assert.equal(await page.locator('#globalResults [data-answer]').count(),2);
  await clear();
  await tips.getByText('Очистить запросы').click();
  assert.equal(await recent.count(),0);
  await page.click('#closeAtlasSearch');
  await page.waitForFunction(()=>!history.state.overlay);
  await page.click('.primary-nav [data-tab=home]');
  await input.fill('жена Пелея');
  await page.click('#globalResults [data-answer][data-key=thetis]');
  await page.click('#goBack');
  await page.waitForSelector('#globalResults [data-answer][data-key=thetis]:focus');
  await clear();
  assert.match(await tips.innerText(),/жена Пелея/);
  await menu.selectBook(page,'m');
  await input.focus();
  assert.doesNotMatch(await tips.innerText(),/жена Пелея/);
  await menu.selectBook(page,'');
  for(const mode of ['names','read']){
    await page.click('#moreMenu');
    await page.selectOption('#contextVisibility',mode);
    await page.waitForSelector('#sections',{state:'hidden'});
    await input.focus();
    assert.doesNotMatch(await tips.innerText(),/жена Пелея|отец Ахилла|лабиринт/);
    await input.fill('отец Ахилла');
    assert(!await page.locator('#globalResults [data-answer]').count());
    assert.match(await filter.innerText(),mode==='names'?/знакомство/:/прочитанному/);
    await fits();
    await clear();
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(colorScheme,'OK');
}

(async()=>{
  const browser=await chromium.launch();
  try{for(const theme of ['light','dark'])await controls(browser,theme)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
