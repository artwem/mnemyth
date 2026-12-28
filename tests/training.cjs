'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {profile}=require('./profile.cjs');
async function check(browser,width,colorScheme){
  const page=await browser.newPage({viewport:{width,height:690},colorScheme,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const study=page.locator('#v-study');
  const press=name=>study.getByRole('button',{name,exact:true}).click();
  const fit=async()=>assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  const reviews=async()=>Object.values((await profile(page)).learning?.reviews||{});
  await page.goto(pathToFileURL('index.html').href);
  await page.click('.primary-nav [data-tab=study]');
  await page.selectOption('#v-study select[aria-label="Тематика"]','Римские имена');
  await study.locator('.primary').click();
  assert.equal(await study.locator('.learn-answer').count(),0);
  await fit();
  await press('Показать ответ');
  await fit();
  assert.equal((await reviews()).length,0);
  await study.getByRole('button',{name:'Вспомнил',exact:true}).evaluate(b=>{b.click();b.click()});
  await study.getByText('Верно',{exact:true}).waitFor();
  assert.equal((await reviews())[0].stage,1);
  await press('Я угадал');
  await study.getByText('Ступень не повышена.').waitFor();
  const [first]=await reviews();
  assert.equal(first.stage,0);
  assert.equal(first.history.length,1);
  assert.equal(first.history[0][2],true);
  await press('Дальше →');
  await press('Подсказка');
  await press('Показать ответ');
  await press('Вспомнил');
  await study.getByText('Верно',{exact:true}).waitFor();
  assert.equal((await reviews())[1].stage,0);
  await press('Дальше →');
  await press('Показать ответ');
  await press('С трудом');
  await study.getByText('Верно',{exact:true}).waitFor();
  const hard=(await reviews())[2];
  assert.equal(hard.due-hard.history[0][0],43200000);
  await fit();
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
