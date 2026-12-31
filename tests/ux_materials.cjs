'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');
const materials=require('../src/materials.js');

const person={type:'person',key:'athena'},fact={type:'fact',key:'k110a'};
const kun={type:'episode',key:'achilles-armor',version:'achilles-armor-k'};
const fry={...kun,version:'achilles-armor-t'};
const place={type:'place',key:'Абдера'},plot={type:'plot',key:'trojan-war'};
const groups={'Первая':[fact,fry,place],'Вторая':[person,plot,fry,kun],
  'Версия К':[kun],'Версия Т':[fry],'Город':[place]};

function migration(){
  const old={favorites:['same','same'],learning:{stars:['same','same']},collections:[{name:'Две',facts:['same','same']}]};
  materials.migrate(old);
  assert(materials.valid(old));
  assert.deepEqual(old.saved,[{type:'person',key:'same'},{type:'fact',key:'same'}]);
  assert.deepEqual(old.collections[0].items,old.saved.slice(1));
  for(const item of [person,plot,kun,fry,place]){
    materials.toggle(old,item,true,'Две');
    materials.toggle(old,item,true);
  }
  const before=structuredClone(old);
  materials.migrate(old);
  assert.deepEqual(old,before);
  assert(materials.valid(old));
  for(const bad of [person,{...person,version:'m'},null,{...place,type:'bookmark'},{}]){
    assert(!materials.valid({...old,saved:[...old.saved,bad]}));
  }
  assert(!materials.valid({...old,favorites:[]}));
  materials.toggle(old,{type:'fact',key:'same'},false,'Две');
  assert.deepEqual(old.collections[0].items,[person,plot,kun,fry,place]);
}

async function check(browser,partial){
  const page=await browser.newPage({offline:true,colorScheme:partial?'dark':'light',reducedMotion:'reduce',
    viewport:{width:partial?320:375,height:670}});
  page.setDefaultTimeout(4000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const ready=()=>page.waitForFunction(()=>window.mnemTab);
  await page.goto(pathToFileURL('index.html').href);
  await ready();
  await page.evaluate(async({groups,partial})=>{
    const store=await userStorage.open();
    await store.update(data=>{
      data.learning={stars:[],reviews:{},done:partial?['k:ch1-26.xhtml:id110']:[],seen:[],safe:false};
      for(const [name,items] of Object.entries(groups))for(const item of items){
        materials.toggle(data,item,true,name);
        materials.toggle(data,item,true,name);
        materials.toggle(data,item,true);
      }
    });
    store.close();
  },{groups,partial});
  await page.reload();
  await ready();
  const original=await profile(page);
  assert(materials.valid(original));
  assert.deepEqual(original.collections.map(c=>c.items),Object.values(groups));
  const saved=async()=>{
    await page.click('header [data-tab=favorites]');
    await page.click('[data-saved=collections]');
  };
  await saved();
  const second=page.locator('#favList details').filter({hasText:'Вторая'});
  await second.locator('summary').press('Enter');
  const hero=second.locator('button').filter({hasText:'Персонаж'});
  await hero.press('Enter');
  await page.locator('#goBack').press('Enter');
  await hero.waitFor();
  await page.waitForFunction(()=>document.activeElement?.textContent.startsWith('Персонаж'));
  await second.locator('button').filter({hasText:'Событие'}).first().press('Enter');
  await page.locator('dialog.episode[open]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('dialog.episode').waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.activeElement?.textContent.startsWith('Событие'));
  for(const scope of ['','m','h','k','t']){
    if(scope)await menu.selectBook(page,scope);
    for(const mode of ['all','names','read']){
      await page.click('#moreMenu');
      await page.selectOption('#contextVisibility',mode);
      await page.waitForSelector('#sections',{state:'hidden'});
      await saved();
      const k=(!scope||scope==='k')&&(mode==='all'||mode==='read'&&partial);
      const t=(!scope||scope==='t')&&mode==='all';
      const city=['','h','k'].includes(scope)&&mode==='all';
      const athena=await page.evaluate(()=>directory.candidates().some(p=>p.id==='athena'));
      const expected=[+k+t+city,+athena+(k||t)+k+t,+k,+t,+city];
      const labels=await page.locator('#favList>details>summary,#favList>button').allTextContents();
      assert.deepEqual(labels.filter(t=>!t.startsWith('Все коллекции')),Object.keys(groups).flatMap((name,i)=>
        expected[i]?[name+' · '+expected[i]]:[]),[scope,mode,partial].join('/'));
      await page.click('[data-saved=stars]');
      assert.equal(await page.locator('#favList .saved-person').count(),+athena);
      assert.equal(await page.locator('#favList .saved-item').count(),+k+t+city+k+(k||t));
      assert.equal(await page.locator('#favList .saved-item').filter({hasText:'Спор за доспехи'}).count(),+k+t);
      await menu(page,'study');
      const select=page.locator('#v-study').getByLabel('Содержание');
      const options=await select.locator('option').allTextContents();
      for(const [label,count] of [['Версия К',+k],['Версия Т',t?3:0],['Город',city?(scope==='h'?3:scope==='k'?1:4):0]]){
        assert.equal(options.includes(label),!!count,[scope,mode,label].join('/'));
        if(!count)continue;
        await select.selectOption('collection:'+label);
        assert.equal(await page.textContent('#v-study [aria-live]'),'Доступно вопросов · '+count);
      }
    }
  }
  const latest=await profile(page);
  assert.deepEqual(latest.saved,original.saved);
  assert.deepEqual(latest.collections,original.collections);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  migration();
  const browser=await chromium.launch();
  try{
    for(const partial of [false,true])await check(browser,partial);
    console.log('Mixed collections, keyboard return, offline access and related questions OK');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
