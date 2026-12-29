const openMenu=require('./menu.cjs');
const {profile,failOnce}=require('./profile.cjs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');

async function check(browser,width,colorScheme){
  const page=await browser.newPage({viewport:{width,height:640},colorScheme,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>errors.push(r.url()));
  const click=selector=>page.click(selector);
  const tab=name=>click(`.primary-nav [data-tab="${name}"]`);
  const fit=async()=>assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll(
    'body,header,main,.primary-nav,.bottom-tab,dialog[open],.tile')].filter(e=>e.scrollWidth>e.clientWidth+1)
    .map(e=>e.id||e.className||e.tagName)),[]);
  await page.goto(pathToFileURL(process.cwd()+'/index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  assert.equal(await page.getAttribute('html','data-theme'),colorScheme);
  assert.deepEqual(await page.locator('.bottom-tab').allTextContents(),['Главная','Справочник','Древо','Истории','Ещё']);
  for(const size of [16,20]){
    await page.evaluate(n=>document.documentElement.style.fontSize=n+'px',size);
    await fit();
    const nav=await page.locator('.primary-nav').boundingBox();
    for(const id of ['homeSearch','practice']){
      const box=await page.locator('#'+id).boundingBox();
      assert(box.y>=0&&box.y+box.height<nav.y);
    }
  }
  await click('#practice');
  await page.waitForSelector('#v-study h2');
  const question=await page.innerText('#v-study h2');
  await openMenu(page,'openStats');
  await page.waitForSelector('#v-study .knowledge');
  await fit();
  await click('#focusAtlas');
  assert(await page.locator('.primary-nav').isHidden());
  await page.keyboard.press('Escape');
  assert(await page.locator('.primary-nav').isVisible());
  await page.goBack();
  assert.equal(await page.innerText('#v-study h2'),question);
  await tab('home');
  await click('#practice');
  assert.equal(await page.innerText('#v-study h2'),question);
  await tab('home');
  await page.fill('#homeSearch','Аид');
  await page.waitForSelector('#globalResults [data-key=hades]');
  await tab('cards');
  await page.check('#pictured');
  await page.fill('#q','Гера');
  await click('#findAtlas');
  assert(await page.locator('#homeSearch').evaluate(e=>e===document.activeElement));
  await click('#clearGlobal');
  await tab('cards');
  await click('#clear');
  await page.goBack();
  await page.goBack();
  assert.equal(await page.inputValue('#q'),'Гера');
  assert(await page.isChecked('#pictured'));
  await page.goBack();
  await page.waitForSelector('#globalResults [data-key=hades]');
  await click('#clearGlobal');
  await openMenu(page,'openCollections');
  await page.waitForSelector('#v-facts .collection-list');
  await page.locator('#v-facts').getByRole('button',{name:'Все',exact:true}).click();
  await tab('cards');
  await click('#clear');
  const initial=page.locator('#out .tile:has(.initial)').first();
  assert.equal(await initial.locator('.initial').innerText(),(await initial.locator('b').innerText())[0]);
  await page.check('#pictured');
  assert.equal(await page.locator('#out [data-art]').count(),48);
  const names=['Афина','Зевс','Гера','Посейдон','Деметра','Аполлон',
    'Артемида','Гермес','Арес','Афродита','Гефест','Дионис'];
  const portraits=await page.locator('#out [data-art]').evaluateAll(images=>images
    .filter(e=>getComputedStyle(e).backgroundImage.includes('/icons/olympians.webp'))
    .map(e=>{
      const style=getComputedStyle(e);
      return {x:parseFloat(style.backgroundPositionX),y:parseFloat(style.backgroundPositionY),
        label:e.parentElement.innerText,category:e.parentElement.querySelector('.k-o')?.innerText};
    }).sort((a,b)=>a.y-b.y||a.x-b.x));
  assert.deepEqual(portraits.map(p=>p.label),names.map(name=>name+'\nОлимпийцы'));
  assert(portraits.every(p=>p.category==='Олимпийцы'));
  assert.equal(new Set(portraits.map(p=>[p.x,p.y].join())).size,12);
  await fit();
  await click('#out [data-person=hades]');
  const thumbnail=page.locator('.person-row [data-art=cronus]:visible').first();
  await thumbnail.waitFor();
  assert.deepEqual(await thumbnail.evaluate(e=>[e.clientWidth,e.clientHeight,getComputedStyle(e).borderRadius]),
    [44,44,'12%']);
  await click('[data-zoom=hades]');
  await page.waitForSelector('.enlarged [data-art=hades]');
  await page.keyboard.press('Escape');
  await tab('parts');
  await page.waitForSelector('#branchmenu');
  await tab('facts');
  await page.waitForSelector('[data-fact]');
  const source=page.locator('.quick-person').nth(8);
  await source.evaluate(e=>{e.scrollIntoView({block:'center'});e.focus({preventScroll:true})});
  const y=await page.evaluate(()=>scrollY);
  assert(y>0);
  await source.click();
  await page.waitForSelector('#sheetClose');
  await fit();
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('.person-sheet[open]'));
  assert(await source.evaluate(e=>document.activeElement===e));
  assert.equal(await page.evaluate(()=>scrollY),y);
  await openMenu(page,'library');
  assert.equal(await page.locator('#importEPUB').count(),1);
  await tab('home');
  await openMenu(page,'settings');
  await fit();
  const chapters='#readingSettings [data-book=m]';
  await click(chapters);
  await fit();
  const boxes=page.locator('.chapter-checklist input');
  assert.equal(await boxes.count(),184);
  const total=n=>page.waitForFunction(n=>document.querySelector('#chapterProgress [aria-live]').textContent==='Прочитано '+n+' из 184',n);
  await failOnce(page,'put');
  await boxes.nth(2).click();
  await page.waitForSelector('#chapterProgress #writeError');
  assert(!await boxes.nth(2).isChecked());
  await boxes.nth(2).check();
  await total(1);
  await page.selectOption('#chapterProgress select','4');
  await click('#chapterProgress button:has-text("до выбранной")');
  await total(5);
  await click('#chapterProgress button:has-text("Вся книга")');
  await total(184);
  await click('#chapterProgress button:has-text("Отменить")');
  await total(0);
  await boxes.nth(2).check();
  await total(1);
  await click('#chapterProgress button:has-text("Готово")');
  await page.waitForFunction(s=>document.activeElement.matches(s),chapters);
  await click('#studySettings button');
  await page.waitForSelector('#studySettings [aria-pressed=true]');
  const [copy]=await Promise.all([page.waitForEvent('download'),click('#copySettings button:has-text("Скачать")')]);
  const data=JSON.parse(await require('node:fs/promises').readFile(await copy.path(),'utf8'));
  assert.deepEqual(data.learning.done,['m:ch1-4.xhtml:id3']);
  assert(data.learning.safe);
  page.once('dialog',dialog=>dialog.accept());
  await Promise.all([page.waitForEvent('load'),page.locator('#copySettings input').setInputFiles(await copy.path())]);
  await page.waitForFunction(()=>window.mnemTab);
  await openMenu(page,'settings');
  await click('#closeOptions');
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  assert.deepEqual((await profile(page)).learning.done,data.learning.done);
  await openMenu(page,'settings');
  await click('#openLibrary');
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
