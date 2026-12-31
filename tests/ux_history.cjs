'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');

async function check(browser,width,colorScheme,partial){
  const page=await browser.newPage({offline:true,colorScheme,reducedMotion:'reduce',viewport:{width,height:670}});
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const ready=async()=>{
    await page.waitForFunction(()=>window.mnemTab);
    await page.evaluate(()=>document.documentElement.style.fontSize='20px');
  };
  const click=s=>page.click(s);
  const history=async()=>{
    await click('header [data-tab=favorites]');
    await click('[data-saved=history]');
  };
  const reload=async()=>{await page.reload();await ready()};
  const types=()=>page.locator('[data-history-type]').evaluateAll(nodes=>nodes.map(b=>b.dataset.historyType));
  const fit=()=>page.evaluate(()=>['body','#favList','#v-favorites','#historyClear','#historyToggle'].every(id=>{
    const el=document.querySelector(id);
    return el.scrollWidth<=el.clientWidth+1;
  }));
  await page.clock.setFixedTime(new Date(2026,6,12,12));
  await page.goto(pathToFileURL('index.html').href);
  await ready();
  await page.evaluate(async partial=>{
    const store=await userStorage.open();
    await store.update(data=>{
      data.learning={stars:[],seen:['k110a'],factViews:{k110a:{at:new Date(2026,6,10,23).getTime(),count:3}},
        done:partial?['k:ch1-26.xhtml:id110']:[],reviews:{},safe:false};
      for(const item of [{type:'person',key:'athena'},{type:'fact',key:'k110a'}]){
        materials.toggle(data,item,true);
        materials.toggle(data,item,true,'Пара');
      }
    });
    store.close();
    localStorage.setItem('mnem-recent','["athena"]');
    window.trackVisit('episode','achilles-armor','achilles-armor-t');
  },partial);
  await page.clock.setFixedTime(new Date(2026,6,13,12));
  await page.evaluate(()=>window.trackVisit('place','Абдера'));
  await reload();
  const original=await profile(page);
  await page.locator('#allHistory').press('Enter');
  await page.waitForSelector('#historyToggle');
  assert.deepEqual(await types(),['place','episode','fact','person']);
  assert.deepEqual(await page.locator('#favList h3').allTextContents(),['13 июля 2026 г.','12 июля 2026 г.','10 июля 2026 г.','Без даты']);
  assert(await fit());
  const athena='#visit-person-athena';
  await page.locator(athena).focus();
  const scroll=await page.evaluate(()=>scrollY);
  await page.keyboard.press('Enter');
  await page.locator('#goBack').press('Enter');
  await page.waitForSelector(athena+':focus');
  assert.equal(await page.evaluate(()=>scrollY),scroll);
  await click(athena+'+button');
  assert(!await page.isVisible(athena));
  await page.locator('.saved-notice button').first().press('Enter');
  await page.waitForSelector(athena+':focus');
  // Fail the second local write after detaching fact views from learning.
  await page.evaluate(()=>{
    const save=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==='mnem-visits'){
        Storage.prototype.setItem=save;
        throw new DOMException('Full','QuotaExceededError');
      }
      save.call(this,key,value);
    };
  });
  page.once('dialog',d=>d.accept());
  await click('#historyClear');
  await page.waitForSelector('#favList [role=alert]');
  assert.equal(await page.evaluate(()=>localStorage.getItem('mnem-history-facts')),null);
  await click('[data-history-type=fact]+button');
  await reload();
  await history();
  assert.deepEqual(await types(),['person','place','episode']);
  await click('#historyToggle');
  await reload();
  assert(!await page.isVisible('#homeRecent'));
  assert.deepEqual(await profile(page),original);
  const markFact=async count=>{
    await click('header [data-tab=favorites]');
    await click('#favList .saved-item');
    await click('[data-fact=k110a] .mark-view');
    await page.waitForSelector('.mark-view:has-text("Просмотр учтён")');
    const at=await page.evaluate(()=>Date.now());
    original.learning.factViews.k110a={at,count};
    assert.deepEqual(await profile(page),original);
    await click('#v-facts button:has-text("Вернуться")');
    await page.waitForSelector('[data-saved=stars][aria-pressed=true]');
  };
  await markFact(4);
  await page.evaluate(()=>{
    window.trackRecent('zeus');
    window.trackVisit('episode','achilles-armor','achilles-armor-k');
    window.trackVisit('place','Итака');
  });
  await history();
  assert.equal(await page.innerText('#historyToggle'),'Включить историю');
  assert.deepEqual(await types(),['person','place','episode']);
  assert(!await page.isVisible('#visit-person-zeus'));
  assert((await page.innerText('[data-history-type=place]'))==='Абдера');
  await click('#historyToggle');
  await markFact(5);
  await reload();
  assert(await page.isVisible('#homeRecent'));
  assert.deepEqual(await profile(page),original);
  if(width===375){
    for(const scope of ['','m','h','k','t']){
      if(scope)await menu.selectBook(page,scope);
      for(const mode of ['all','names','read']){
        await click('#moreMenu');
        await page.selectOption('#contextVisibility',mode);
        await page.waitForSelector('#sections',{state:'hidden'});
        await history();
        const person=await page.evaluate(()=>directory.candidates().some(p=>p.id==='athena'));
        const allowed=[person&&'person',(!scope||scope==='k')&&(mode==='all'||mode==='read'&&partial)&&'fact',
          ['','h','k'].includes(scope)&&mode==='all'&&'place',(!scope||scope==='t')&&mode==='all'&&'episode'];
        assert.deepEqual((await types()).sort(),allowed.filter(Boolean).sort(),[scope,mode,partial].join('/'));
        if(mode!=='all')assert.equal(await page.locator('#favList [data-art]').count(),0);
      }
    }
  }
  await history();
  const before=await profile(page);
  const backup=()=>page.evaluate(async()=>{
    const store=await userStorage.open();
    const copy=await store.backup();
    store.close();
    return {valid:userStorage.validLocal(copy.local),local:copy.local};
  });
  const state=await backup();
  assert(state.valid);
  assert.equal(state.local['mnem-history-enabled'],'1');
  assert.equal(JSON.parse(state.local['mnem-history-facts']).length,1);
  page.once('dialog',d=>d.dismiss());
  await click('#historyClear');
  assert.deepEqual(await backup(),state);
  page.once('dialog',d=>d.accept());
  await click('#historyClear');
  assert.deepEqual(await profile(page),before);
  await reload();
  assert(!await page.isVisible('#homeRecent'));
  await history();
  assert.deepEqual(await types(),[]);
  const after=await backup();
  for(const key of ['mnem-history-facts','mnem-recent','mnem-visits'])assert.equal(after.local[key],'[]');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('History OK',width,colorScheme,partial);
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [375,320,430])for(const theme of ['light','dark'])await check(browser,width,theme,theme==='dark');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
