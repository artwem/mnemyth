'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const menu=require('./menu.cjs');

async function check(browser,id,other,edition){
  const page=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:375,height:670},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  const card=page.locator('#profile');
  const pair=card.locator('.comparison');
  const lookup=card.getByRole('button',{name:'Как связан с…'});
  const y=()=>page.evaluate(()=>scrollY);
  if(edition!=='missing'){
    const buffer=fs.readFileSync('books/'+fs.readdirSync('books').find(f=>/^Kun.*epub$/.test(f)));
    if(edition==='other')buffer[10]^=1;
    await menu(page,'library');
    await page.setInputFiles('#importEPUB',{name:'test.epub',mimeType:'application/epub+zip',buffer});
    await page.locator('#readerStatus').filter({hasText:edition==='exact'?'Точные отсылки доступны':'Другое издание'}).waitFor();
  }
  await page.click('.primary-nav [data-tab=cards]');
  await page.click('#out [data-person='+id+']');
  const family=card.locator('[data-act=family]');
  assert.equal(await card.locator('.manual-compare').count(),0);
  console.log(id,edition,'Связи',Math.round((await family.boundingBox()).y));
  await family.click();
  await lookup.click();
  assert.equal(await page.inputValue('#kinLookup select:first-of-type'),id);
  await page.selectOption('#kinLookup select:last-of-type',other);
  assert.match(await page.innerText('#kinLookup .pair-answer'),/брат и сестра/i);
  await page.goBack();
  await lookup.and(page.locator(':focus')).waitFor();
  const link=card.locator('.profile-evidence').first().locator('button');
  assert.equal(await link.count(),4);
  await link.nth(1).click();
  assert.equal(await page.evaluate(()=>activeRef.p),id==='zeus'?125:127);
  await page.click('#closeRef');
  await page.waitForFunction(()=>!history.state.layer);
  await card.locator('.manual-compare summary').click();
  const choose=card.locator('.manual-compare>select');
  await choose.focus();
  await choose.selectOption(other);
  const roles=pair.locator('.pair-values').nth(1);
  console.log('Роли',await roles.locator('strong').evaluateAll(nodes=>nodes.map(n=>Math.round(n.getBoundingClientRect().top))));
  for(const column of await roles.locator(':scope>div').all()){
    const top=await column.locator('strong').first().boundingBox();
    assert(top.y>0&&top.y+top.height<603);
    assert.deepEqual((await column.locator('button').allTextContents()).map(s=>s.split(' ·')[0]),['Герои','Троя','Кун','Мифы']);
  }
  const ref=roles.getByText(id==='zeus'?'Кун · § 17':'Кун · § 9',{exact:true});
  await ref.evaluate(e=>e.scrollIntoView({block:'center'}));
  const top=await y();
  await ref.click();
  await page.click('#readRef');
  if(edition==='exact'){
    await page.locator('#readerContent .target[data-para="'+(id==='zeus'?17:9)+'"]').waitFor();
    assert.equal(await page.evaluate(()=>readerNavigation.snapshot().place.file),'OPS/ch1-5.xhtml');
  }else await page.locator('#readerStatus').filter({hasText:edition==='other'?/издание не совпадает/:/Импортируй/}).waitFor();
  await page.goBack();
  await ref.and(page.locator(':focus')).waitFor();
  assert.equal(await y(),top);
  assert.equal(await choose.inputValue(),other);
  console.log('Возврат',top);
  await pair.getByText('Родство и общие события').click();
  await pair.locator('.pair-sources summary').click();
  const source=pair.locator('.pair-sources button').first();
  await source.evaluate(e=>e.scrollIntoView({block:'center'}));
  const position=await y();
  await source.click();
  await page.click('#readRef');
  await page.waitForSelector('#v-library');
  await page.goBack();
  await source.and(page.locator(':focus')).waitFor();
  assert.equal(await y(),position);
  console.log('Родство',position);
  await page.goBack();
  await family.and(page.locator(':focus')).waitFor();
  if(edition==='missing'){
    for(const [book,title] of Object.entries({k:'Кун',m:'Мифы',h:'Герои',t:'Троя'})){
      await menu.selectBook(page,book);
      await family.click();
      assert.equal(await link.count(),1);
      assert((await link.innerText()).startsWith(title));
      await card.locator('.manual-compare summary').click();
      await choose.selectOption(other);
      assert.equal(await roles.locator('button').count(),2);
      for(const label of await pair.locator('.source-link').allTextContents())assert(label.startsWith(title));
      await page.goBack();
      await family.and(page.locator(':focus')).waitFor();
    }
  }
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({offline:true,viewport:{width:375,height:670}});
    await page.goto(pathToFileURL('index.html').href);
    for(const query of ['Кикн и Фаэтон','Кикн Фаетон','Фаэтон и Кикн']){
      await page.fill('#homeSearch',query);
      await page.locator('#compareQuery').filter({hasText:'Кикн (друг Фаэтона)'}).waitFor({timeout:5000});
    }
    await page.click('#compareQuery');
    const answer=await page.innerText('#kinLookup .pair-answer');
    assert.match(answer,/влюблённый друг/);
    assert.match(answer,/Фаэтон — возлюбленный/);
    assert.doesNotMatch(answer,/троянский воин/);
    await page.close();
    for(const edition of process.argv.includes('--books')?['missing','other','exact']:['missing']){
      await check(browser,'zeus','hera',edition);
      await check(browser,'cronus','rhea',edition);
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
