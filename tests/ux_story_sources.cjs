'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const menu=require('./menu.cjs');

async function check(browser,edition,protectedMode){
  const page=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:375,height:670},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  if(['exact','other'].includes(edition)){
    const buffer=fs.readFileSync('books/'+fs.readdirSync('books').find(f=>/^Kun.*epub$/.test(f)));
    if(edition==='other')buffer[10]^=1;
    await menu(page,'library');
    await page.setInputFiles('#importEPUB',{name:'test.epub',mimeType:'application/epub+zip',buffer});
    await page.locator('#readerStatus').filter({hasText:edition==='exact'?'Точные отсылки доступны':'Другое издание'}).waitFor();
  }
  if(protectedMode){
    await menu(page,'settings','protection');
    await page.click('#readingSettings [data-book=k]');
    await page.locator('.chapter-checklist').getByLabel('ТЕСЕЙ[149]',{exact:true}).check();
    await page.locator('#chapterProgress [aria-live]').filter({hasText:'Прочитано 1 из'}).waitFor();
    await page.click('#chapterProgress button:has-text("Готово")');
    await page.click('#closeOptions');
    await page.click('#moreMenu');
    await page.selectOption('#contextVisibility','read');
    await page.waitForSelector('#sections',{state:'hidden'});
    await page.click('.brand');
    await page.fill('#homeSearch','лабиринт');
    const hits=page.locator('#globalResults .search-hit');
    const hit=hits.and(page.locator('[data-key=labyrinth-thread]'));
    await hit.waitFor();
    assert.equal(await hits.first().getAttribute('data-key'),'labyrinth-thread');
    assert.match(await hits.nth(1).innerText(),/Тесей.*Два дара Ариадны/s);
    await hit.click();
    await page.locator('.episode[open] [data-version=labyrinth-thread-k]').waitFor();
    assert.equal(await page.locator('.episode[open] [data-version]').count(),1);
    await page.goBack();
    await hit.and(page.locator(':focus')).waitFor();
    assert.equal(await page.inputValue('#homeSearch'),'лабиринт');
  }else await menu.selectBook(page,'k');
  await page.click('.primary-nav [data-tab=facts]');
  const plot=page.locator('.plot[data-cycle=theseus]');
  const scene=plot.locator('[data-plot=labyrinth-thread-k]');
  const dialog=page.locator('.episode[open][data-episode=labyrinth-thread]');
  const details=dialog.locator('[data-version=labyrinth-thread-k] details').filter({hasText:'Детали и источники'});
  const source=details.getByLabel(/Кун .*абзац 37$/);
  const center=locator=>locator.evaluate(e=>e.scrollIntoView({block:'center'}));
  await plot.locator(':scope > summary').click();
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
  if(edition==='import'){
    const file=prefix=>'books/'+fs.readdirSync('books').find(f=>f.startsWith(prefix)&&f.endsWith('.epub'));
    const input=page.locator('#importEPUB');
    assert(await input.evaluate(e=>document.activeElement===e));
    const unknown=execFileSync('python',['tests/sample_epub.py','--unknown-title']);
    await input.setInputFiles({name:'Kun.epub',mimeType:'application/epub+zip',buffer:unknown});
    await page.locator('#readerStatus').filter({hasText:'Книга не распознана'}).waitFor();
    assert(!await page.isVisible('#reader'));
    await input.setInputFiles(file('Mif'));
    await page.locator('#readerStatus').filter({hasText:'Для этой ссылки нужен EPUB «Кун»'}).waitFor();
    assert.equal(await page.innerText('#bookCount'),protectedMode?'0 из 4':'0 из 1');
    const exact=file('Kun'),buffer=fs.readFileSync(exact);
    buffer[10]^=1;
    await input.setInputFiles({name:'other.epub',mimeType:'application/epub+zip',buffer});
    await page.locator('#readerStatus').filter({hasText:'Другое издание'}).waitFor();
    assert(!await page.isVisible('#reader'));
    page.once('dialog',d=>d.accept());
    await input.setInputFiles(exact);
    await page.locator('#readerContent .target[data-para="37"]').waitFor();
    assert.equal(await page.evaluate(()=>readerNavigation.snapshot().place.file),'OPS/ch1-15.xhtml');
    await page.waitForFunction(()=>document.querySelector('#readerContent .target').getBoundingClientRect().top<innerHeight);
    assert(await page.locator('#studyReturn').evaluate(e=>e.getBoundingClientRect().top>=0&&e.getBoundingClientRect().bottom<=innerHeight));
  }
  if(['missing','import'].includes(edition))await page.click('#studyReturn');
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
    const editions=process.argv.includes('--books')?['missing','other','exact','import']:['missing'];
    for(const mode of [false,true])for(const edition of editions)await check(browser,edition,mode);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
