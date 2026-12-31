'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const {profile}=require('./profile.cjs');

// Compare against a separately unpacked archive. Never reuse an existing browser profile.
async function run(old,task){
  const root=old?(process.argv[2]||'work/ux10base'):'.';
  const user=fs.mkdtempSync('work/restart-');
  const errors=[];
  let ctx,p,clicks=0,transitions=0,scroll=0;
  console.log(root,task);
  async function launch(day=13){
    if(ctx)await ctx.close();
    ctx=await chromium.launchPersistentContext(user,{
      offline:true,colorScheme:'light',viewport:{width:375,height:670},reducedMotion:'reduce'
    });
    p=ctx.pages()[0];
    p.setDefaultTimeout(8000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('requestfailed',q=>errors.push(q.url()));
    p.on('request',q=>{if(/^https?:/.test(q.url()))errors.push(q.url())});
    await p.clock.setFixedTime(new Date(2026,6,day,12));
    await p.goto(pathToFileURL(path.join(root,'index.html')).href);
    await p.waitForFunction(()=>!!window.mnemTab);
    await p.evaluate(seed=>{
      document.documentElement.style.fontSize='16px';
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    },1);
  }
  async function click(control){
    const l=typeof control==='string'?p.locator(control):control;
    await l.waitFor();
    const [dy,h,label]=await l.evaluate(e=>{
      const r=e.getBoundingClientRect(),par=e.closest('dialog[open]')||document.scrollingElement;
      const prev=par.scrollTop;
      let lo=0,hi=innerHeight;
      if(par.tagName==='DIALOG'){
        lo=par.getBoundingClientRect().top+4;
        hi=par.getBoundingClientRect().bottom-4;
      }else for(const el of document.querySelectorAll('header,.primary-nav')){
        if(el.contains(e)||!el.offsetHeight||!['sticky','fixed'].includes(getComputedStyle(el).position))continue;
        const b=el.getBoundingClientRect();
        if(b.top<innerHeight/2)lo=Math.max(lo,b.bottom);
        else hi=Math.min(hi,b.top);
      }
      if(!e.closest('header,.primary-nav')&&r.bottom>hi)hi-=24;
      if(r.bottom>hi||r.top<lo)par.scrollTop+=r.bottom>hi?Math.ceil(r.bottom-hi):Math.floor(r.top-lo);
      return [Math.abs(par.scrollTop-prev),history.length,(e.innerText||e.id).split('\n')[0].slice(0,40)];
    });
    scroll+=dy;
    await l.click();
    clicks++;
    await p.waitForTimeout(220);
    transitions+=await p.evaluate(()=>history.length)-h;
    console.log(clicks,transitions,scroll,label);
  }
  async function checkReturn(target){
    await target.waitFor();
    await p.waitForTimeout(200);
    const state=await target.evaluate(el=>[
      el===document.activeElement,(el.closest('dialog')||document.scrollingElement).scrollTop,
      document.activeElement.tagName,document.activeElement.getAttribute('aria-label')
    ]);
    console.log('return',state);
    if(!old)assert(state[0]);
    return state[1];
  }
  async function star(){
    await p.fill('#homeSearch','Ахилл');
    await p.locator('#globalResults .search-hit').first().click();
    if(old)await p.click('#fullCard');
    await p.waitForSelector('#profile:has-text("Ахилл")');
    await launch();
    const home=p.locator('#homeList button').first();
    assert.match(await home.innerText(),/Ахилл/);
    await click(home);
    await click('#profile [data-fav=achilles]');
    const selected='#profile [aria-pressed=true][data-fav=achilles]';
    await p.waitForSelector(selected);
    await p.goBack();
    await checkReturn(home);
    await launch();
    await click('header [data-tab=favorites]');
    const saved=p.locator('[data-saved-person=achilles]');
    await click(saved);
    await p.waitForSelector(selected);
    await p.goBack();
    await checkReturn(saved);
    await saved.click();
    await p.click('#goBack');
    await checkReturn(saved);
  }
  async function study(){
    const view=()=>p.locator('#v-study');
    const button=name=>view().getByRole('button',{name,exact:true});
    const enter=async()=>{
      if(old)await click('#moreMenu');
      await click('[data-tab=study]:visible');
    };
    await enter();
    await click(button('Начать · 5'));
    for(let i=0;i<5;i++){
      assert.match(await view().innerText(),new RegExp((i+1)+' / 5'));
      if(await button('Показать ответ').count()){
        await click(button('Показать ответ'));
        await click(button(i?'Вспомнил':/^(Не вспомнил|Забыл)$/));
      }else{
        assert(i>0);
        const q=await p.evaluate(()=>catalog.questions.find(q=>q.question===document.querySelector('#v-study h2').textContent));
        for(const v of q.answers||q.choices)await click(button(v));
        await click(button('Проверить'));
      }
      if(!i&&task==='study'){
        const before=(await profile(p)).learning.reviews;
        assert.deepEqual(Object.values(before).map(r=>r.history.length),[1]);
        const question=await view().locator('h2').first().textContent();
        console.log('after error',(await view().innerText()).split('\n')[0]);
        await launch();
        await enter();
        assert.deepEqual((await profile(p)).learning.reviews,before);
        if(old){
          assert.equal(await button(/^Продолжить|^Дальше/).count(),0);
          return;
        }
        await click(button(/^Продолжить/));
        assert.equal(await view().locator('h2').first().textContent(),question);
        assert.deepEqual((await profile(p)).learning.reviews,before);
      }
      await click(button(i===4?'Итоги':/^Дальше/));
    }
    const rows=Object.values((await profile(p)).learning.reviews);
    assert.deepEqual(rows.map(r=>r.history.length),[1,1,1,1,1]);
    assert.equal(rows.filter(r=>r.failed).length,1);
    await click(button('Завершить'));
    await button('Начать · 5').waitFor();
  }
  async function mark(){
    const open=async()=>{
      await click('#moreMenu');
      await click(old?'#settings':'#sections [data-tab=library]');
      await click(old?'#readingSettings [data-book=k]':'#bookList [data-progress=k]');
    };
    await p.evaluate(async()=>{
      const store=await userStorage.open();
      const {b,f,anchor,c,p}=catalog.facts.find(f=>f.book==='k'&&f.chapters.length).ref;
      try{
        await store.update(data=>{
          data.positions[b]={b,file:'OPS/'+f,anchor,p,chapter:c,offset:0.12};
        });
      }finally{store.close()}
    });
    await launch();
    const before=(await profile(p)).positions;
    assert(before.k);
    await open();
    await click(old?'#chapterProgress button:has-text("Вся книга")':'#chapterProgress button:has-text("Прочитал всю книгу")');
    const total=()=>p.locator('#chapterProgress [aria-live]').filter({hasText:'148 из 148'}).waitFor();
    await total();
    await click('#chapterProgress button:has-text("Готово")');
    await checkReturn(p.locator(old?'#readingSettings [data-book=k]':'#bookList [data-progress=k]'));
    await launch();
    await open();
    await total();
    assert.deepEqual((await profile(p)).positions,before);
  }
  async function source(){
    const edition=task==='system'?'exact':task;
    if(edition!=='missing'){
      const buffer=fs.readFileSync(path.join('books',fs.readdirSync('books').find(f=>/^Kun.*epub$/.test(f))));
      if(edition==='other')buffer[10]^=1; // Change only the ZIP timestamp in the in-memory copy.
      await p.click('#moreMenu');
      await p.click('#sections [data-tab=library]');
      await p.setInputFiles('#importEPUB',{name:'test.epub',mimeType:'application/epub+zip',buffer});
      await p.locator('#readerStatus').filter({hasText:edition==='exact'?/Точные отсылки доступны/:/Другое издание/}).waitFor();
      await launch();
    }
    await click('#homeSearch');
    await p.fill('#homeSearch','лабиринт');
    const hit=p.locator('#globalResults [data-key=labyrinth-thread]');
    await click(hit);
    const y=await p.evaluate(()=>scrollY);
    const dlg=p.locator('.episode[open]'),src=dlg.getByLabel(/Кун .*абзац 37$/);
    await click(src.locator('xpath=ancestor::details[1]/summary'));
    await click(src);
    const target=p.locator('.target[data-para="37"]');
    if(edition==='exact')await target.waitFor();
    else{
      assert.match(await p.innerText('#readerStatus'),edition==='other'?/не совпадает/:/Импортируй/);
      assert.equal(await target.count(),0);
    }
    if(task==='system')await p.goBack();
    else await click('#studyReturn');
    if(task==='system'&&old)assert(!await dlg.isVisible());
    else{
      await checkReturn(src);
      await p.getByLabel(/Закрыть (эпизод|событие)/).first().click();
    }
    assert.equal(await checkReturn(hit),y);
    assert.equal(await p.inputValue('#homeSearch'),'лабиринт');
  }
  try{
    await launch(12);
    if(task==='star')await star();
    else if(task==='study'||task==='direct')await study();
    else if(task==='mark')await mark();
    else await source();
    assert.deepEqual(errors,[]);
  }finally{await ctx?.close()}
}

(async()=>{
  fs.mkdirSync('work',{recursive:true});
  for(const old of [true,false]){
    for(const task of ['direct','mark','star','study','missing','other','exact','system'])await run(old,task);
  }
})();
