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
  assert.deepEqual(await page.locator('.bottom-tab').allTextContents(),['Главная','Справочник','Древо','Истории','Тренировка']);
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
  await page.waitForSelector('.learn-answer');
  const question=await page.innerText('#v-study h2');
  await tab('home');
  await click('#practice');
  assert.equal(await page.innerText('#v-study h2'),question);
  await tab('home');
  await page.fill('#homeSearch','Аид');
  assert.equal(await page.inputValue('#q'),'Аид');
  await click('#clear');
  await page.check('#pictured');
  assert.equal(await page.locator('#out [data-art]').count(),48);
  await fit();
  await click('#out [data-person=hades]');
  await click('[data-zoom=hades]');
  await page.waitForSelector('.enlarged [data-art=hades]');
  await page.keyboard.press('Escape');
  await tab('parts');
  await page.waitForSelector('#branchmenu');
  await tab('facts');
  await page.waitForSelector('[data-fact]');
  await click('header [data-tab=library]');
  assert.equal(await page.locator('#importEPUB').count(),1);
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
