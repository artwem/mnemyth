'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');

async function check(browser){
  const page=await browser.newPage({offline:true,viewport:{width:320,height:568},
    colorScheme:'dark',reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(()=>document.documentElement.style.fontSize='20px');
  const dialog=page.locator('.episode[open]');
  const verify=async(id,description,books)=>{
    const card=dialog.locator('article');
    assert.match(await card.innerText(),description);
    const sources=card.locator('[aria-label*="абзац"]');
    assert.equal(await sources.count(),books.length);
    for(const [i,book] of books.entries())assert((await sources.nth(i).getAttribute('aria-label')).includes(book));
    assert(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await card.locator('[data-zoom='+id+']').click();
    await page.waitForSelector('.enlarged [data-art='+id+']');
    await page.keyboard.press('Escape');
    await dialog.getByLabel('Закрыть эпизод').click();
    await dialog.waitFor({state:'hidden'});
  };
  const search=async(available)=>{
    await page.fill('#homeSearch','Доспехи Ахилла');
    const hit=page.locator('#globalResults [data-key=achilles-armor]');
    if(available){
      await hit.click();
      await verify('achillesArmor',/Кому достались · Одиссею/,available);
      await page.waitForSelector('#globalResults [data-key=achilles-armor]:focus');
    }else assert.equal(await hit.count(),0);
    await page.click('#clearGlobal');
  };
  const story=async version=>{
    await page.click('.primary-nav [data-tab=facts]');
    await page.locator('#v-facts').getByRole('button',{name:'Сюжеты',exact:true}).click();
    const link=page.locator('[data-plot='+version+']');
    const plot=link.locator('xpath=ancestor::details');
    if(!await plot.evaluate(d=>d.open))await plot.locator(':scope > summary').click();
    await link.click();
  };
  await search(['Кун','Троя']);
  await story('achilles-armor-t');
  await verify('achillesArmor',/Кому достались · Одиссею/,['Троя']);
  await page.click('.primary-nav [data-tab=home]');
  for(const [book,versions] of [['t',['Троя']],['m',null],['h',null],['k',['Кун']]]){
    await menu.selectBook(page,book);
    await search(versions);
  }
  for(const policy of ['names','read']){
    await page.click('#moreMenu');
    await page.selectOption('#contextVisibility',policy);
    await page.waitForSelector('#sections',{state:'hidden'});
    await search(null);
  }
  await menu(page,'settings','protection');
  await page.click('#readingSettings [data-book=k]');
  await page.locator('.chapter-checklist input').nth(122).check();
  await page.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 1 из")');
  await page.click('#chapterProgress button:has-text("Готово")');
  await page.click('#closeOptions');
  await search(null);
  await story('escape-polyphemus-k');
  await verify('polyphemusCave',/Выход · Полифем сдвигает скалу/,['Кун']);
  assert.equal(await page.locator('[data-plot^=achilles-armor]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Objects OK');
}

(async()=>{
  const browser=await chromium.launch();
  try{await check(browser)}finally{await browser.close()}
})();
