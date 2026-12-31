'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');
const sets=require('../data/stories.json').sets;

async function check(browser,partial){
  const page=await browser.newPage({offline:true,viewport:{width:320,height:568},
    colorScheme:partial?'dark':'light',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  const click=s=>page.click(s);
  const tab=t=>click('.primary-nav [data-tab='+t+']');
  const mode=async value=>{
    await click('#moreMenu');
    await page.selectOption('#contextVisibility',value);
    await page.waitForSelector('#sections',{state:'hidden'});
  };
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  const collections=[
    {name:'Четыре книги',facts:['o4','k110b','m1a','h29g','t61c']},
    {name:'Только Аякс',facts:['k110b']}
  ];
  await page.evaluate(async groups=>{
    const store=await userStorage.open();
    try{
      await store.update(data=>{
        data.collections=groups;
        const seen=groups[0].facts;
        const at=Date.now()-14*86400000;
        const factViews=Object.fromEntries(seen.map(key=>[key,{at,count:1}]));
        data.learning={done:[],stars:[],seen,factViews,reviews:{},safe:false};
      });
    }finally{store.close()}
  },collections);
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(()=>document.documentElement.style.fontSize='20px');
  let done=[];
  if(partial){
    await menu(page,'settings','protection');
    await click('#readingSettings [data-book=k]');
    await page.locator('.chapter-checklist input').nth(122).check();
    await page.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 1 из")');
    await click('#chapterProgress button:has-text("Готово")');
    await click('#closeOptions');
    done=(await profile(page)).learning.done;
  }
  await menu.selectBook(page,'k');
  await page.fill('#homeSearch','Одиссей');
  await click('[data-type=person] [data-key=odysseus]');
  await click('#profile [data-fav=odysseus]');
  await page.waitForSelector('#profile [data-fav=odysseus][aria-pressed=true]');
  await tab('facts');
  await mode('read');
  await page.goBack();
  await page.waitForSelector('#v-personal');
  assert.equal(await page.locator('#profile [data-art],#profile [data-act=family]').count(),0);
  assert.equal((await page.innerText('#profile')).includes('Одиссей'),partial);
  await click('#goBack');
  await page.waitForSelector('#homeSearch');
  for(const book of ['k','m','h','t','']){
    if(book!=='k')await menu.selectBook(page,book);
    for(const policy of ['all','names','read']){
      await mode(policy);
      const read=partial&&(!book||book==='k')&&policy==='read';
      const content=policy==='all'||read;
      const people=policy!=='read'||read;
      const available=await page.evaluate(()=>L.some(p=>p.id==='odysseus'));
      await page.fill('#homeSearch','Одиссей');
      assert.equal(await page.isVisible('[data-type=person] [data-key=odysseus]'),people&&available);
      if(!content)assert.equal(await page.locator('#globalResults section:not([data-type=person],[data-type=place])').count(),0);
      assert.equal(await page.isVisible('#revealSearch'),policy==='names');
      if(policy==='names'){
        const results=page.locator('#globalResults');
        await page.fill('#homeSearch','Зевс');
        const hidden=await results.innerText();
        await click('#revealSearch');
        assert.notEqual(await results.innerText(),hidden,book);
        assert.equal(await results.locator('[data-source-book],:is([data-type=episode],[data-type=fact],[data-type=question],[data-type=relation]) button.search-hit').count(),0);
        assert.equal(await page.inputValue('#contextVisibility'),'names');
        await page.fill('#homeSearch','Одиссей');
        assert.equal(await page.innerText('#revealSearch'),'Раскрыть для этого запроса');
        await page.fill('#homeSearch','Зевс');
        assert.equal(await results.innerText(),hidden);
      }
      await click('#clearGlobal');
      assert.equal(await page.isVisible('#featured'),people);
      if(!content)assert(!await page.isVisible('#dailyStory'));
      if(!content){
        await tab('study');
        await page.locator('#v-study').getByRole('button',{name:policy==='names'?'Изменить режим сведений':'Отметить главы'}).click();
        if(policy==='names')await page.waitForSelector('#sections');
        else await page.waitForSelector('#options');
        await page.keyboard.press('Escape');
      }
      await tab('cards');
      if(await page.isVisible('#v-personal'))await tab('cards');
      if(policy!=='all'){
        await menu.selectBook(page,book==='k'?'m':'k');
        assert.equal(await page.isVisible('#recent'),false);
        await menu.selectBook(page,book);
        assert.equal(await page.locator('#out [data-art],#out h2,#out .entry-role').count(),0);
        assert.doesNotMatch(await page.innerText('#out'),/\((сын|дочь|мать|отец) /);
      }
      assert.equal(await page.isVisible('#out [data-person=odysseus]'),people&&available);
      await click('header [data-tab=favorites]');
      for(const saved of ['stars','history']){
        await click('[data-saved='+saved+']');
        assert.equal(await page.isVisible('[data-saved-person=odysseus]'),people&&available);
      }
      const allowed=new Set(await page.evaluate(({book,policy,done})=>catalog.facts.filter(f=>
        (!book||f.book===book)&&(policy==='all'||policy==='read'&&f.chapters.every(k=>done.includes(k)))
      ).map(f=>f.key),{book,policy,done}));
      const personal=collections[0].facts.filter(key=>allowed.has(key));
      const labels=collections.flatMap(c=>{
        const n=c.facts.filter(key=>allowed.has(key)).length;
        return n?[c.name+' · '+n]:[];
      });
      await click('[data-saved=collections]');
      assert.deepEqual(await page.locator('#favList button').filter({hasText:/ · /}).allTextContents(),labels);
      await tab('facts');
      const feed=page.locator('#v-facts');
      assert.deepEqual(await feed.locator('.story-navigation button').allTextContents(),['Сюжеты','Детали']);
      const views=policy==='names'?['Сюжеты','Детали']:['Сюжеты','Галерея','Список','Детали'];
      for(const title of views){
        const view=feed.getByRole('button',{name:title,exact:true});
        await view.click();
        assert.equal(await view.getAttribute('aria-pressed'),'true');
        if(policy==='names')assert.equal(await feed.getByRole('button',{name:/^(Галерея|Список|Мои коллекции|Удивить меня)$/}).count(),0);
        if(!content)assert.equal(await feed.locator('[data-plot],[data-picture],[data-fact],[data-art]').count(),0);
      }
      const cards=feed.locator('[data-fact]');
      const keys=()=>cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.fact));
      assert((await keys()).every(key=>allowed.has(key)));
      assert.doesNotMatch(await feed.textContent(),/Давно не встречались|Случайная подборка/);
      const surprise=feed.getByRole('button',{name:'Удивить меня',exact:true});
      if(!content&&await surprise.count())assert(await surprise.isDisabled());
      if(content){
        await feed.locator('summary').filter({hasText:'Подборки'}).click();
        for(const group of sets){
          const n=group.keys.filter(key=>allowed.has(key)).length;
          const link=feed.getByRole('button',{name:new RegExp('^'+group.title+' · ')});
          assert.equal(await link.count(),Number(n>0));
          if(n)assert.equal(await link.innerText(),group.title+' · '+n);
        }
        await feed.getByRole('button',{name:'Мои коллекции',exact:true}).click();
        const list=feed.locator('.collection-list');
        assert.deepEqual(await list.locator('button').allTextContents(),labels.map(label=>'Моя · '+label));
        await list.locator('button').first().click();
        assert.deepEqual((await keys()).sort(),[...personal].sort());
        await feed.getByRole('button',{name:'Детали',exact:true}).click();
        await surprise.click();
        assert.equal(await cards.count(),1);
        assert(allowed.has((await keys())[0]));
      }
      await tab('study');
      assert.equal(await page.isEnabled('#v-study .primary'),content);
      await click('#v-study button:has-text("Статистика")');
      assert.equal(await page.isVisible('#v-study .knowledge'),content);
      await click('#v-study button:has-text("Назад")');
      const old=page.locator('#v-study').getByRole('button',{name:/^Давно не встречались/});
      assert.equal(await old.count(),Number(personal.length>0));
      if(personal.length){
        assert.equal(await old.innerText(),'Давно не встречались · '+personal.length);
        await old.click();
        assert.equal(await cards.count(),1);
        assert(personal.includes((await keys())[0]));
        await page.goBack();
        await old.waitFor();
      }
      await tab('home');
      assert.equal(await page.inputValue('#contextVisibility'),policy);
      console.log(book||'all books',policy,partial?'partial':'empty');
    }
  }
  await menu.selectBook(page,'k');
  await mode('all');
  await tab('study');
  await click('#v-study .primary');
  await page.getByRole('button',{name:'Отложить',exact:true}).click();
  await mode('names');
  await tab('study');
  assert.equal(await page.locator('#v-study .round-progress').count(),0);
  await click('#findAtlas');
  await page.fill('#homeSearch','Прометей');
  await click('#revealSearch');
  assert.match(await page.innerText('#globalResults'),/огонь/);
  await click('#closeAtlasSearch');
  await page.waitForFunction(()=>!history.state.overlay);
  await tab('home');
  await page.fill('#homeSearch','Прометей');
  assert.doesNotMatch(await page.innerText('#globalResults'),/огонь/);
  await menu(page,'settings','appearance');
  await click('#auditToggle');
  await menu.category(page,'protection');
  await menu.protection(page,'read');
  await click('#closeOptions');
  await menu(page,'library');
  assert(!await page.isVisible('#readTabs'));
  await page.goto(pathToFileURL('index.html').href+'#odysseus');
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  assert.deepEqual((await profile(page)).collections,collections.map(group=>({
    ...group,items:group.facts.map(key=>({type:'fact',key}))
  })));
  assert.equal(await page.inputValue('#contextVisibility'),'read');
  assert.equal(await page.isVisible('#v-personal'),partial);
  assert.equal(await page.locator('#profile [data-art],#profile [data-act=family]').count(),0);
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const partial of [false,true])await check(browser,partial)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
