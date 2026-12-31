'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {profile}=require('./profile.cjs');
const menu=require('./menu.cjs');

async function check(browser,width,colorScheme,size){
  const page=await browser.newPage({offline:true,colorScheme,reducedMotion:'reduce',viewport:{width,height:670}});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(async()=>{
    const store=await userStorage.open();
    await store.update(data=>{
      for(const item of [{type:'person',key:'achilles'},{type:'place',key:'Итака'},{type:'person',key:'athena'}]){
        materials.toggle(data,item,true);
        materials.toggle(data,item,true,'Герои и места');
      }
      materials.toggle(data,{type:'place',key:'Итака'},true,'Остров');
      data.bookmarks=[{b:'k',file:'OPS/test.xhtml',anchor:'',label:'Скрытая глава',p:5}];
    });
    store.close();
  });
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(size=>document.documentElement.style.fontSize=size+'px',size);
  const initial=await profile(page);
  const search=page.locator('#savedSearch');
  const enter=selector=>page.locator(selector).press('Enter');
  const undo=()=>enter('.saved-notice button:first-of-type');
  const fit=()=>page.evaluate(()=>['body','#favList','#editCollections','.saved-notice'].every(s=>{
    const node=document.querySelector(s);
    return !node||node.scrollWidth<=node.clientWidth+1;
  }));
  await enter('header [data-tab=favorites]');
  assert.equal(await page.locator('#v-favorites .backup').count(),0);
  await search.fill('АхИл');
  const achilles='[data-saved-person=achilles]';
  assert.equal(await page.locator('.saved-person').count(),1);
  await enter(achilles);
  await enter('#goBack');
  await page.waitForSelector(achilles+':focus');
  assert.equal(await search.inputValue(),'АхИл');
  await search.fill('итака');
  assert(await fit());
  await enter('[aria-label="Убрать из избранного · Итака"]');
  await page.waitForSelector('.saved-notice');
  assert.equal(await page.locator('.saved-item').count(),0);
  assert.deepEqual((await profile(page)).collections,initial.collections);
  assert(await fit());
  await undo();
  await page.waitForSelector('.saved-item');
  await page.waitForSelector('[data-remove-saved]:focus');
  assert.deepEqual((await profile(page)).saved,initial.saved);
  await enter('[aria-label="В коллекцию · Итака"]');
  const editor=page.locator('#editCollections');
  assert(await fit());
  for(const name of ['Герои и места','Остров']){
    await editor.getByRole('button',{name:new RegExp(name)}).click();
    await editor.getByText('Отменить').click();
    await editor.locator('[aria-pressed=true]').filter({hasText:name}).waitFor();
    assert.deepEqual((await profile(page)).collections,initial.collections);
  }
  await editor.getByText('Готово').click();
  await editor.waitFor({state:'detached'});
  await page.waitForFunction(()=>!history.state.layer);
  await enter('[data-saved=collections]');
  await page.waitForSelector('[data-saved=collections][aria-pressed=true]');
  await search.fill('итака');
  assert.equal(await page.locator('#favList .saved-item').count(),2);
  assert(!(await page.innerText('#favList')).includes('Ахилл'));
  await search.fill('герои');
  assert.equal(await page.locator('#favList .saved-item').count(),3);
  assert(await fit());
  await enter('[data-saved=history]');
  await search.fill('ахи');
  assert.equal(await page.locator('[data-history-type=person]').count(),1);
  await enter('[data-saved=marks]');
  await search.fill('глава');
  await enter('#favList .mnem-row button:last-child');
  await page.waitForSelector('.saved-notice');
  assert.deepEqual((await profile(page)).bookmarks,[]);
  await undo();
  await page.waitForSelector('#favList .mnem-row');
  assert.deepEqual((await profile(page)).bookmarks,initial.bookmarks);
  await menu(page,'settings','protection');
  await menu.protection(page,'read');
  await page.click('#closeOptions');
  await search.fill('глава');
  assert.equal(await page.locator('#favList .mnem-row').count(),0);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Saved search, return and undo OK',width,colorScheme,size);
}
async function checkAccess(browser,partial){
  const page=await browser.newPage({offline:true,colorScheme:partial?'dark':'light',
    reducedMotion:'reduce',viewport:{width:375,height:670}});
  const errors=[];
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  // Two chapters per book. Only the first is marked on the partial profile.
  const rows=await page.evaluate(async partial=>{
    const pairs=[['n1','a1'],['old:m:chaos','m1a'],['s1','d1'],['old:t:dardanus','t1a']];
    const rows=pairs.flatMap(pair=>pair.map((key,i)=>{
      const {book,chapters,title,people}=catalog.facts.find(f=>f.key===key);
      return {book,key,chapter:chapters[0],read:partial&&i===0,title:B[book]+' · '+title,person:i?'':people[0]};
    }));
    const store=await userStorage.open();
    try{
      await store.update(data=>{
        for(const {key,person,chapter,book} of rows){
          const [,file,anchor]=chapter.split(':');
          data.bookmarks.push({b:book,file:'OPS/'+file,anchor,p:1,label:'Глава '+key});
          const items=[{type:'fact',key}];
          if(person)items.push({type:'person',key:person});
          for(const item of items){
            materials.toggle(data,item,true);
            materials.toggle(data,item,true,'Чтение');
          }
        }
        data.learning.done=rows.filter(r=>r.read).map(r=>r.chapter);
        data.learning.seen=rows.map(r=>r.key);
      });
    }finally{store.close()}
    return rows;
  },partial);
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  const initial=await profile(page);
  const star=page.locator('header [data-tab=favorites]');
  const view=name=>page.click('[data-saved='+name+']');
  for(const scope of ['','k','m','h','t']){
    if(scope)await menu.selectBook(page,scope);
    const selected=rows.filter(r=>!scope||r.book===scope);
    for(const mode of ['all','names','read']){
      const label=[scope||'all books',mode,partial?'partial':'empty'].join(' ');
      if(await page.inputValue('#contextVisibility')!==mode){
        await page.click('#moreMenu');
        await page.selectOption('#contextVisibility',mode);
        await page.waitForSelector('#sections',{state:'hidden'});
      }
      const available=selected.filter(r=>mode==='all'||mode==='read'&&r.read);
      const titles=available.map(r=>r.title).sort();
      const details=async()=>assert.deepEqual((await page.locator('#favList .saved-item')
        .allTextContents()).filter(t=>t.startsWith('Деталь · ')).sort(),titles.map(t=>'Деталь · '+t),label);
      await page.focus('#homeSearch');
      await star.press('Enter');
      await details();
      const person=page.locator('[data-saved-person='+selected[0].person+']');
      if(mode==='read'&&!partial)assert.equal(await page.locator('.saved-person').count(),0,label);
      else{
        await person.focus();
        const y=await page.evaluate(()=>scrollY);
        await person.press('Enter');
        await page.waitForSelector('#profile h2');
        await page.goBack();
        await person.waitFor();
        assert(await person.evaluate(el=>el===document.activeElement),label);
        assert.equal(await page.evaluate(()=>scrollY),y,label);
        await details();
      }
      await view('collections');
      await page.fill('#savedSearch','Чтение');
      await details();
      await view('history');
      assert.deepEqual((await page.locator('[data-history-type=fact]').allTextContents()).sort(),titles,label);
      await view('marks');
      const marks=page.locator('#favList .mnem-row button:first-child');
      assert.equal(await marks.count(),selected.length,label);
      assert.deepEqual(await marks.evaluateAll(nodes=>nodes.filter(n=>!n.disabled).map(n=>n.textContent)),
        available.map(r=>'Глава '+r.key),label);
      for(const row of selected)if(!available.includes(row))
        assert(!(await page.innerText('#favList')).includes('Глава '+row.key),label);
      await page.click('#favoritesBack');
      await page.waitForSelector('#homeSearch:focus');
      const after=await profile(page);
      for(const key of ['saved','collections','bookmarks','favorites','learning'])
        assert.deepEqual(after[key],initial[key],label+' '+key);
    }
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Saved access, protected keys and return OK',partial?'partial':'empty');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const partial of [false,true])await checkAccess(browser,partial);
    for(const width of [320,375,430])for(const theme of ['light','dark'])for(const size of [16,20])
      await check(browser,width,theme,size);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
