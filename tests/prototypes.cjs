'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

async function check(browser,v,width,colorScheme){
  const page=await browser.newPage({viewport:{width,height:720},colorScheme,reducedMotion:'reduce'});
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('requestfailed',request=>errors.push(request.url()));
  const click=action=>page.locator(`[data-do="${action}"]`).first().click();
  const search=page.locator('input[type=search]');
  const fit=async()=>{
    const overflow=await page.evaluate(()=>[...document.querySelectorAll('body,header,nav,main,dialog[open],nav button,header button')]
      .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.tagName+' '+el.className));
    assert.deepEqual(overflow,[],[v,width,colorScheme,overflow].join(' '));
  };
  try{
    await page.goto(pathToFileURL('prototypes/phone.html').href+'?v='+v);
    assert.deepEqual(errors,[]);
    assert.equal(await page.getAttribute('body','data-theme'),colorScheme);
    assert.equal(await page.locator('.brand').innerText(),'MNEMYTH');
    await fit();
    const start=await page.locator('[data-do=start]').boundingBox();
    assert(start.y+start.height<=(await page.locator('nav').boundingBox()).y);
    await search.fill('Одиссей');
    await click('person:odysseus');
    assert.equal(await page.locator('h1').innerText(),'Одиссей');
    await click('back');
    assert.equal(await search.inputValue(),'Одиссей');
    await click('settings');
    await click('mixed');await click('large');await click('close');
    assert.equal(await page.locator('.brand').innerText(),'MneMyth');
    await fit();
    await click('people');
    await page.selectOption('select','p');
    assert.equal(await page.locator('.directory [data-art]').count(),11);
    await page.selectOption('select','art');
    assert.equal(await page.locator('.directory .person').count(),48);
    assert.equal(await page.locator('.directory [data-art]').count(),48);
    await fit();
    const hades=page.locator('[data-do="person:hades"]');
    await hades.scrollIntoViewIfNeeded();
    const y=await page.locator('main').evaluate(el=>el.scrollTop);
    assert(y>0);
    await hades.click();
    assert.equal(await page.locator('h1').innerText(),'Аид');
    await fit();
    await click('zoom:hades');
    assert(await page.locator('dialog .enlarged [data-art=hades]').isVisible());
    await fit();await click('close');
    await click('star:hades');await click('back');
    assert.equal(await page.locator('main').evaluate(el=>el.scrollTop),y);
    assert(await hades.evaluate(el=>el===document.activeElement));
    await click('favorites');await page.locator('dialog [data-do="person:hades"]').click();
    await click('tree');await fit();
    await click('stories');await fit();
    await page.locator('summary').first().click();
    const quick=page.locator('details[open] .link').first();
    await quick.click();await fit();await click('close');
    assert(await quick.evaluate(el=>el===document.activeElement));
    await click('home');await click('start');
    for(let i=0;i<5;i++){
      await page.locator('.answer').first().click();
      assert.equal(await page.locator('.answer:enabled').count(),0);
      await fit();await click('next');
    }
    assert.match(await page.locator('h1').innerText(),/из 5/);
    await click('train');await click('start');await click('stop');
    await click('books');await click('book:k');await click('home');
    await click('settings');await page.getByText('Данные и копии').click();await click('empty');
    assert.equal(await page.locator('.recent').count(),0);
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    assert.deepEqual(await page.evaluate(()=>indexedDB.databases()),[]);
    assert.deepEqual(errors,[]);
    console.log('OK',v,width,colorScheme);
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:900}});
    await page.goto(pathToFileURL('prototypes/index.html').href);
    assert.equal(page.frames().length,4);
    await page.getByText('Персонаж',{exact:true}).click();
    for(const frame of page.frames().slice(1))await frame.locator('.bio').waitFor({timeout:3000});
    await page.setViewportSize({width:320,height:710});
    assert.equal(await page.locator('iframe:visible').getAttribute('title'),'В · Галерея');
    await page.close();
    for(const width of [320,375,430])for(const theme of ['light','dark']){
      for(const v of [0,1,2])await check(browser,v,width,theme);
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
