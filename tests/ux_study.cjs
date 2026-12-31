'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');

async function open(browser,width,colorScheme,size){
  const page=await browser.newPage({offline:true,colorScheme,reducedMotion:'reduce',viewport:{width,height:670}});
  const errors=[];
  page.setDefaultTimeout(5000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.addStyleTag({content:'html{font-size:'+size+'px!important}'});
  await menu(page,'study');
  const study=page.locator('#v-study');
  const start=study.locator('#studyStart');
  const exit=study.getByRole('button',{name:'Завершить',exact:true});
  const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const finish=async()=>{await page.close();assert.deepEqual(errors,[])};
  return {page,study,start,exit,fits,finish};
}

async function access(browser,partial){
  const {page,study,start,exit,fits,finish}=await open(browser,320,'dark',20);
  const books=['k','m','h','t'];
  // По одной главе каждой книги, в том числе с единственным заданием.
  const done=partial?await page.evaluate(async books=>{
    const done=books.map(b=>catalog.questions.find(q=>q.book===b&&q.chapters?.length===1).chapters[0]);
    const store=await userStorage.open();
    try{
      await store.update(data=>{data.learning={done,stars:[],seen:[],reviews:{},safe:false}});
    }finally{store.close()}
    return done;
  },books):[];
  if(partial){
    await page.reload();
    await page.waitForFunction(()=>window.mnemTab);
    await page.addStyleTag({content:'html{font-size:20px!important}'});
    await menu(page,'study');
  }
  const before=(await profile(page)).learning;
  for(const book of ['',...books]){
    if(book)await menu.selectBook(page,book);
    for(const mode of ['all','names','read']){
      if(await page.inputValue('#contextVisibility')!==mode){
        await page.click('#moreMenu');
        await page.selectOption('#contextVisibility',mode);
        await page.waitForSelector('#sections',{state:'hidden'});
      }
      const expected=await page.evaluate(({book,mode,done})=>{
        const questions=[...catalog.questions,...kinship.questions(),...legacyBank()].filter(q=>
          (!book||book===q.book)&&(mode==='all'||mode==='read'&&q.chapters?.length&&q.chapters.every(c=>done.includes(c)))
        );
        const chapters=new Set(questions.flatMap(q=>q.chapters||[]));
        const people=new Set(questions.flatMap(q=>q.people));
        const options=document.querySelector('#v-study [aria-label="Содержание"]').options;
        const forbidden=[...options].map(o=>o.value).filter(value=>
          value.startsWith('chapter:')&&!chapters.has(value.slice(8))||
          value.startsWith('person:')&&!people.has(value.slice(7))||
          value.startsWith('book:')&&!questions.some(q=>q.book===value.slice(5))||
          !questions.length&&/^(pilot|plot):/.test(value));
        return {titles:questions.map(q=>q.question),forbidden};
      },{book,mode,done});
      const n=expected.titles.length;
      const label=[book||'all books',mode,partial?'partial':'empty'].join(' ');
      assert.deepEqual(expected.forbidden,[],label);
      assert.match(await study.innerText(),new RegExp('Доступно вопросов · '+n+'(?![0-9])'),label);
      assert.equal(await start.isDisabled(),!n,label);
      await fits();
      if(n){
        const length=Math.min(n,5);
        assert.equal(await start.innerText(),'Начать · '+length,label);
        await start.click();
        assert.equal(await study.locator('progress').getAttribute('max'),String(length),label);
        assert(expected.titles.includes(await study.locator('h2').first().textContent()),label);
        await exit.click();
      }else{
        const action=mode==='names'?'Изменить режим сведений':'Отметить главы';
        assert(await study.getByRole('button',{name:action,exact:true}).isVisible(),label);
      }
    }
  }
  assert.deepEqual((await profile(page)).learning,before);
  await finish();
  console.log('Study access OK',partial?'partial':'empty');
}

async function keyboard(browser,width,theme,size){
  const {page,study,start,exit,fits,finish}=await open(browser,width,theme,size);
  const length=study.getByLabel('Длина раунда');
  const free=study.locator('#freeMode');
  const options=study.locator('summary').filter({hasText:'Дополнительные настройки'});
  const key=k=>page.keyboard.press(k);
  const visible=async target=>assert(await target.evaluate(e=>{
    const r=e.getBoundingClientRect();
    return e.matches(':focus-visible')&&getComputedStyle(e).outlineStyle!=='none'&&
      e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }),target.toString());
  assert.equal(await length.inputValue(),'5');
  await fits();
  await options.press('Enter');
  await visible(options);
  await fits();
  const controls=study.locator('button:enabled:visible,select:enabled:visible,input:enabled:visible,summary:visible');
  await controls.first().focus();
  for(const control of await controls.all()){
    await visible(control);
    await key('Tab');
  }
  await length.press('ArrowDown');
  await visible(length);
  assert.equal(await length.inputValue(),'10');
  assert.equal(await start.innerText(),'Начать · 10');
  await free.press('Space');
  await visible(free);
  assert.equal(await free.getAttribute('aria-pressed'),'true');
  assert.match(await study.innerText(),/результаты не записываются/i);
  await fits();
  await start.press('Enter');
  assert.equal(await study.locator('progress').getAttribute('max'),'10');
  await fits();
  await exit.press('Enter');
  await length.press('ArrowDown');
  await visible(length);
  assert.equal(await length.inputValue(),'20');
  await start.press('Enter');
  assert.equal(await study.locator('progress').getAttribute('max'),'20');
  await exit.press('Enter');
  assert.equal(await free.getAttribute('aria-pressed'),'true');
  await finish();
  console.log('Study keyboard OK',width,theme,size);
}

async function session(browser){
  const {page,study,start,exit,finish}=await open(browser,375,'light',16);
  const press=name=>study.getByRole('button',{name,exact:true}).click();
  const content=study.getByLabel('Содержание');
  const mode=study.getByLabel('Режим',{exact:true});
  const count=async n=>assert.match(await study.innerText(),new RegExp('Доступно вопросов · '+n+'(?![0-9])'));
  assert.equal(await study.getByRole('button',{name:/^Начать/}).count(),1);
  await mode.selectOption('Ошибки');
  assert(await start.isDisabled());
  await mode.selectOption('Все');
  for(const key of ['book:k','person:achilles','plot:theseus','saved:favorites']){
    await content.selectOption(key);
    assert.equal(await content.inputValue(),key);
    assert.equal(await start.isDisabled(),key==='saved:favorites');
  }
  const chapter=await page.evaluate(()=>catalog.questions.find(q=>q.chapters?.length===1).chapters[0]);
  await content.selectOption('chapter:'+chapter);
  await count(await page.evaluate(c=>[...catalog.questions,...kinship.questions()].filter(q=>q.chapters?.includes(c)).length,chapter));
  await content.selectOption('');
  await study.locator('.advanced summary').click();
  await study.locator('#exclude-list').check();
  await count(2993);
  await press('Сбросить фильтры');
  await count(2997);
  await start.click();
  const first=new Set();
  for(let i=1;i<=5;i++){
    const title=await study.locator('h2').first().textContent();
    first.add(title);
    assert.equal(await study.locator('progress').getAttribute('max'),'5');
    const q=await page.evaluate(title=>catalog.questions.find(q=>q.question===title),title);
    if(['order','match','list'].includes(q?.kind)){
      const choices=q.answers||q.choices;
      const wrong=q.answers?[q.choices.find(v=>!choices.includes(v)),...choices.slice(1)]:choices.slice().reverse();
      for(const value of i===1?wrong:choices)await press(value);
      await press('Проверить');
    }else{
      await press('Показать ответ');
      await press(i===1?'Не вспомнил':'Вспомнил');
    }
    await press(i===5?'Итоги':'Дальше →');
  }
  assert.equal(first.size,5);
  assert.match(await study.innerText(),/Верно · 4 из 5/);
  const saved=await profile(page);
  assert.deepEqual(Object.values(saved.learning.reviews).map(r=>r.history.length),[1,1,1,1,1]);
  await press('Ещё 5');
  assert(!first.has(await study.locator('h2').first().textContent()));
  await exit.click();
  await mode.selectOption('Ошибки');
  await count(1);
  await start.click();
  assert.equal(await study.locator('h2').first().textContent(),[...first][0]);
  await exit.click();
  await mode.selectOption('Все');
  await start.click();
  assert.equal(await study.locator('progress').getAttribute('max'),'5');
  assert.deepEqual(await profile(page),saved);
  await page.evaluate(async()=>{
    const store=await userStorage.open();
    try{
      await store.update(data=>{data.favorites=['achilles'];data.learning.stars=['k26d']});
    }finally{store.close()}
  });
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  await menu(page,'study');
  await content.selectOption('saved:favorites');
  await count(await page.evaluate(()=>{
    const fact=catalog.facts.find(f=>f.key==='k26d');
    return [...catalog.questions,...kinship.questions(),...legacyBank()].filter(q=>
      q.people.includes('achilles')||q.source===fact.key||q.refs?.includes(fact.ref)).length;
  }));
  await finish();
  console.log('Fixed length, filters, mistake and restart OK');
}

(async()=>{
  const browser=await chromium.launch();
  try{
    await session(browser);
    for(const partial of [false,true])await access(browser,partial);
    for(const width of [320,375,430])for(const theme of ['light','dark'])for(const size of [16,20]){
      await keyboard(browser,width,theme,size);
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
