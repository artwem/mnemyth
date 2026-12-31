'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');
const url=pathToFileURL('index.html').href;

(async()=>{
  const browser=await chromium.launch();
  const errors=[];
  try{
    async function fresh(){
      const page=await browser.newPage({offline:true,viewport:{width:375,height:670},reducedMotion:'reduce'});
      page.setDefaultTimeout(5000);
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
      await page.goto(url);
      await page.waitForFunction(()=>window.mnemTab);
      return page;
    }
    const study=(p,label)=>p.locator('#v-study').getByRole('button',{name:label,exact:true}).click();
    const snapshot=p=>p.evaluate(async()=>{
      const store=await userStorage.open();
      try{return JSON.parse(JSON.stringify(await store.backup()))}finally{store.close()}
    });
    const a=await fresh();
    await a.evaluate(async()=>{
      const store=await userStorage.open();
      const position={b:'k',file:'chapter.xhtml',p:5,anchor:'start',offset:0.25};
      await store.update(data=>{
        data.positions.k=position;
        data.lastBook='k';
        data.bookmarks.push({...position,label:'Начало'});
        data.theme='light';
        for(const name of ['Первая','Вторая']){
          materials.toggle(data,{type:'person',key:'athena'},true,name);
          materials.toggle(data,{type:'fact',key:catalog.facts[0].key},true,name);
        }
        materials.toggle(data,{type:'person',key:'athena'},true);
      });
      store.close();
      window.trackRecent('athena');
      for(const [key,value] of Object.entries({'reader-leading':'2',contrast:'high',density:'compact',tree:'kin',
        'directory-view':'list',motion:'off',ornament:'off',olympus:'true','reader-measure':'46','reader-typeface':'sans'}))
        userStorage.local.setItem('mnem-'+key,value);
    });
    await menu(a,'study');
    await a.locator('#v-study').getByLabel('Тематика').selectOption('Римские имена');
    await study(a,'Начать · 5');
    await study(a,'Показать ответ');
    await study(a,'Забыл');
    await a.getByText('Дальше →').waitFor();
    await study(a,'Отложить');
    await a.evaluate(()=>{
      userStorage.local.setItem('mnem-history-enabled','0');
      userStorage.local.setItem('mnem-history-facts','[{"key":"k110a","at":123}]');
    });
    await menu(a,'settings','data');
    const [download]=await Promise.all([a.waitForEvent('download'),a.click('.backup button')]);
    const copy=JSON.parse(await fs.readFile(await download.path(),'utf8'));
    assert.deepEqual(copy,await snapshot(a));
    assert.equal(copy.practice.result,false);
    // A continuous round selected from a story also carries two filter sets.
    const continuous=await a.evaluate(async()=>{
      const store=await userStorage.open();
      try{
        await store.update((data,row)=>{
          const r=row.practice;
          r.settings.limit=Infinity;
          r.settings.focus={key:'tasks',label:'Сюжет',value:new Set([r.key,...r.queue])};
          r.settings.excluded=new Set(['list']);
        });
        const json=JSON.parse(JSON.stringify(await store.backup()));
        const {practice:r}=backupChanges(json);
        return [r.settings.limit===Infinity,r.settings.focus.value.has(r.key),
          r.settings.excluded.has('list'),r.selection.has(r.key)];
      }finally{store.close()}
    });
    assert.deepEqual(continuous,[true,true,true,true]);
    const b=await fresh();
    await menu(b,'settings','data');
    const before=await snapshot(b);
    const upload=data=>b.locator('.backup input').setInputFiles({
      name:'profile.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
    });
    for(const corrupt of [
      d=>d.local['mnem-visits']='[null]',
      d=>d.local['mnem-history-enabled']='false',
      d=>d.local['mnem-history-facts']='[{"key":"k110a"}]',
      d=>d.local.foreign='bad',
      d=>d.local['mnem-size']='999',
      d=>d.learning.intro='false',
      d=>d.practice.settings.excluded={},
      d=>d.practice.answers=[],
      d=>d.practice.queue[0]='absent',
      d=>d.practice.order[0]='absent',
      d=>d.practice.queue.push(d.practice.key),
      d=>d.collections[0].items.push(d.collections[0].items[0]),
      d=>d.saved=[]
    ]){
      const broken=structuredClone(copy);
      corrupt(broken);
      await b.locator('.backup [role=status]').evaluateAll(nodes=>nodes.forEach(n=>n.textContent=''));
      await upload(broken);
      await b.getByText(/Не удалось восстановить/).waitFor();
      assert.deepEqual(await snapshot(b),before);
    }
    b.once('dialog',d=>d.accept());
    await Promise.all([b.waitForEvent('load'),upload(copy)]);
    await b.waitForFunction(()=>window.mnemTab);
    assert.deepEqual(await snapshot(b),copy);
    assert.equal(await b.locator('html').getAttribute('data-contrast'),'high');
    assert.equal(await b.locator('#leading').inputValue(),'2');
    await menu(b,'study');
    await study(b,/^Продолжить/);
    await study(b,'Дальше →');
    await b.waitForSelector('#v-study:not([inert])');
    const next=await snapshot(b);
    assert.equal(next.practice.key,copy.practice.queue[0]);
    assert.deepEqual(next.learning,copy.learning);
    for(let i=2;i<=5;i++){
      if(i===2)await study(b,'Подсказка');
      await study(b,'Показать ответ');
      await study(b,'Вспомнил');
      await study(b,i===5?'Итоги':'Дальше →');
    }
    await b.waitForSelector('#v-study:not([inert])');
    const result=await snapshot(b);
    assert.equal(result.practice,null);
    assert.deepEqual(Object.values(result.learning.reviews).map(r=>r.history.length),[1,1,1,1,1]);
    await study(b,'Повторить ошибки · 1');
    await study(b,'Показать ответ');
    await study(b,'Вспомнил');
    await study(b,'Итоги');
    await b.waitForSelector('#v-study:not([inert])');
    const corrected=await snapshot(b);
    assert.equal(corrected.learning.reviews[copy.practice.key].history.length,2);
    assert.deepEqual(errors,[]);
    console.log('Offline v4 transfer, corruption checks, resume, five answers and reinforcement OK');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
