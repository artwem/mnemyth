'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');
const {profile,failOnce}=require('./profile.cjs');

async function check(browser,width,colorScheme,font){
  const page=await browser.newPage({offline:true,colorScheme,reducedMotion:'reduce',viewport:{width,height:670}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  page.setDefaultTimeout(5000);
  const ready=async()=>{
    await page.waitForFunction(()=>window.mnemTab);
    await page.evaluate(px=>document.documentElement.style.fontSize=px+'px',font);
  };
  await page.goto(pathToFileURL('index.html').href);
  await ready();
  await menu(page,'library');
  const trigger=key=>page.locator('#bookList [data-progress='+key+']');
  const dialog=page.locator('#chapterProgress');
  const click=name=>dialog.getByRole('button',{name,exact:true}).click();
  const total=n=>dialog.locator('[aria-live]').filter({hasText:'Прочитано '+n+' из'}).waitFor();
  const fit=async()=>assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('html,#bookList,dialog[open],.chapter-checklist')]
    .filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.id||x.tagName)),[]);
  const before=await profile(page);
  for(const key of ['k','m','h','t']){
    const control=trigger(key);
    assert.match(await control.innerText(),/Пока не отмечено/);
    await control.focus();
    const y=await page.evaluate(()=>scrollY);
    await page.keyboard.press('Enter');
    await total(0);
    const count=await dialog.locator('input').count();
    assert(count>80);
    await click('Прочитал всю книгу');
    await total(count);
    await fit();
    await page.keyboard.press('Escape');
    await page.waitForSelector('#bookList [data-progress='+key+']:focus');
    assert.equal(await page.evaluate(()=>scrollY),y);
    assert.match(await control.innerText(),/Прочитана вся книга/);
    await fit();
  }
  const all=await profile(page);
  assert.deepEqual(all.positions,before.positions);
  assert.deepEqual(all.bookmarks,before.bookmarks);
  await page.reload();
  await ready();
  await menu.selectBook(page,'m');
  await menu(page,'library');
  assert.equal(await page.locator('#bookList [data-progress]').count(),1);
  await trigger('m').click();
  await total(184);
  await failOnce(page,'put');
  await click('Снять все отметки');
  await dialog.locator('#writeError').waitFor();
  assert.deepEqual((await profile(page)).learning.done,all.learning.done);
  await click('Снять все отметки');
  await total(0);
  await dialog.locator('select').selectOption('4');
  await click('До выбранной включительно');
  await total(5);
  await dialog.locator('input').nth(8).check();
  await total(6);
  const others=data=>data.learning.done.filter(key=>!key.startsWith('m:'));
  assert.deepEqual(others(await profile(page)),others(all));
  await click('Отменить изменения');
  await total(184);
  await click('Снять все отметки');
  await total(0);
  await click('Готово');
  for(const mode of ['read','names']){
    await page.click('#moreMenu');
    await page.selectOption('#contextVisibility',mode);
    await trigger('m').click();
    const title=dialog.locator('.chapter-checklist span').nth(2);
    assert.equal(await title.innerText(),'Глава 3');
    assert.equal(await dialog.locator('option').nth(2).innerText(),'Глава 3');
    await dialog.locator('input').nth(2).check();
    await total(1);
    assert.equal(await title.innerText()==='Глава 3',mode==='names');
    await click('Готово');
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Chapters OK',width,colorScheme,font);
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])for(const font of [16,20])
      await check(browser,width,theme,font);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
