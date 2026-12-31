'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {profile}=require('./profile.cjs');
const menu=require('./menu.cjs');

async function check(browser,width,colorScheme,size){
  const page=await browser.newPage({offline:true,colorScheme,reducedMotion:'reduce',viewport:{width,height:670}});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(async()=>{
    const store=await userStorage.open();
    await store.update(data=>{
      for(const item of [{type:'person',key:'achilles'},{type:'place',key:'Итака'},{type:'person',key:'athena'}]){
        materials.toggle(data,item,true);
        materials.toggle(data,item,true,'Герои и места');
      }
      materials.toggle(data,{type:'place',key:'Итака'},true,'Остров');
      data.bookmarks=[{b:'k',file:'OPS/test.xhtml',anchor:'',label:'Скрытая глава',p:5}];
    });
    store.close();
  });
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(size=>document.documentElement.style.fontSize=size+'px',size);
  const initial=await profile(page);
  const search=page.locator('#savedSearch');
  const enter=selector=>page.locator(selector).press('Enter');
  const undo=()=>enter('.saved-notice button:first-of-type');
  const fit=()=>page.evaluate(()=>['body','#favList','#editCollections','.saved-notice'].every(s=>{
    const node=document.querySelector(s);
    return !node||node.scrollWidth<=node.clientWidth+1;
  }));
  await enter('header [data-tab=favorites]');
  assert.equal(await page.locator('#v-favorites .backup').count(),0);
  await search.fill('АхИл');
  const achilles='[data-saved-person=achilles]';
  assert.equal(await page.locator('.saved-person').count(),1);
  await enter(achilles);
  await enter('#goBack');
  await page.waitForSelector(achilles+':focus');
  assert.equal(await search.inputValue(),'АхИл');
  await search.fill('итака');
  assert(await fit());
  await enter('[aria-label="Убрать из избранного · Итака"]');
  await page.waitForSelector('.saved-notice');
  assert.equal(await page.locator('.saved-item').count(),0);
  assert.deepEqual((await profile(page)).collections,initial.collections);
  assert(await fit());
  await undo();
  await page.waitForSelector('.saved-item');
  await page.waitForSelector('[data-remove-saved]:focus');
  assert.deepEqual((await profile(page)).saved,initial.saved);
  await enter('[aria-label="В коллекцию · Итака"]');
  const editor=page.locator('#editCollections');
  assert(await fit());
  for(const name of ['Герои и места','Остров']){
    await editor.getByRole('button',{name:new RegExp(name)}).click();
    await editor.getByText('Отменить').click();
    await editor.locator('[aria-pressed=true]').filter({hasText:name}).waitFor();
    assert.deepEqual((await profile(page)).collections,initial.collections);
  }
  await editor.getByText('Готово').click();
  await editor.waitFor({state:'detached'});
  await page.waitForFunction(()=>!history.state.layer);
  await enter('[data-saved=collections]');
  await page.waitForSelector('[data-saved=collections][aria-pressed=true]');
  await search.fill('итака');
  assert.equal(await page.locator('#favList .saved-item').count(),2);
  assert(!(await page.innerText('#favList')).includes('Ахилл'));
  await search.fill('герои');
  assert.equal(await page.locator('#favList .saved-item').count(),3);
  assert(await fit());
  await enter('[data-saved=history]');
  await search.fill('ахи');
  assert.equal(await page.locator('[data-history-type=person]').count(),1);
  await enter('[data-saved=marks]');
  await search.fill('глава');
  await enter('#favList .mnem-row button:last-child');
  await page.waitForSelector('.saved-notice');
  assert.deepEqual((await profile(page)).bookmarks,[]);
  await undo();
  await page.waitForSelector('#favList .mnem-row');
  assert.deepEqual((await profile(page)).bookmarks,initial.bookmarks);
  await menu(page,'settings','protection');
  await menu.protection(page,'read');
  await page.click('#closeOptions');
  await search.fill('глава');
  assert.equal(await page.locator('#favList .mnem-row').count(),0);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Saved search, return and undo OK',width,colorScheme,size);
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])for(const size of [16,20])
      await check(browser,width,theme,size);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
