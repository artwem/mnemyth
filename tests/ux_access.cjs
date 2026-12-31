'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');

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
  await page.evaluate(()=>document.documentElement.style.fontSize='20px');
  let done=[];
  if(partial){
    await menu(page,'settings');
    await click('#readingSettings [data-book=k]');
    await page.locator('.chapter-checklist input').nth(122).check();
    await page.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 1 из")');
    await click('#chapterProgress button:has-text("Готово")');
    await click('#closeOptions');
    done=(await require('./profile.cjs').profile(page)).learning.done;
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
      await tab('facts');
      const feed=page.locator('#v-facts');
      assert.deepEqual(await feed.locator('.story-navigation button').allTextContents(),['Сюжеты','Детали']);
      const views=policy==='names'?['Сюжеты','Детали']:['Сюжеты','Галерея','Список','Детали','Подборки','Коллекции','Факты'];
      for(const title of views){
        const view=feed.getByRole('button',{name:title,exact:true});
        await view.click();
        assert.equal(await view.getAttribute('aria-pressed'),'true');
        if(policy==='names')assert.equal(await feed.getByRole('button',{name:/^(Галерея|Список|Факты|Подборки|Коллекции)$/}).count(),0);
        if(!content)assert.equal(await feed.locator('[data-plot],[data-picture],[data-fact],[data-art]').count(),0);
      }
      if(content){
        await feed.getByRole('button',{name:'Случайный',exact:true}).click();
        const key=await feed.locator('[data-fact]').first().getAttribute('data-fact');
        assert(await page.evaluate(({key,book,read,done})=>{
          const f=catalog.facts.find(f=>f.key===key);
          return (!book||f.book===book)&&(!read||f.chapters.every(k=>done.includes(k)));
        },{key,book,read,done}));
      }
      await tab('study');
      assert.equal(await page.isEnabled('#v-study .primary'),content);
      await click('#v-study button:has-text("Статистика")');
      assert.equal(await page.isVisible('#v-study .knowledge'),content);
      await click('#v-study button:has-text("Назад")');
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
  await menu(page,'settings');
  await click('#auditToggle');
  await click('#studySettings button');
  await page.waitForSelector('#studySettings [aria-pressed=true]');
  await click('#closeOptions');
  await menu(page,'library');
  assert(!await page.isVisible('#readTabs'));
  await page.goto(pathToFileURL('index.html').href+'#odysseus');
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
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
