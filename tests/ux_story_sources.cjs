'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const menu=require('./menu.cjs');

async function check(browser,edition){
  const page=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:375,height:670},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  if(edition!=='missing'){
    const buffer=fs.readFileSync('books/'+fs.readdirSync('books').find(f=>/^Kun.*epub$/.test(f)));
    if(edition==='other')buffer[10]^=1;
    await menu(page,'library');
    await page.setInputFiles('#importEPUB',{name:'test.epub',mimeType:'application/epub+zip',buffer});
    await page.locator('#readerStatus').filter({hasText:edition==='exact'?'Точные отсылки доступны':'Другое издание'}).waitFor();
  }
  await menu.selectBook(page,'k');
  await page.click('.primary-nav [data-tab=facts]');
  const plot=page.locator('.plot[data-cycle=theseus]');
  const scene=plot.locator('[data-plot=labyrinth-thread-k]');
  const dialog=page.locator('.episode[open][data-episode=labyrinth-thread]');
  const details=dialog.locator('[data-version=labyrinth-thread-k] details').filter({hasText:'Детали и источники'});
  const source=details.getByLabel(/Кун .*абзац 37$/);
  const center=locator=>locator.evaluate(e=>e.scrollIntoView({block:'center'}));
  await plot.locator('summary').click();
  await center(scene);
  const top=await page.evaluate(()=>scrollY);
  console.log(edition,'Событие',Math.round((await scene.boundingBox()).y));
  await scene.click();
  await details.locator('summary').click();
  await center(source);
  const offset=await dialog.evaluate(e=>e.scrollTop);
  console.log(edition,'Источник',Math.round((await source.boundingBox()).y));
  await source.click();
  if(edition==='exact'){
    await page.locator('#readerContent .target[data-para="37"]').waitFor();
    assert.equal(await page.evaluate(()=>readerNavigation.snapshot().place.file),'OPS/ch1-15.xhtml');
  }else{
    await page.locator('#readerStatus').filter({hasText:edition==='other'?/издание не совпадает/:/Импортируй/}).waitFor();
    assert.equal(await page.locator('#readerContent .target').count(),0);
  }
  if(edition==='missing')await page.click('#studyReturn');
  else await page.goBack();
  await source.and(page.locator(':focus')).waitFor();
  assert.equal(await dialog.evaluate(e=>e.scrollTop),offset);
  assert.equal(await dialog.locator('[data-version]').count(),1);
  await page.goBack();
  await scene.and(page.locator(':focus')).waitFor();
  assert.equal(await page.evaluate(()=>scrollY),top);
  assert.deepEqual(errors,[]);
  console.log(edition,'Кун §37',offset,top);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const edition of process.argv.includes('--books')?['missing','other','exact']:['missing'])await check(browser,edition);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
