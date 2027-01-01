'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');

async function check(browser){
  const page=await browser.newPage({offline:true,viewport:{width:375,height:670},reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const tab=key=>page.click('.primary-nav [data-tab='+key+']');
  const input=page.locator('#homeSearch');
  const first=page.locator('#globalResults .search-hit').first();
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  // Capture the index built by the home screen with the real question bank.
  const audit=await page.evaluate(()=>{
    const build=atlasSearch.build;
    let index;
    atlasSearch.build=options=>index=build(options);
    try{
      const field=document.querySelector('#homeSearch');
      field.value='Аид';
      field.dispatchEvent(new Event('input',{bubbles:true}));
    }finally{atlasSearch.build=build}
    const missing=[];
    let checked=0;
    for(const person of L){
      const names=new Set([person.name,...person.nameForms.map(f=>f.name),
        ...person.alias.split(/\s+/).filter(t=>/^[а-яё]{3,}$/i.test(t)),
        ...person.roman.split(',').map(r=>r.trim()).filter(Boolean)]);
      for(const name of names){
        const people=index.find(name).filter(r=>r.type==='person').slice(0,7);
        if(!people.some(r=>r.key===person.id))missing.push([name,person.id]);
        checked++;
      }
    }
    return {checked,missing};
  });
  assert.deepEqual(audit.missing,[]);
  console.log('Global name checks',audit.checked);
  for(const [query,id] of [['Фаетон','phaethon'],['Фаэтона','phaethon'],['Лаерт','laertes'],['Гадес','hades'],['Цербер','cerberus'],['Ахиллес','achilles']]){
    await input.fill(query);
    assert.equal(await first.getAttribute('data-key'),id,query);
  }
  await input.fill('Кикн Фаетон');
  await page.click('#compareQuery');
  const pair=page.locator('#kinLookup');
  await pair.locator('input').first().fill('Гадес');
  await pair.locator('input').last().fill('Цербер');
  assert.equal(await pair.locator('select').first().inputValue(),'hades');
  assert.equal(await pair.locator('select').last().inputValue(),'cerberus');
  await tab('cards');
  await page.fill('#q','Фаетона');
  await page.locator('#out [data-person]').first().click();
  await page.waitForSelector('#profile [data-fav=phaethon]');
  await page.click('#profile [data-fav=phaethon]');
  await page.click('#profile [data-act=family]');
  await page.click('.manual-compare summary');
  await page.fill('.manual-compare input','Ахиллес');
  assert.equal(await page.inputValue('.manual-compare select'),'achilles');
  await page.click('header [data-tab=favorites]');
  await page.fill('#savedSearch','Фаетон');
  await page.waitForSelector('[data-saved-person=phaethon]');
  await page.click('[data-saved=history]');
  await page.fill('#savedSearch','Фаетон');
  assert.match(await page.innerText('#favList'),/Фаэтон/);
  await tab('facts');
  const stories=page.getByPlaceholder('Поиск по сюжетам и событиям');
  await stories.fill('Фаетон');
  const result=await page.innerText('.story-results');
  assert(await page.locator('.story-results [data-plot]').count()>0);
  await stories.fill('Фаэтон');
  assert.equal(await page.innerText('.story-results'),result);
  await page.click('.story-navigation button:has-text("Детали")');
  const facts=page.getByPlaceholder('Поиск по фактам');
  await facts.fill('Фаетон');
  const ids=()=>page.locator('#v-facts [data-fact]').evaluateAll(nodes=>nodes.map(n=>n.dataset.fact));
  const found=await ids();
  assert(found.length>0);
  await facts.fill('Фаэтон');
  assert.deepEqual(await ids(),found);
  await tab('great');
  await page.selectOption('#treeTabs','personal');
  await page.fill('#treeName','Ахиллес');
  await page.getByText('В центр · Ахилл',{exact:true}).click();
  await page.waitForSelector('.focus[data-person=achilles]');
  await page.selectOption('#treeTabs','parts');
  await page.selectOption('#branchmenu','aeacus');
  await page.click('#ov-aeacus [data-path=peleus]');
  await page.fill('#branchArea .tree-nav input','Ахиллес');
  await page.getByText('Великое древо · Ахилл',{exact:true}).waitFor();
  await page.evaluate(()=>{
    document.querySelector('#idxq').value='Ахиллес';
    renderIndex();
  });
  assert(await page.locator('#idxout [data-person=achilles]').count()>0);
  for(const book of ['','m','k']){
    const refs=await page.evaluate(book=>{
      document.querySelector('#idxq').value='Фаетон';
      document.querySelector('#idxbook').value=book;
      renderIndex();
      return [...document.querySelectorAll('#idxout [data-refperson=phaethon]')].map(el=>{
        const {ref,refindex}=el.dataset;
        return [ref,D.phaethon.refs[refindex].rid];
      });
    },book);
    assert.equal(refs.length,book==='k'?0:3);
    for(const [rid,target] of refs)assert(rid.startsWith('m-')&&rid===target);
  }
  if(process.argv.includes('--books')){
    await menu(page,'library');
    await page.setInputFiles('#importEPUB','books/'+fs.readdirSync('books').find(name=>name.startsWith('Mif')&&name.endsWith('.epub')));
    await page.locator('#readerStatus').filter({hasText:'Точные отсылки доступны'}).waitFor();
    await page.click('#librarySearch');
    await page.fill('#bookQuery','Фаетон');
    await page.click('#bookSearch');
    const mark=page.locator('#bookResults mark').first();
    assert.match(await mark.innerText(),/фаэтон/i);
    await page.check('#exactPhrase');
    await page.locator('#searchStatus').filter({hasText:'Ничего не найдено'}).waitFor();
    await page.uncheck('#exactPhrase');
    await mark.click();
    await page.locator('#readerContent mark').filter({hasText:/фаэтон/i}).first().waitFor();
    await page.click('#toShelf');
    await tab('home');
    await input.fill('Фаетон');
    await page.locator('#globalResults [data-type=book] .search-hit').first().waitFor();
  }
  assert.deepEqual(errors,[]);
  console.log('Name variants OK');
}
(async()=>{
  const browser=await chromium.launch();
  try{await check(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
