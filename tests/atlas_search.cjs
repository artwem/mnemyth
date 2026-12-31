'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function check(browser,width,colorScheme){
  const page=await browser.newPage({viewport:{width,height:670},colorScheme,offline:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(()=>document.documentElement.style.fontSize='20px');
  const query=page.locator('#homeSearch');
  const places=page.locator('#globalResults [data-type="place"]');
  const keys=()=>places.locator('.search-hit').evaluateAll(nodes=>nodes.map(n=>n.dataset.key));
  const atlas=page.locator('#v-atlas');
  const focus=async key=>{
    await page.waitForFunction(k=>document.activeElement?.dataset.key===k,key);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  await query.fill('Пифос');
  assert.deepEqual(await keys(),['Дельфы']);
  await page.selectOption('#resultKind','place');
  await page.selectOption('#visibility','read');
  assert.deepEqual(await keys(),[]);
  assert.match(await page.innerText('#globalCount'),/скрыты/);
  await page.selectOption('#visibility','names');
  assert.deepEqual(await keys(),['Дельфы']);
  assert.doesNotMatch(await places.innerText(),/Аполлон|Пифон/);
  await page.selectOption('#visibility','all');
  await query.fill('Ида');
  assert.deepEqual((await keys()).slice(0,2),['Ида (Крит)','Ида (Фригия)']);
  await places.getByText('Показать ещё').click();
  const link=places.locator('.search-hit').nth(6);
  const key=await link.getAttribute('data-key');
  await link.scrollIntoViewIfNeeded();
  const y=await page.evaluate(()=>scrollY);
  await link.click();
  await atlas.locator('[data-act=start]').click();
  assert.equal(await atlas.locator('h1').innerText(),key);
  await page.goBack();
  await focus(key);
  assert.equal(await query.inputValue(),'Ида');
  assert.equal(await page.evaluate(()=>scrollY),y);
  await query.fill('Фасис');
  await page.selectOption('#book','k');
  assert.deepEqual(await keys(),['Фасис (река)']);
  await page.selectOption('#book','h');
  assert.deepEqual(await keys(),['Фасис (порт)','Фасис (река)']);
  await page.click('#findAtlas');
  const panel=page.locator('#atlasSearchPanel[open]');
  await panel.waitFor();
  await query.fill('Пифо');
  await places.locator('[data-key="Дельфы"]').click();
  assert.equal(await atlas.locator('h1').innerText(),'Дельфы');
  assert.equal(await atlas.locator('#filter').inputValue(),'h');
  await atlas.locator('[data-act=back]').click();
  await panel.waitFor();
  await focus('Дельфы');
  assert.equal(await query.inputValue(),'Пифо');
  await page.keyboard.press('Escape');
  assert.equal(await query.inputValue(),'Фасис');
  assert.deepEqual(await keys(),['Фасис (порт)','Фасис (река)']);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,colorScheme,'✓');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])await check(browser,width,theme);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
