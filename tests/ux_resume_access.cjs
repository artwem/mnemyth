'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');

async function chapter(page,read){
  await menu(page,'settings','protection');
  await page.click('#readingSettings [data-book=k]');
  // В режиме «По прочитанному» до отметки виден только номер главы.
  await page.locator('.chapter-checklist input').nth(46).setChecked(read);
  await page.locator('#chapterProgress [aria-live]').filter({hasText:'Прочитано '+Number(read)+' из'}).waitFor();
  assert.equal(await page.locator('.chapter-checklist').getByLabel('ТЕСЕЙ[149]',{exact:true}).count(),Number(read));
  await page.click('#chapterProgress button:has-text("Готово")');
  await page.click('#closeOptions');
}

async function visibility(page,value){
  await page.click('#moreMenu');
  await page.selectOption('#contextVisibility',value);
  await page.waitForSelector('#sections',{state:'hidden'});
}

async function check(browser,edition){
  const page=await browser.newPage({offline:true,colorScheme:'dark',reducedMotion:'reduce',viewport:{width:320,height:670}});
  const errors=[];
  page.setDefaultTimeout(6000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const study=page.locator('#v-study');
  const nav=page.locator('.primary-nav');
  const button=name=>study.getByRole('button',{name,exact:true});
  const resume=button(/^Продолжить/);
  const ready=async()=>{
    await page.waitForFunction(()=>window.mnemTab);
    await page.addStyleTag({content:'html{font-size:20px!important}'});
  };
  await page.goto(pathToFileURL('index.html').href);
  await ready();
  if(edition!=='missing'){
    const buffer=fs.readFileSync('books/'+fs.readdirSync('books').find(f=>/^Kun.*epub$/.test(f)));
    if(edition==='other')buffer[10]^=1;
    await menu(page,'library');
    await page.setInputFiles('#importEPUB',{name:'test.epub',mimeType:'application/epub+zip',buffer});
    await page.locator('#readerStatus').filter({hasText:edition==='exact'?'Точные отсылки доступны':'Другое издание'}).waitFor();
  }
  await chapter(page,true);
  await menu.selectBook(page,'k');
  await menu(page,'study');
  await button(/^Без спойлеров/).click();
  await study.locator('[aria-pressed=true]').filter({hasText:'Без спойлеров'}).waitFor();
  await study.locator('.advanced summary').click();
  await study.getByLabel('Формат',{exact:true}).selectOption('choice');
  await study.locator('#studyStart').click();
  await button('Показать ответ').waitFor();
  assert.equal(await nav.isVisible(),false);
  const title=await study.locator('h2').first().textContent();
  const q=await page.evaluate(title=>catalog.questions.find(q=>q.question===title),title);
  assert.deepEqual(q.chapters,(await profile(page)).learning.done);
  await button('Показать ответ').click();
  await button('Забыл').click();
  const next=button(/^Дальше/);
  await next.waitFor();
  const reviews=(await profile(page)).learning.reviews;
  assert.equal(reviews[q.key].history.length,1);
  const review=async()=>{
    await next.waitFor();
    assert.equal(await nav.isVisible(),false);
    assert.equal(await study.locator('.review-art, [data-art]').count(),0);
    assert.equal(await study.locator('progress').getAttribute('max'),'5');
    assert.equal(await study.locator('progress').getAttribute('value'),'1');
    assert((await study.innerText()).includes(title));
    assert((await study.innerText()).includes(q.choices[0]));
    assert.deepEqual((await profile(page)).learning.reviews,reviews);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  await review();
  await button('Выйти').click();
  await nav.waitFor();
  await resume.waitFor();
  assert.match(await study.locator('#studyStart').innerText(),/^Начать заново/);
  await page.reload();
  await ready();
  await menu(page,'study');
  await resume.waitFor();

  // Пока вопрос закрыт, недоступны и сохранённый разбор, и переход к книге.
  const blocked=async()=>{
    await study.waitFor();
    assert.equal(await study.locator('progress, [data-art]').count(),0);
    assert.equal(await resume.isVisible()&&await resume.isEnabled(),false);
    const content=await study.textContent();
    for(const text of [title,q.why,'§ '+q.ref.p+' ↗'])assert(!content.includes(text),text);
    assert.deepEqual((await profile(page)).learning.reviews,reviews);
  };
  for(const book of ['m','h','t']){
    await menu.selectBook(page,book);
    await blocked();
  }
  await menu.selectBook(page,'k');
  await resume.waitFor();
  await visibility(page,'names');
  await blocked();
  await visibility(page,'read');
  await resume.waitFor();
  await chapter(page,false);
  await blocked();
  await page.reload();
  await ready();
  await menu(page,'study');
  await blocked();
  await chapter(page,true);
  await resume.click();
  await review();

  const source=button(new RegExp('§ '+q.ref.p+' ↗$'));
  assert.equal(await source.isVisible(),false);
  await study.locator('summary').filter({hasText:'Источники и подробности'}).click();
  for(const system of [false,true]){
    await source.evaluate(el=>el.scrollIntoView({block:'center'}));
    const y=await page.evaluate(()=>scrollY);
    await source.press('Enter');
    await page.locator('#v-library').waitFor();
    if(edition==='exact'){
      await page.locator('#readerContent .target[data-para="'+q.ref.p+'"]').waitFor();
      assert.equal(await page.evaluate(()=>readerNavigation.snapshot().place.file),'OPS/'+q.ref.f);
    }else await page.locator('#readerStatus').filter({hasText:edition==='other'?/издание не совпадает/:/Импортируй/}).waitFor();
    if(system)await page.goBack();
    else await page.click('#studyReturn');
    await source.and(page.locator(':focus')).waitFor();
    assert.equal(await page.evaluate(()=>scrollY),y);
    await review();
  }
  await next.click();
  await button('Показать ответ').waitFor();
  assert.notEqual(await study.locator('h2').first().textContent(),title);
  assert.deepEqual((await profile(page)).learning.reviews,reviews);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Resume, access and source return OK',edition);
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const edition of process.argv.includes('--books')?['missing','other','exact']:['missing'])await check(browser,edition);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
