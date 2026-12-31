'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const openMenu=require('./menu.cjs');

async function check(browser,width,colorScheme,size){
  const page=await browser.newPage({viewport:{width,height:568},colorScheme,offline:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  if(size===20)await page.addStyleTag({content:'html{font-size:125%!important}'});
  await openMenu.selectBook(page,'k');
  await openMenu(page,'settings','appearance');
  const motion=()=>page.evaluate(()=>{
    const toggle=document.querySelector('#auditToggle span');
    return getComputedStyle(toggle,'::before').transitionDuration;
  });
  assert.equal(await motion(),'0s');
  await page.emulateMedia({reducedMotion:'no-preference'});
  assert.notEqual(await motion(),'0s');
  await page.selectOption('[data-style=motion]','off');
  assert.equal(await motion(),'0s');
  await page.keyboard.press('Escape');

  const fits=async()=>assert.deepEqual(await page.evaluate(()=>
    [...document.querySelectorAll('html,dialog[open],.primary-nav,.bottom-tab,#bookContext,.picture-viewer')]
      .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1)
      .map(e=>e.className||e.id||e.tagName)),[]);
  for(const name of ['home','facts','great','study','favorites','cards']){
    const tab=page.locator((name==='favorites'?'header':'.primary-nav')+' [data-tab='+name+']');
    await tab.press('Enter');
    await page.waitForSelector('#v-'+name);
    await fits();
  }
  // При возврате вверх поле поиска не должно перекрывать кнопки выбора вида.
  await page.locator('#directoryViews [data-view=list]').evaluate(e=>e.scrollIntoView({block:'start'}));
  await page.focus('#directoryViews [data-view=list]');
  await page.keyboard.press('Shift+Tab');
  assert(await page.locator('#directoryViews [data-view=gallery]').evaluate(e=>{
    const r=e.getBoundingClientRect();
    return e.matches(':focus-visible')&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }));
  await page.keyboard.press('Enter');
  await page.locator('#out [data-person=hades]').press('Enter');
  await page.locator('#profile [data-zoom=hades]').press('Enter');
  await page.waitForSelector('.enlarged [data-art=hades]');
  await fits();
  await page.keyboard.press('Escape');
  await page.waitForSelector('#profile [data-zoom=hades]:focus');
  await page.locator('.primary-nav [data-tab=facts]').press('Enter');
  await page.locator('#v-facts').getByRole('button',{name:'Галерея',exact:true}).click();
  await page.locator('#v-facts [data-picture]').first().click();
  const dialog=page.locator('.picture-viewer');
  const frame=dialog.locator('.picture-frame');
  const button=name=>dialog.getByRole('button',{name,exact:true});
  const art=()=>frame.evaluate(e=>e.firstElementChild.dataset.art);
  const first=await art();
  await button('Следующая иллюстрация').press('Enter');
  assert.notEqual(await art(),first);
  await button('Предыдущая иллюстрация').press('Enter');
  assert.equal(await art(),first);
  await button('Увеличить').press('Enter');
  await fits();
  const right=button('Сместить область просмотра вправо');
  await right.press('Enter');
  assert(await right.isDisabled());
  await frame.press('Shift+ArrowUp');
  assert(await button('Сместить область просмотра вверх').isDisabled());
  assert.equal(await frame.evaluate(e=>e.firstElementChild.style.transform),'translate(-25%, 25%) scale(1.5)');
  await button('Сбросить масштаб').press('Enter');
  assert(await right.isHidden());
  await button('К галерее').press('Enter');
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Compact OK',width,colorScheme,size);
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const scheme of ['light','dark'])
      for(const size of [16,20])await check(browser,width,scheme,size);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
