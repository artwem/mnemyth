'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');

async function check(browser,width,colorScheme){
  const page=await browser.newPage({viewport:{width,height:670},colorScheme,reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  const query=q=>page.fill('#homeSearch',q);
  const results=page.locator('#globalResults');
  const first=results.locator('.search-hit').first();
  for(const [text,key] of [
    ['Зевс','zeus'],['Аида','hades'],['Афин','athena'],['Юпитер','zeus'],
    ['камень гора наказание','sisyphus'],['наказание камнем в гору','sisyphus'],
    ['валун склон наказание','sisyphus'],['печень орёл','prometheus'],['орла ПЕЧЕНИ','prometheus']
  ]){
    await query(text);
    assert.equal(await first.getAttribute('data-key'),key,text);
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  }
  assert.match(await first.innerText(),/До следующего утра/);
  assert(await first.locator('mark').count()>=2);
  await first.click();
  await page.click('#sheetClose');
  assert(await first.evaluate(e=>document.activeElement===e));
  await page.selectOption('#book','m');
  assert(!await results.locator('[data-key=k26d]').count());
  await page.selectOption('#book','k');
  await results.locator('[data-key=k26d]').click();
  await page.waitForSelector('#v-facts [data-fact=k26d]');
  await page.click('.primary-nav [data-tab=home]');
  await query('абракадабраззз');
  assert.equal(await results.locator('.search-hit').count(),0);
  assert.match(await page.innerText('#globalCount'),/Совпадений нет/);
  await page.selectOption('#book','');
  await query('Зевс Афина');
  await page.selectOption('#resultKind','relation');
  assert.match(await first.innerText(),/Родитель · Зевс/);
  await first.click();
  await page.waitForSelector('#profile [data-act=family][aria-pressed=true]');
  await page.click('.primary-nav [data-tab=home]');
  await page.selectOption('#resultKind','question');
  await query('доспехи Ахилла');
  assert.equal(await first.getAttribute('data-key'),'xZ14');
  await page.selectOption('#visibility','read');
  assert.equal(await results.locator('.search-hit').count(),0);
  const mark=async(book,index)=>{
    await page.click('#settings');
    await page.click('#readingSettings [data-book='+book+']');
    const box=page.locator('.chapter-checklist input').nth(index);
    const before=await page.innerText('#chapterProgress [aria-live]');
    await box.click();
    await page.waitForFunction(t=>document.querySelector('#chapterProgress [aria-live]').textContent!==t,before);
    await page.click('#chapterProgress button:has-text("Готово")');
    await page.click('#closeOptions');
  };
  await mark('t',60);
  assert.equal(await page.inputValue('#visibility'),'read');
  assert.equal(await results.locator('[data-key=xZ14]').count(),0);
  await mark('k',110);
  assert.equal(await first.getAttribute('data-key'),'xZ14');
  const dialog=page.locator('.episode[open]');
  const closeEpisode=()=>dialog.getByLabel('Закрыть эпизод').click();
  await page.selectOption('#resultKind','episode');
  await first.click();
  assert.equal(await dialog.locator('[data-version]').count(),2);
  assert.equal(await dialog.locator('[data-task=xZ14]').count(),1);
  await closeEpisode();
  await mark('t',60);
  await first.click();
  assert.equal(await dialog.locator('[data-version]').count(),1);
  assert(!await dialog.locator('[data-task=xZ14]').count());
  assert(!/Фрай|вердикт/i.test(await dialog.innerText()));
  await closeEpisode();
  await query('Одиссей Полифем');
  assert.equal(await results.locator('.search-hit').count(),0);
  await mark('k',122);
  assert.equal(await first.getAttribute('data-key'),'escape-polyphemus');
  await first.click();
  assert.equal(await dialog.locator('[data-task]').count(),5);
  await closeEpisode();
  await mark('k',122);
  assert.equal(await results.locator('.search-hit').count(),0);
  await page.selectOption('#resultKind','question');
  await query('доспехи Ахилла');
  assert.equal(await results.locator('[data-key=xZ14]').count(),0);
  assert(!await results.innerText().then(s=>s.includes('у обоих авторов')));
  await page.selectOption('#resultKind','');
  await page.selectOption('#visibility','names');
  await query('Прометей');
  assert.equal(await first.getAttribute('data-key'),'prometheus');
  assert(!/огонь|печень/i.test(await results.innerText()));
  await page.click('#revealSearch');
  assert.match(await first.innerText(),/огонь/);
  await query('печень орёл');
  assert.equal(await results.locator('.search-hit').count(),0);
  await page.selectOption('#visibility','all');
  await page.click('#settings');
  await page.click('#studySettings button');
  await page.waitForSelector('#studySettings [aria-pressed=true]');
  await page.click('#closeOptions');
  assert.equal(await page.inputValue('#visibility'),'read');
  assert.equal(await results.locator('.search-hit').count(),0);
  await mark('k',25);
  assert.equal(await first.getAttribute('data-key'),'prometheus');
  assert(!await results.locator('[data-type=relation]').count());
  await page.selectOption('#resultKind','question');
  await query('прилёта орла');
  await results.locator('[data-key=q-k26d]').click();
  await page.waitForSelector('#v-study h2');
  assert.match(await page.innerText('#v-study h2'),/прилёта орла/);
  await page.click('.primary-nav [data-tab=home]');
  await page.click('#clearGlobal');
  assert(await page.isVisible('#practice'));
  await page.click('#settings');
  await page.click('#studySettings button');
  await page.waitForSelector('#studySettings [aria-pressed=false]');
  await page.click('#closeOptions');
  await query('три барана');
  await page.selectOption('#visibility','all');
  await page.selectOption('#resultKind','fact');
  await results.locator('[data-key=o1]').click();
  const episodeButton='button:has-text("Эпизод · Побег")';
  await page.click('#v-facts '+episodeButton);
  await page.addStyleTag({content:'html {font-size:125% !important}'});
  assert.equal(await dialog.getAttribute('data-episode'),'escape-polyphemus');
  assert(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth));
  for(const label of ['Прямая причина','Влияние','Порядок событий','Посейдон'])
    assert((await dialog.innerText()).includes(label));
  await dialog.getByText('Полифем (киклоп)',{exact:true}).click();
  await page.click('#fullCard');
  await page.click('#profile '+episodeButton);
  assert.equal(await dialog.getAttribute('data-episode'),'escape-polyphemus');
  await dialog.locator('summary').click();
  assert.equal(await dialog.locator('details button[aria-label]').count(),4);
  page.once('dialog',d=>d.accept());
  await dialog.locator('[data-task=q-o1]').click();
  await page.click('#v-study button:has-text("Показать варианты")');
  await page.locator('#v-study .learn-answer').first().click();
  await page.click('#v-study '+episodeButton);
  assert.equal(await dialog.getAttribute('data-episode'),'escape-polyphemus');
  await dialog.getByLabel(/абзац 31/).first().click();
  await page.waitForSelector('#v-library');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,colorScheme,'OK');
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])await check(browser,width,theme);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
