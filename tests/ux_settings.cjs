'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');
const {profile,failOnce}=require('./profile.cjs');

async function check(browser,width,colorScheme){
  const page=await browser.newPage({offline:true,colorScheme,viewport:{width,height:670},reducedMotion:'reduce'});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const ready=()=>page.waitForFunction(()=>window.mnemTab);
  const fit=async()=>assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll(
    'html,body,#options,#settingsIndex,#options section,#options button,#options select')]
    .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.tagName)),[]);
  const category=name=>'#settingsIndex [data-page='+name+']';
  const size=()=>page.locator('#homeSearch').evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
  const readSize=()=>page.locator('#typeSample').evaluate(e=>getComputedStyle(e).fontSize);
  await page.goto(pathToFileURL('index.html').href);
  await ready();
  const base=await size();
  await menu(page,'settings');
  assert.equal(await page.locator('#settingsIndex button:visible').count(),7);
  for(const zoom of ['100','125']){
    await page.press(category('appearance'),'Enter');
    await page.selectOption('[data-style=size]',zoom);
    await page.selectOption('[data-style=contrast]','high');
    await page.selectOption('[data-style=density]','compact');
    assert.equal(await size(),base*Number(zoom)/100);
    await fit();
    for(const name of ['reading','protection','training','data','about']){
      await menu.category(page,name);
      if(name==='reading'){
        assert.equal(await readSize(),'19px');
        await page.selectOption('#leading','2');
        await page.selectOption('#measure','46');
      }
      await fit();
    }
    await page.press('#settingsBack','Enter');
    await page.waitForSelector(category('about')+':focus');
    assert.match(await page.innerText(category('appearance')),new RegExp(zoom+' %'));
    assert.match(await page.innerText(category('reading')),/19 px.*2.*Узкая/);
    await fit();
  }
  await page.keyboard.press('Escape');
  await page.waitForSelector('#moreMenu:focus');
  await menu.selectBook(page,'h');
  await menu(page,'settings','protection');
  assert.deepEqual(await page.locator('#readingSettings button:visible').evaluateAll(bs=>bs.map(b=>b.dataset.book)),['h']);
  await failOnce(page,'put');
  await page.selectOption('#protectionMode','names');
  await page.waitForSelector('#writeError');
  assert.equal(await page.inputValue('#protectionMode'),'all');
  for(const mode of ['names','read','names','all']){
    await menu.protection(page,mode);
    await page.reload();
    await ready();
    assert.equal(await page.inputValue('#visibility'),mode);
    assert.equal(await page.inputValue('#contextVisibility'),mode);
    assert.equal(await page.inputValue('#book'),'h');
    assert.equal(await size(),base*1.25);
    await menu(page,'settings','protection');
    assert.equal(await page.inputValue('#protectionMode'),mode);
    assert(await page.isHidden('#rememberMode'));
    const learning=(await profile(page)).learning;
    assert.equal(learning.safe,mode==='read');
    assert.equal(!!learning.intro,mode==='names');
  }
  await page.click('#closeOptions');
  await page.click('#moreMenu');
  await page.selectOption('#contextVisibility','names');
  await menu(page,'settings','protection');
  await page.click('#rememberMode');
  await page.waitForSelector('#rememberMode',{state:'hidden'});
  await menu.category(page,'data');
  const [copy]=await Promise.all([page.waitForEvent('download'),page.click('.backup button')]);
  const path=await copy.path();
  const data=JSON.parse(await require('node:fs/promises').readFile(path,'utf8'));
  assert.equal(data.local['mnem-size'],'125');
  assert.equal(data.learning.intro,true);
  await menu.category(page,'appearance');
  await page.click('#resetStyle');
  await page.waitForSelector('#styleStatus:not(:empty)');
  await page.reload();
  await ready();
  assert.equal(await size(),base);
  assert.equal(await page.inputValue('#visibility'),'names');
  assert.equal(await page.inputValue('#leading'),'2');
  assert.equal(await page.inputValue('#measure'),'46');
  assert.equal(await page.inputValue('[data-style=contrast]'),'normal');
  assert.equal(await page.inputValue('[data-style=density]'),'normal');
  await menu(page,'settings','protection');
  await menu.protection(page,'all');
  await menu.category(page,'data');
  const upload=()=>page.locator('.backup input').setInputFiles(path);
  const cancel=page.waitForEvent('dialog').then(async dialog=>{
    await dialog.dismiss();
    assert.match(dialog.message(),/Сейчас.*\nКопия v4.*\n.*без объединения.*Создать резервную копию/);
  });
  const before=await profile(page);
  await Promise.all([cancel,upload()]);
  assert.deepEqual(await profile(page),before);
  assert.equal(await size(),base);
  page.once('dialog',dialog=>dialog.accept());
  await Promise.all([page.waitForEvent('load'),upload()]);
  await ready();
  assert.equal(await size(),base*1.25);
  assert.equal(await page.inputValue('#visibility'),'names');
  assert.equal(await page.inputValue('#book'),'h');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Settings OK',width,colorScheme);
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const scheme of ['light','dark'])await check(browser,width,scheme);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
