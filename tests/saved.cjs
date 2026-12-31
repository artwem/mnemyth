'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const openMenu=require('./menu.cjs');
const {profile,failOnce}=require('./profile.cjs');

async function check(browser,width,colorScheme){
  const page=await browser.newPage({viewport:{width,height:660},colorScheme,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const click=s=>page.click(s);
  const star=()=>click('header [data-tab=favorites]');
  const view=name=>click('[data-saved='+name+']');
  const fit=async()=>assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll(
    'body,main,#favList,.saved-person,dialog[open],#options section,#settingsIndex,#typeOptions')]
    .filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.id||x.className||x.tagName)),[]);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  const name='ДлиннаяКоллекция'.repeat(4);
  const titles=await page.evaluate(async name=>{
    const store=await userStorage.open();
    const facts=['k','m'].map(b=>catalog.facts.find(f=>f.book===b));
    const keys=facts.map(f=>f.key);
    await store.update(data=>{
      data.favorites=['zeus','athena'];
      data.collections=[{name,facts:keys}];
      data.learning={stars:keys,seen:keys,reviews:{},done:[],safe:false,
        factViews:{[keys[0]]:{at:50,count:2},[keys[1]]:{at:1,count:1}}};
      data.bookmarks=[{b:'k',file:'OPS/test.xhtml',anchor:'',label:'Скрытая глава',p:5}];
    });
    store.close();
    localStorage.setItem('mnem-recent',JSON.stringify(['athena','zeus']));
    return facts.map(f=>f.title);
  },name);
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(()=>document.documentElement.style.fontSize='20px');
  await star();
  assert.equal(await page.locator('.saved-person').count(),2);
  await fit();
  await view('history');
  assert.equal(await page.getAttribute('.saved-person button','data-saved-person'),'athena');
  assert((await page.innerText('[data-history-type=fact]')).includes(titles[0]));
  await click('[data-saved-person=zeus]');
  await click('#goBack');
  await page.waitForSelector('[data-saved=history][aria-pressed=true]');
  await click('[data-history-type=fact]');
  await page.waitForSelector('[data-fact]');
  await click('#v-facts button:has-text("Вернуться")');
  await view('collections');
  assert((await page.innerText('#favList')).includes(name+' · 2'));
  await fit();
  await openMenu.selectBook(page,'k');
  assert((await page.innerText('#favList')).includes(name+' · 1'));
  await click('#favList>button');
  await page.waitForSelector('[data-fact]');
  assert.equal(await page.locator('[data-fact]').count(),1);
  await click('#v-facts button:has-text("Вернуться")');
  await page.waitForSelector('[data-saved=collections][aria-pressed=true]');
  await view('marks');
  await click('#favList .mnem-row button:first-child');
  await page.waitForSelector('#readerStatus:has-text("Добавь EPUB")');
  await page.goBack();
  await page.waitForSelector('[data-saved=marks][aria-pressed=true]');
  await openMenu.selectBook(page,'m');
  assert.equal(await page.locator('#favList .mnem-row').count(),0);
  await openMenu.selectBook(page,'');
  await click('#findAtlas');
  await page.fill('#homeSearch','Зевс');
  await page.click('#searchFilters summary');
  await page.selectOption('#visibility','names');
  await click('#closeAtlasSearch');
  await view('stars');
  assert.equal(await page.locator('#favList small,#favList>button').count(),0);
  assert.equal(await page.locator('#favList [aria-label^="Древо"]').count(),0);
  assert(!(await page.innerText('#favList')).includes('Древо'));
  await view('marks');
  assert(!(await page.innerText('#favList')).includes('Скрытая глава'));
  assert(await page.isDisabled('#favList .mnem-row button:first-child'));
  await view('collections');
  assert(!(await page.innerText('#favList')).includes(name));
  await view('history');
  assert.equal(await page.locator('[data-history-type=fact]').count(),0);
  await openMenu(page,'settings','appearance');
  await fit();
  assert.equal(await page.inputValue('#palette'),'system');
  for(const value of ['light','dark','olympus']){
    await page.selectOption('#palette',value);
    await page.waitForSelector('html[data-palette='+value+']');
  }
  for(const [key,value] of Object.entries({density:'roomy',contrast:'high',motion:'off',ornament:'off'}))
    await page.selectOption('[data-style='+key+']',value);
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('header'),'::after').display),'none');
  await openMenu.category(page,'reading');
  await click('#fontMore');
  await page.selectOption('#typeface','sans');
  await page.selectOption('#leading','2');
  await page.selectOption('#measure','46');
  assert.equal(await page.locator('#typeSample').evaluate(x=>getComputedStyle(x).fontSize),'20px');
  await fit();
  await openMenu.category(page,'protection');
  await openMenu.protection(page,'read');
  await click('#closeOptions');
  assert.equal(await page.locator('.saved-person').count(),0);
  await page.waitForFunction(()=>!history.state.layer);
  await page.reload();
  await page.waitForSelector('html[data-palette=olympus][data-density=roomy][data-motion=off][data-contrast=high][data-ornament=off]');
  await openMenu(page,'settings','reading');
  assert.equal(await page.inputValue('#measure'),'46');
  assert.equal(await page.innerText('#fontSize'),'20 px');
  await openMenu.category(page,'appearance');
  await page.selectOption('#palette','system');
  await page.waitForSelector('html[data-palette='+colorScheme+']');
  await openMenu.category(page,'protection');
  await openMenu.protection(page,'all');
  await click('#closeOptions');
  await star();
  await failOnce(page,'put');
  const remove='#favList [aria-label="Убрать из избранного · Зевс"]';
  await click(remove);
  await page.waitForSelector('#writeError');
  assert((await profile(page)).favorites.includes('zeus'));
  await click(remove);
  await page.locator(remove).waitFor({state:'detached'});
  const data=await profile(page);
  assert.deepEqual(data.favorites,['athena']);
  assert.equal(data.collections[0].facts.length,2);
  assert.equal(data.bookmarks.length,1);
  assert.equal(data.theme,null);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Saved OK',width,colorScheme);
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])await check(browser,width,theme);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
