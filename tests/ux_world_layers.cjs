'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');

async function check(browser,width,colorScheme,font){
  const page=await browser.newPage({viewport:{width,height:670},colorScheme,offline:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(size=>document.documentElement.style.fontSize=size+'px',font);
  const tab=name=>page.click('.primary-nav [data-tab='+name+']');
  const root=page.locator('#v-great');
  const snapshot=()=>root.evaluate(el=>{
    const {id,x,y,z,layers,query,scroll,via}=el.snapshot();
    return {id,x,y,z,layers,query,scroll,via,page:scrollY};
  });
  const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const focused=async selector=>{
    await page.waitForSelector(selector+':focus');
    assert(await page.locator(selector).evaluate(el=>{
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&getComputedStyle(el).outlineStyle!=='none';
    }),selector);
  };
  await tab('great');
  await fit();
  assert.equal(await page.inputValue('#treeTabs'),'great');
  assert(await page.isVisible('.olive-hint'));
  assert.deepEqual((await snapshot()).layers,[true,true,true,true,false]);
  const input=root.locator('input[type=search]');
  await input.focus();
  await page.keyboard.press('Tab');
  const full='.olive-search [aria-label="На весь экран"]';
  await focused(full);
  await page.keyboard.press('Enter');
  assert(!await page.isVisible('.primary-nav'));
  await page.keyboard.press('Tab');
  await focused('.olive-layers');
  await page.keyboard.press('Enter');
  await fit();
  await page.getByLabel('Другие версии родства',{exact:true}).press('Space');
  await page.goBack();
  await page.waitForSelector('.olive-options',{state:'hidden'});
  assert(await page.isVisible('.olive-full'));
  assert.match(await page.innerText('.olive-layers'),/5/);
  await page.goBack();
  await focused(full);
  assert(await page.isVisible('.primary-nav'));
  await input.fill('Зевс');
  await input.press('Enter');
  await page.click('.olive-summary button:first-child');
  assert(await page.locator('.olive-family button:first-child').evaluate(el=>el===document.activeElement));
  const role=font===16?'жена':'сестра';
  await page.locator('.olive-family button').filter({hasText:new RegExp('^Гера'+role+'$')}).click();
  assert.equal((await snapshot()).id,'hera');
  assert.equal(await page.innerText('.olive-family [aria-current] small'),font===16?'муж':'брат');
  assert.equal(await page.locator('.olive-route').count(),1);
  const port=root.locator('.olive-port');
  await port.press('+');
  await port.press('ArrowDown');
  await fit();
  await input.fill('Афи');
  await input.press('Escape');
  await page.locator('#treeAtlas').scrollIntoViewIfNeeded();
  const saved=await snapshot();
  assert.equal(saved.query,'Афи');
  await page.click('#treeAtlas');
  await page.click('#v-atlas [data-act=start]');
  await page.click('#treeFamily');
  assert.deepEqual(await snapshot(),saved);
  assert(await input.evaluate(el=>el===document.activeElement));
  assert(!await page.isVisible('.olive-hint'));
  await tab('cards');
  await tab('great');
  assert.deepEqual(await snapshot(),saved);
  await page.locator('.olive-card').scrollIntoViewIfNeeded();
  const profile=await snapshot();
  await page.click('.olive-card');
  await page.waitForSelector('#v-personal');
  await page.goBack();
  await page.waitForSelector('.olive-card:focus');
  assert.deepEqual(await snapshot(),profile);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,colorScheme,font,'✓');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])
      for(const size of [16,20])await check(browser,width,theme,size);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
