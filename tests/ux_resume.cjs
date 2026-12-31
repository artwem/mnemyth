'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');
const {profile,failOnce}=require('./profile.cjs');

(async()=>{
  const browser=await chromium.launch();
  try{
    const context=await browser.newContext({offline:true,viewport:{width:375,height:670},reducedMotion:'reduce'});
    context.setDefaultTimeout(5000);
    const errors=[];
    context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
    const a=await context.newPage(),b=await context.newPage();
    const study=p=>p.locator('#v-study');
    const press=(p,name)=>study(p).getByRole('button',{name,exact:true}).click();
    const ready=p=>p.waitForSelector('#v-study:not([inert])');
    const enter=async p=>{
      await p.goto(pathToFileURL('index.html').href);
      await p.waitForFunction(()=>window.mnemTab);
      await menu(p,'study');
    };
    const resume=async p=>{await enter(p);await press(p,/^Продолжить/)};
    const draft=p=>p.evaluate(async()=>{
      const store=await userStorage.open();
      try{return store.practice}finally{store.close()}
    });
    const reviews=async()=>Object.values((await profile(a)).learning?.reviews||{});
    await enter(a);
    await study(a).getByLabel('Тематика').selectOption('Римские имена');
    await press(a,'Начать · 5');
    await ready(a);
    assert(await a.locator('header').isHidden());
    assert.match(await study(a).innerText(),/Подсказка или показ вариантов/);
    await press(a,'Показать ответ');
    await ready(a);
    assert.equal(await study(a).locator('[data-art]').count(),0);
    const initial=await draft(a);
    // Keep a pending answer in a tab that has not received the restore notification.
    const late=await context.newPage();
    await late.addInitScript(()=>{
      window.BroadcastChannel=class extends BroadcastChannel{
        constructor(name){
          super(name);
          if(name==='MNEMYTH-user')this.addEventListener('message',e=>e.stopImmediatePropagation());
        }
      };
    });
    await resume(late);
    // Abort after IndexedDB accepted the put, before the transaction commits.
    await late.evaluate(()=>{
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(...args){
        const request=put.apply(this,args);
        if(this.name==='profile'){
          IDBObjectStore.prototype.put=put;
          request.addEventListener('success',()=>this.transaction.abort());
        }
        return request;
      };
    });
    await press(late,'Забыл');
    await study(late).getByRole('alert').waitFor();
    assert.deepEqual(await draft(a),initial);
    assert.deepEqual(await reviews(),[]);
    // Same question and token. Only the profile generation distinguishes this copy.
    await a.evaluate(async()=>{
      const store=await userStorage.open();
      try{await store.restore(backupChanges(JSON.parse(JSON.stringify(await store.backup()))))}
      finally{store.close()}
    });
    await a.locator('#reloadRequired').waitFor();
    await press(late,'Повторить запись');
    await late.locator('#reloadRequired').waitFor();
    assert.deepEqual(await draft(a),initial);
    assert.deepEqual(await reviews(),[]);
    await late.close();
    await resume(a);
    await resume(b);
    await failOnce(a,'put');
    await press(a,'Вспомнил');
    await study(a).getByRole('alert').waitFor();
    assert.deepEqual(await reviews(),[]);
    assert.deepEqual(await draft(a),initial);
    // Both tabs refer to the same revealed question. Only one transaction may win.
    await Promise.all([press(a,'Повторить запись'),press(b,'Вспомнил')]);
    await Promise.all([a,b].map(p=>study(p).getByText(/другой вкладке|^Верно$/).first().waitFor()));
    const [first]=await reviews();
    assert.equal(first.history.length,1);
    assert.equal(first.stage,1);
    assert.equal((await reviews()).length,1);
    await resume(a);
    assert.deepEqual(await reviews(),[first]);
    assert.equal((await draft(a)).answers.length,1);
    assert.deepEqual((await draft(a)).queue,initial.queue);
    await press(a,'Я угадал');
    await study(a).getByText('Ступень не повышена.').waitFor();
    await resume(a);
    assert.equal(await study(a).getByText('Я угадал').count(),0);
    const [guess]=await reviews();
    assert.equal(guess.stage,0);
    assert.deepEqual(guess.history,[[first.history[0][0],true,true]]);
    await press(a,'Дальше →');
    await ready(a);
    assert.equal((await draft(a)).key,initial.queue[0]);
    assert.doesNotMatch(await study(a).innerText(),/Подсказка или показ вариантов/);
    await press(a,'Подсказка');
    await press(a,'Показать варианты');
    await ready(a);
    const options=await study(a).locator('.learn-answer').allTextContents();
    assert(options.length>1);
    await resume(a);
    assert.deepEqual(await study(a).locator('.learn-answer').allTextContents(),options);
    await study(a).locator('.learn-answer').first().click();
    await study(a).getByText('Дальше →').waitFor();
    const saved=await reviews();
    assert.equal(saved[1].history[0][2],true);
    for(let i=3;i<=5;i++){
      await press(a,'Дальше →');
      await press(a,'Показать ответ');
      await press(a,'Забыл');
      await study(a).getByText('Стоит повторить').waitFor();
      await resume(a);
      assert.equal(await study(a).locator('progress').getAttribute('value'),String(i));
    }
    await press(a,'Итоги');
    await ready(a);
    assert.deepEqual((await reviews()).map(r=>r.history.length),[1,1,1,1,1]);
    await enter(a);
    assert.equal(await study(a).getByText(/^Продолжить/).count(),0);
    await press(a,'Начать · 5');
    await press(a,'Выйти');
    await press(a,'Начать заново · 5');
    await ready(a);
    assert.equal(await study(a).locator('progress').getAttribute('value'),'0');
    assert.deepEqual((await reviews()).map(r=>r.history.length),[1,1,1,1,1]);
    await press(a,'Завершить');
    await study(a).locator('.advanced summary').click();
    await study(a).getByLabel('Формат',{exact:true}).selectOption('order');
    await press(a,/^Начать ·/);
    const option=study(a).locator('.learn-answer').first();
    const picked=await option.innerText();
    await option.click();
    await ready(a);
    await resume(a);
    assert((await study(a).innerText()).includes('1 · '+picked));
    await press(a,'Отменить шаг');
    await ready(a);
    assert.equal(await option.innerText(),picked);
    assert.deepEqual(errors,[]);
    console.log('Offline resume, concurrent retry, guessed answer, options, five answers and restart OK');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
