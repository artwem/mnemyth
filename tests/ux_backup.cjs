'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {bookHashes,failOnce}=require('./profile.cjs');
const menu=require('./menu.cjs');
const url=pathToFileURL('index.html').href;
const withBooks=process.argv.includes('--books');

async function addBooks(page,prefixes){
  const files=await fs.readdir('books');
  await menu(page,'library');
  await page.setInputFiles('#importEPUB',prefixes.map(prefix=>'books/'+files.find(name=>name.startsWith(prefix))));
  await page.waitForFunction(count=>document.querySelector('#bookList').innerText.split('Точные ссылки').length===count+1,prefixes.length);
}

async function download(page){
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('.backup button')]);
  return JSON.parse(await fs.readFile(await file.path(),'utf8'));
}

(async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mnemyth-backup-'));
  let context;
  const errors=[];
  try{
    async function launch(profile){
      await context?.close();
      context=await chromium.launchPersistentContext(path.join(dir,profile),{
        offline:true,viewport:{width:375,height:670},reducedMotion:'reduce'
      });
      const page=context.pages()[0];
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
    const a=await launch('sender');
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
        materials.toggle(data,{type:'fact',key:catalog.facts[0].key},true);
        materials.toggle(data,{type:'place',key:'Итака'},true);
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
    const copy=await download(a);
    assert.deepEqual(copy,await snapshot(a));
    assert.equal(copy.practice.result,false);
    if(withBooks){
      await a.click('#closeOptions');
      await addBooks(a,['K']);
      await menu(a,'settings','data');
      assert.deepEqual(await download(a),copy);
    }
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
    let b=await launch('receiver');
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
    async function restore(data,expected){
      b.once('dialog',d=>d.accept());
      await Promise.all([b.waitForEvent('load'),upload(data)]);
      await b.waitForFunction(()=>window.mnemTab);
      await menu(b,'settings','data');
      assert.deepEqual(await download(b),expected);
    }
    await restore(copy,copy);
    assert.deepEqual(await bookHashes(b,[]),[]);
    assert.equal(await b.locator('html').getAttribute('data-contrast'),'high');
    assert.equal(await b.locator('#leading').inputValue(),'2');
    await b.click('#closeOptions');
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
    // Keep a different library and settings on the receiving device.
    if(withBooks)await addBooks(b,['K','G','M','T']);
    const library=()=>bookHashes(b,withBooks?undefined:[]);
    const hashes=await library();
    await b.evaluate(()=>userStorage.local.setItem('mnem-contrast','normal'));
    const original=await snapshot(b);
    await menu(b,'settings','data');
    async function unchanged(){
      b=await launch('receiver');
      await menu(b,'settings','data');
      assert.deepEqual(await download(b),original);
      assert.deepEqual(await library(),hashes);
    }
    const cancel=b.waitForEvent('dialog').then(async d=>{
      await d.dismiss();
      const [current,incoming,note]=d.message().split('\n');
      assert.equal(current,'Сейчас — звёзд 3, коллекций 2, вопросов с ответами 5, позиций 1, закладок 1, история есть, занятие нет');
      assert.equal(incoming,'Копия v4 — звёзд 3, коллекций 2, вопросов с ответами 1, позиций 1, закладок 1, история есть, занятие есть');
      assert.match(note,/без объединения.*EPUB останутся.*Создать резервную копию/);
    });
    await Promise.all([cancel,upload(copy)]);
    await unchanged();
    await b.locator('.backup input').setInputFiles({
      name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{"version":4,')
    });
    await b.getByText(/Не удалось восстановить/).waitFor();
    await unchanged();
    await failOnce(b,'put','practice');
    b.once('dialog',d=>d.accept());
    await upload(copy);
    await b.getByText(/Не удалось восстановить/).waitFor();
    await unchanged();
    await restore(copy,copy);
    assert.deepEqual(await library(),hashes);

    // Every partial import starts with the same active round and mixed collections.
    const position={b:'m',file:'OPS/page.xhtml',anchor:'',p:1};
    const v1={version:1,favorites:['zeus'],positions:{m:position},bookmarks:[{...position,label:'Маяк'}]};
    const {key,chapters}=await b.evaluate(()=>catalog.facts.find(f=>f.book==='m'));
    assert(!copy.learning.stars.includes(key));
    const v2={...v1,version:2,theme:'dark',font:23,links:false,bookScope:'m',
      learning:{safe:true,done:chapters,seen:[key],stars:[key],reviews:{}}};
    const v3={...v2,version:3,lastBook:'m',collections:[{name:'Перенос',facts:[key]}]};
    for(const legacy of [v1,v2,v3]){
      const expected={...copy,...legacy,version:4,saved:[{type:'person',key:'zeus'},...copy.saved.slice(1)]};
      if(legacy.version>=2){
        expected.practice=null;
        expected.saved[1]={type:'fact',key};
      }
      if(legacy.version===3)expected.collections=[{...v3.collections[0],items:[expected.saved[1]]}];
      await restore(legacy,expected);
      assert.deepEqual(await library(),hashes);
      if(legacy.version<3)await restore(copy,copy);
    }
    assert.deepEqual(errors,[]);
    console.log('Offline v1–v4 restore, cancellation, corruption, write retry, resume and reinforcement OK, EPUBs:',hashes.length);
  }finally{
    await context?.close();
    await fs.rm(dir,{recursive:true,force:true,maxRetries:3});
  }
})().catch(error=>{console.error(error);process.exitCode=1});
