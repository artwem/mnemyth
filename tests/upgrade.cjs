'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const {release,serve,failUpdate}=require('./pwa-server.cjs');
const {profile,bookHashes}=require('./profile.cjs');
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
  await page.evaluate(async version=>{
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
      if(version==='1.8'){
        // v3 allowed repeats in both star lists, and the same fact in different collections.
        data.favorites.push('zeus');
        data.learning.stars=[...keys,keys[0]];
        data.collections.push({name:'Источники',facts:[keys[2],keys[1]]});
      }
      backupChanges({version:3,...data});
    });
    store.close();
    localStorage.setItem('mnem-recent','["zeus","athena"]');
    localStorage.setItem('fry-atlas-v4-audit','1');
    if(version==='1.8')Object.assign(localStorage,{
      'mnem-tree':'kin','mnem-directory-view':'list','mnem-contrast':'high',
      'mnem-density':'compact','mnem-motion':'off','mnem-ornament':'off',
      'mnem-reader-typeface':'sans','mnem-reader-leading':'2','mnem-reader-measure':'46'
    });
  },version);
  const data=await profile(page);
  assert.equal(Object.keys(data.learning.reviews).length,1);
  const [answer]=Object.values(data.learning.reviews);
  assert.equal(answer.history.length,1);
  assert(Number.isFinite(answer.due)&&Number.isInteger(answer.stage));
  assert.equal(data.bookmarks.length,4);
  return data;
}

async function upgrade(version,baseline){
  let current=published(baseline);
  const next=release('');
  assert.notEqual(current.cache,next.cache);
  const server=serve(()=>current);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mnemyth-upgrade-'));
  const errors=[];
  let context;
  async function launch(offline){
    context=await chromium.launchPersistentContext(dir,{offline,viewport:{width:375,height:670},colorScheme:'light'});
    context.setDefaultTimeout(20000);
    context.on('weberror',e=>errors.push(e.error().message));
    return context.pages()[0];
  }
  try{
    await new Promise(resolve=>server.listen(0,'localhost',resolve));
    const url='http://localhost:'+server.address().port+'/';
    const page=await launch(false);
    await page.goto(url);
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    assert.deepEqual(await page.evaluate(()=>caches.keys()),[current.cache]);
    const before=await seed(page,version);
    const local=await page.evaluate(()=>({...localStorage}));
    // Derive expectations from the installed release, independently of the migration code.
    const facts=keys=>keys.map(key=>({type:'fact',key}));
    const unique=keys=>[...new Set(keys)];
    const favorites=unique(before.favorites),stars=unique(before.learning.stars);
    const expected={...before,favorites,learning:{...before.learning,stars},
      saved:[...favorites.map(key=>({type:'person',key})),...facts(stars)],
      collections:before.collections.map(group=>({...group,items:facts(group.facts)}))};
    const hashes=await bookHashes(page);
    async function checkUpgrade(tab){
      await tab.waitForFunction(()=>window.mnemTab);
      assert.deepEqual(await tab.evaluate(()=>caches.keys()),[next.cache]);
      assert.deepEqual(await profile(tab),expected);
      assert.deepEqual(await tab.evaluate(()=>({...localStorage})),local);
      if(version==='1.8'){
        for(const field of ['contrast','density','motion','ornament']){
          assert.equal(await tab.getAttribute('html','data-'+field),local['mnem-'+field]);
        }
      }
      assert.deepEqual(await bookHashes(tab),hashes);
    }
    console.log(version+' installed, four exact EPUBs and populated profile OK');
    current=next;
    await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
    await page.waitForSelector('header #moreMenu');
    await checkUpgrade(page);
    await context.close();
    let tab=await launch(true);
    assert((await tab.goto(url)).fromServiceWorker());
    await checkUpgrade(tab);
    if(version==='1.8'){
      // Attempt another update with all four books, restrictions and progress still in place.
      await context.setOffline(false);
      await tab.waitForFunction(()=>navigator.onLine);
      await tab.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
      current=release('broken');
      await failUpdate(tab,current);
      await checkUpgrade(tab);
      await context.close();
      tab=await launch(true);
      assert((await tab.goto(url+'index.html?offline=1')).fromServiceWorker());
      await checkUpgrade(tab);
      console.log('HTTP 503, offline restart, protected profile and four EPUB hashes OK');
    }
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
    assert.equal(await tab.evaluate(()=>readerNavigation.snapshot().place.file),before.positions.k.file);
    assert.equal(await tab.locator('#readerContent').evaluate(e=>getComputedStyle(e).fontSize),'23px');
    if(version==='1.8'){
      for(const field of ['typeface','leading','measure']){
        assert.equal(await tab.inputValue('#'+field),local['mnem-reader-'+field]);
      }
    }
    await tab.goBack();
    await mark.and(tab.locator(':focus')).waitFor();
    assert.deepEqual((await profile(tab)).bookmarks,before.bookmarks);
    assert.deepEqual(errors,[]);
    console.log('Upgrade, offline restart, EPUB bytes, v4 export and return from protected bookmark OK');
  }finally{
    await context?.close();
    server.close();
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
  }
}
async function main(){
  await upgrade('1.0','96916c3212d08f000bfe2d12e64387fbf1ff64c9');
  await upgrade('1.8','826437d43b50aa14b1a2694d68222f4ecf56fdb4');
}
main().catch(error=>{console.error(error);process.exitCode=1});
