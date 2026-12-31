'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');

async function check(browser,width,colorScheme,size){
  const page=await browser.newPage({offline:true,colorScheme,reducedMotion:'reduce',viewport:{width,height:670}});
  page.setDefaultTimeout(6000);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForSelector('#featured');
  await page.evaluate(n=>document.documentElement.style.fontSize=n+'px',size);
  async function checkSize(locator,screen){
    const small=await locator.evaluateAll(nodes=>nodes.flatMap(e=>{
      const {width,height}=e.getBoundingClientRect();
      return width<44||height<44?[[e.id||e.className,width,height]]:[];
    }));
    assert.deepEqual(small,[],screen);
  }
  async function audit(screen){
    // Use computed accessible names, including text from nested spans.
    for(const role of ['button','searchbox','combobox']){
      const unnamed=page.getByRole(role,{name:'',exact:true});
      assert.deepEqual(await unnamed.evaluateAll(nodes=>nodes.map(e=>e.outerHTML.slice(0,120))),[],screen);
    }
    await checkSize(page.locator('button:visible,input:visible,select:visible'),screen);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),screen);
  }
  await audit('Главная');
  await page.getByRole('searchbox',{name:'Глобальный поиск'}).fill('Ахилл');
  await audit('Поиск');
  await page.locator('#globalResults [data-key=achilles]').press('Enter');
  await page.waitForSelector('#profile [data-fav=achilles]');
  await audit('Ахилл');
  for(const tab of ['cards','facts','great','study']){
    await page.locator('.bottom-tab[data-tab='+tab+']').press('Enter');
    await page.waitForSelector('#v-'+tab);
    await audit(tab);
    if(tab==='great'){
      await page.locator('[data-olive=zeus]').press('Enter');
      const family=page.locator('.olive-family button');
      await family.first().waitFor();
      await checkSize(family,'Список связей Зевса');
    }
  }
  const start=await page.locator('#studyStart').boundingBox();
  assert(start.height>=48&&start.height<=52);
  console.log(width,colorScheme,size,'study',start.height,'targets OK');
  await page.close();
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])
      for(const size of [16,20])await check(browser,width,theme,size);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
