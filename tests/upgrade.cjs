'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const {release,serve}=require('./pwa-server.cjs');
const {profile}=require('./profile.cjs');
const {assetPaths}=require('../tools/cache.cjs');

// Read the published app without a checkout or any changes to the working tree.
function published(baseline){
  const read=path=>execFileSync('git',['show',baseline+':'+path],{maxBuffer:32*1024*1024});
  const worker=read('sw.js');
  const source=worker.toString();
  const files=new Map([['sw.js',worker]]);
  for(const path of assetPaths(source))files.set(path,read(path));
  return {files,cache:source.match(/^const CACHE = '([^']+)';/)[1]};
}

async function bookHashes(page){
  return page.evaluate(async()=>{
    const db=await new Promise((resolve,reject)=>{
      const request=indexedDB.open('MNEMYTH-local');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    try{
      const books=db.transaction('books').objectStore('books');
      return await Promise.all(Object.keys(B).map(async key=>{
        const row=await new Promise((resolve,reject)=>{
          const request=books.get(key);
          request.onsuccess=()=>resolve(request.result);
          request.onerror=()=>reject(request.error);
        });
        if(!row?.exact)throw Error('Missing exact EPUB '+key);
        const hash=await crypto.subtle.digest('SHA-256',await row.blob.arrayBuffer());
        return [key,...new Uint8Array(hash)];
      }));
    }finally{db.close()}
  });
}

async function seed(page,version){
  async function section(tab){
    if(version==='1.8'){
      await page.click('#moreMenu');
      return page.click('#sections [data-tab='+tab+']');
    }
    await page.click((tab==='study'?'.primary-nav':'header')+' [data-tab='+tab+']');
  }
  await section('library');
  const names=fs.readdirSync('books');
  await page.setInputFiles('#importEPUB',['K','G','M','T'].map(k=>'books/'+names.find(n=>n.startsWith(k))));
  await page.waitForFunction(()=>document.querySelector('#bookList').innerText.split('Точные ссылки').length===5);
  await section('study');
  await page.selectOption('#v-study [aria-label="Тематика"]','Римские имена');
  await page.click('#v-study .primary');
  await page.getByRole('button',{name:'Показать варианты',exact:true}).click();
  await page.locator('.learn-answer').first().click();
  await page.waitForSelector('#v-study .primary:enabled');
  // Populate the rest through the old version's own storage API with coordinates from its bank.
  await page.evaluate(async()=>{
    const store=await userStorage.open();
    const facts=Object.keys(B).map(b=>catalog.facts.find(f=>f.book===b));
    await store.update(data=>{
      Object.assign(data,{favorites:['zeus','athena'],theme:'dark',font:23,links:false,lastBook:'k',bookScope:'k'});
      for(const {ref:{b,f,anchor,c,p}} of facts){
        const position={b,file:'OPS/'+f,anchor,p,chapter:c};
        data.positions[b]=position;
        data.bookmarks.unshift({...position,label:B[b]+' · '+c});
      }
      const keys=facts.map(f=>f.key);
      data.collections=[{name:'Возвращение',facts:keys}];
      Object.assign(data.learning,{safe:true,done:facts.flatMap(f=>f.chapters),stars:keys,seen:keys,
        factViews:{[keys[0]]:{count:2,at:1700000000000}}});
    });
    store.close();
    localStorage.setItem('mnem-recent','["zeus","athena"]');
    localStorage.setItem('fry-atlas-v4-audit','1');
  });
  const data=await profile(page);
  assert.equal(Object.keys(data.learning.reviews).length,1);
  assert.equal(data.bookmarks.length,4);
  return data;
}

async function upgrade(version,baseline){
  let current=published(baseline);
  const next=release('');
  assert.notEqual(current.cache,next.cache);
  const server=serve(()=>current);
  const browser=await chromium.launch();
  try{
    await new Promise(resolve=>server.listen(0,'localhost',resolve));
    const url='http://localhost:'+server.address().port+'/';
    const context=await browser.newContext({viewport:{width:375,height:670},colorScheme:'light'});
    context.setDefaultTimeout(20000);
    const errors=[];
    context.on('weberror',e=>errors.push(e.error().message));
    const page=await context.newPage();
    await page.goto(url);
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    assert.deepEqual(await page.evaluate(()=>caches.keys()),[current.cache]);
    const before=await seed(page,version);
    const local=await page.evaluate(()=>({...localStorage}));
    // Derive expectations from the installed release, independently of the migration code.
    const facts=keys=>keys.map(key=>({type:'fact',key}));
    const expected={...before,
      saved:[...before.favorites.map(key=>({type:'person',key})),...facts(before.learning.stars)],
      collections:before.collections.map(group=>({...group,items:facts(group.facts)}))};
    const hashes=await bookHashes(page);
    console.log(version+' installed, four exact EPUBs and populated profile OK');
    current=next;
    await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
    await page.waitForSelector('header #moreMenu');
    await page.waitForFunction(()=>window.mnemTab);
    assert.deepEqual(await page.evaluate(()=>caches.keys()),[next.cache]);
    assert.deepEqual(await profile(page),expected);
    await context.setOffline(true);
    const tab=await context.newPage();
    assert((await tab.goto(url)).fromServiceWorker());
    await tab.waitForFunction(()=>window.mnemTab);
    assert.deepEqual(await profile(tab),expected);
    assert.deepEqual(await bookHashes(tab),hashes);
    assert.equal(await tab.inputValue('#book'),'k');
    assert.match(await tab.innerText('#bookContext'),/Кун · По прочитанному/);
    assert(await tab.locator('#contextVisibility option[value=all]').evaluate(option=>option.disabled));
    assert.equal(await tab.getAttribute('html','data-theme'),'dark');
    assert.equal(await tab.getAttribute('#auditToggle','aria-checked'),'true');
    assert.deepEqual(await tab.evaluate(()=>JSON.parse(localStorage.getItem('mnem-recent'))),['zeus','athena']);
    await require('./menu.cjs')(tab,'settings','data');
    const [download]=await Promise.all([tab.waitForEvent('download'),tab.click('.backup button')]);
    assert.deepEqual(JSON.parse(fs.readFileSync(await download.path(),'utf8')),{version:4,...expected,local,practice:null});
    await tab.click('#closeOptions');
    await tab.click('header [data-tab=favorites]');
    await tab.click('[data-saved=collections]');
    assert.match(await tab.innerText('#favList'),/Возвращение · 1/);
    const group=tab.locator('#favList').getByText('Возвращение · 1',{exact:true});
    await group.click();
    const card=tab.locator('#v-facts [data-fact]');
    await card.waitFor();
    assert.equal(await card.count(),1);
    const key=await card.getAttribute('data-fact');
    assert(before.collections[0].facts.includes(key));
    assert(await tab.evaluate(key=>catalog.facts.find(f=>f.key===key).book==='k',key));
    await tab.locator('#v-facts').getByText('Удивить меня',{exact:true}).click();
    await tab.locator('#v-facts').getByText('Удивить меня · 1 из 1').waitFor();
    assert.equal(await card.getAttribute('data-fact'),key);
    await tab.goBack();
    await tab.locator('#v-facts').getByText('Удивить меня',{exact:true}).and(tab.locator(':focus')).waitFor();
    await tab.goBack();
    await group.and(tab.locator(':focus')).waitFor();
    assert.deepEqual((await profile(tab)).collections,expected.collections);
    await tab.click('[data-saved=marks]');
    const mark=tab.locator('#favList .mnem-row button:first-child');
    assert.equal(await mark.count(),1);
    await mark.click();
    await tab.waitForSelector('#readerContent .target[data-para="'+before.positions.k.p+'"]');
    assert.equal(await tab.locator('#readerContent').evaluate(e=>getComputedStyle(e).fontSize),'23px');
    assert.deepEqual(errors,[]);
    console.log('Upgrade, offline profile, EPUB bytes, v4 export and protected bookmark OK');
  }finally{await browser.close();server.close()}
}
async function main(){
  await upgrade('1.0','96916c3212d08f000bfe2d12e64387fbf1ff64c9');
  await upgrade('1.8','826437d43b50aa14b1a2694d68222f4ecf56fdb4');
}
main().catch(error=>{console.error(error);process.exitCode=1});
