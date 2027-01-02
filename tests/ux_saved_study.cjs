'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');

async function check(browser,partial){
  const page=await browser.newPage({offline:true,colorScheme:partial?'dark':'light',reducedMotion:'reduce',
    viewport:{width:partial?320:375,height:670}});
  const errors=[];
  page.setDefaultTimeout(5000);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(async partial=>{
    const store=await userStorage.open();
    try{
      await store.update(data=>{
        data.learning={stars:[],done:partial?['k:ch1-26.xhtml:id110']:[],reviews:{},safe:false,seen:[]};
        const event={type:'episode',key:'achilles-armor'};
        // The Kun detail and the Kun event share the same question.
        for(const item of [{type:'fact',key:'k110a'},{...event,version:'achilles-armor-k'},
          {...event,version:'achilles-armor-t'}]){
          materials.toggle(data,item,true);
          materials.toggle(data,item,true,'Доспехи');
        }
      });
    }finally{store.close()}
  },partial);
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  if(partial)await page.addStyleTag({content:'html{font-size:20px!important}'});
  const before=await profile(page);
  const study=page.locator('#v-study'),saved=page.locator('#v-favorites');
  const favorites=saved.getByRole('button',{name:'Повторить избранное',exact:true});
  const group=saved.locator('details[data-collection="Доспехи"]');
  const collection=group.getByRole('button',{name:'Тренироваться по коллекции',exact:true});
  await menu(page,'study');
  await study.getByLabel('Режим',{exact:true}).selectOption('Ошибки');
  await page.click('header [data-tab=favorites]');
  for(const scope of ['','k','t','h','m']){
    if(scope)await menu.selectBook(page,scope);
    for(const mode of ['all','names','read']){
      if(await page.inputValue('#contextVisibility')!==mode){
        await page.click('#moreMenu');
        await page.selectOption('#contextVisibility',mode);
        await page.waitForSelector('#sections',{state:'hidden'});
      }
      const k=(!scope||scope==='k')&&(mode==='all'||mode==='read'&&partial);
      const t=(!scope||scope==='t')&&mode==='all';
      const expected=[];
      if(k)expected.push('q-k110a-v2');
      if(k&&mode==='all')expected.push('xK4k'); // Requires the preceding chapter too.
      if(t)expected.push('old:t:odysseus:armor','q-t61a','q-t61b');
      if(k&&t)expected.push('xZ14');
      const label=[scope,mode,partial].join('/');
      async function practice(target,value){
        await target.focus();
        const y=await page.evaluate(()=>scrollY);
        await target.press('Enter');
        assert.equal(await study.getByLabel('Содержание').inputValue(),value,label);
        assert.equal(await study.getByLabel('Режим',{exact:true}).inputValue(),'Все',label);
        assert.equal(await study.locator('[aria-live]').innerText(),'Доступно вопросов · '+expected.length,label);
        await study.getByLabel('Длина раунда').selectOption('10');
        await study.locator('#studyStart').press('Enter');
        await study.locator('progress').waitFor();
        await page.waitForFunction(()=>!$('v-study').inert);
        const keys=await page.evaluate(async()=>{
          const store=await userStorage.open();
          try{return [store.practice.key,...store.practice.queue]}finally{store.close()}
        });
        assert.deepEqual(keys.sort(),expected.slice().sort(),label);
        await study.getByRole('button',{name:'Завершить',exact:true}).click();
        await page.goBack();
        await target.waitFor();
        assert(await target.evaluate(node=>node===document.activeElement),label);
        assert.equal(await page.evaluate(()=>scrollY),y,label);
      }
      await page.click('[data-saved=stars]');
      assert.equal(await favorites.count(),+!!expected.length,label);
      if(expected.length)await practice(favorites,'saved:favorites');
      await page.click('[data-saved=collections]');
      assert.equal(await group.count(),+!!expected.length,label);
      if(expected.length){
        await group.locator('summary').press('Enter');
        await practice(collection,'collection:Доспехи');
      }
    }
  }
  const after=await profile(page);
  for(const key of ['saved','collections','learning'])assert.deepEqual(after[key],before[key]);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const partial of [false,true])await check(browser,partial);
    console.log('Saved practice access, queue, keyboard and return OK');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
