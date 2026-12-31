'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');
const episodes=require('../data/episodes.json');
const {cycles}=require('../data/stories.json');

// У Куна открыт весь сюжет Тесея, у Фрая есть разрыв на месте лабиринта.
async function markChapters(page){
  await menu(page,'settings','protection');
  for(const [book,names] of Object.entries({
    k:['ТЕСЕЙ[149]'],m:['Ио'],h:['Бык из моря','Человек-бык'],t:['Парис возвращается домой']
  })){
    await page.click('#readingSettings [data-book='+book+']');
    for(const [i,name] of names.entries()){
      await page.locator('.chapter-checklist').getByLabel(name,{exact:true}).check();
      await page.locator('#chapterProgress [aria-live]').filter({hasText:'Прочитано '+(i+1)+' из'}).waitFor();
    }
    await page.click('#chapterProgress button:has-text("Готово")');
  }
  await page.click('#closeOptions');
}

// Независимо от индекса приложения сверяем ветви с редакционным порядком.
function expected(book,mode,chapters,done){
  const allowed=v=>mode!=='names'&&(!book||book===v.book)&&
    (mode==='all'||v.facts.every(key=>chapters[key]?.length&&chapters[key].every(c=>done.includes(c))));
  const versions=new Map(),pictures=new Map(),plots=new Map(),inPlot=new Set();
  for(const episode of episodes){
    for(const v of episode.versions.filter(allowed)){
      versions.set(v.id,episode);
      pictures.set('episode-'+episode.id,episode.title);
    }
  }
  for(const cycle of cycles){
    const ids=cycle.branches.flat().map(n=>n.version).filter(id=>versions.has(id));
    if(ids.length)plots.set(cycle.id,{title:cycle.title,ids});
    for(const id of ids)inPlot.add(versions.get(id).id);
  }
  const extra=episodes.filter(e=>pictures.has('episode-'+e.id)&&!inPlot.has(e.id));
  return {versions,pictures,plots,extra};
}

async function checkList(feed,{plots,versions,extra}){
  const rows=await feed.locator('.plot').evaluateAll(nodes=>nodes.map(n=>({
    id:n.dataset.cycle,title:n.querySelector('summary').textContent,
    art:n.querySelector('summary [data-art]')?.dataset.art,
    steps:[...n.querySelectorAll('[data-plot]')].map(b=>[b.dataset.plot,b.textContent,b.querySelector('[data-art]')?.dataset.art])
  })));
  assert.deepEqual(rows.map(r=>r.id).sort(),[...plots.keys()].sort());
  for(const {id,title,art,steps} of rows){
    const plot=plots.get(id);
    assert(title.includes(plot.title),id);
    assert(plot.ids.some(key=>'episode-'+versions.get(key).id===art),id);
    assert.deepEqual(steps,plot.ids.map(key=>{
      const e=versions.get(key);
      return [key,e.title,'episode-'+e.id];
    }),id);
  }
  const rest=await feed.locator('[data-extra]').evaluateAll(nodes=>nodes.map(n=>[
    n.dataset.extra,n.textContent,n.querySelector('[data-art]')?.dataset.art
  ]));
  assert.deepEqual(rest.sort(),extra.map(e=>[e.id,e.title,'episode-'+e.id]).sort());
}

async function check(browser,partial){
  const page=await browser.newPage({offline:true,viewport:{width:375,height:670},
    colorScheme:partial?'dark':'light',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  const chapters=await page.evaluate(()=>Object.fromEntries(catalog.facts.map(f=>[f.key,f.chapters])));
  if(partial)await markChapters(page);
  const done=(await profile(page)).learning?.done||[];
  assert.equal(done.length,partial?5:0);
  const feed=page.locator('#v-facts'),dialog=page.locator('.episode[open]');
  const button=name=>feed.getByRole('button',{name,exact:true});
  const mode=async value=>{
    await page.click('#moreMenu');
    await page.selectOption('#contextVisibility',value);
    await page.waitForSelector('#sections',{state:'hidden'});
  };
  await page.click('.primary-nav [data-tab=facts]');
  for(const book of ['k','m','h','t','']){
    await menu.selectBook(page,book);
    for(const policy of ['all','read','names']){
      console.log(book||'all books',policy,partial?'partial':'empty');
      await mode(policy);
      assert.equal(await feed.locator('.picture-viewer').count(),0);
      const data=expected(book,policy,chapters,done);
      if(!data.pictures.size){
        assert.equal(await feed.locator('[data-art],[data-plot],[data-cycle],[data-picture],[data-extra]').count(),0);
        assert(await button(policy==='names'?'Изменить режим сведений':'Отметить главы').isVisible());
        if(policy==='read'){
          await button('Список').click();
          assert.match(await feed.innerText(),/Нет доступных сюжетов/);
          await button('Галерея').click();
          assert.match(await feed.innerText(),/Нет доступных иллюстраций/);
        }
        continue;
      }
      if(await button('Список').getAttribute('aria-pressed')!=='true')await button('Список').click();
      await checkList(feed,data);
      const options=feed.getByLabel('Сюжет',{exact:true}).locator('option');
      assert.equal(await options.first().innerText(),'Все сюжеты · '+data.plots.size);
      assert.deepEqual((await options.allTextContents()).slice(1).sort(),[...data.plots.values()].map(p=>p.title).sort());
      if(partial&&policy==='read'&&book==='h'){
        const plot=feed.locator('.plot[data-cycle=theseus]');
        await plot.locator(':scope > summary').click();
        assert.match(await plot.innerText(),/Часть событий скрыта/);
        await plot.locator('[data-plot=asterion-labyrinth-h]').click();
        assert.deepEqual(await dialog.locator('[data-next]').evaluateAll(ns=>ns.map(n=>n.dataset.next)),['minos-substitute-h']);
        await dialog.getByLabel('Закрыть эпизод').click();
        await dialog.waitFor({state:'hidden'});
      }
      await button('Галерея').click();
      const tiles=feed.locator('[data-picture]');
      const pictures=await tiles.evaluateAll(nodes=>nodes.map(n=>[n.dataset.picture,n.textContent,n.querySelector('[data-art]')?.dataset.art]));
      assert.deepEqual(pictures.sort(),[...data.pictures].map(([id,title])=>[id,title,id]).sort());
      await feed.getByText('Иллюстрации · '+pictures.length,{exact:true}).waitFor();
      if(!book&&partial&&policy==='read'){
        // Эта фраза есть только в закрытой версии Фрая того же события.
        await feed.locator('input[type=search]').fill('подкупить начальника стражи');
        assert.match(await feed.innerText(),/Ничего не найдено/);
        assert.equal(await tiles.count(),0);
        await button('Сбросить поиск').click();
        await feed.locator('[data-picture=episode-labyrinth-thread]').click();
        await button('Открыть эпизод').click();
        assert.deepEqual(await dialog.locator('[data-version]').evaluateAll(ns=>ns.map(n=>n.dataset.version)),['labyrinth-thread-k']);
        assert.deepEqual(await dialog.locator('[data-next]').evaluateAll(ns=>ns.map(n=>n.dataset.next).sort()),['black-sails-k','minos-ring-k']);
        await dialog.getByLabel('Закрыть эпизод').click();
        await feed.locator('.picture-frame [data-art=episode-labyrinth-thread]').waitFor();
      }else await tiles.first().click();
      await feed.locator('.picture-viewer').waitFor();
    }
  }
  await page.click('.primary-nav [data-tab=home]');
  await page.fill('#homeSearch','лабиринт');
  await page.click('#revealSearch');
  await page.locator('#globalResults [data-type=episode] article').first().waitFor();
  assert.equal(await page.locator('#globalResults [data-type=episode] button:is([data-key],[data-source-book])').count(),0);
  await page.click('.primary-nav [data-tab=facts]');
  assert.equal(await feed.locator('[data-art],[data-picture],[data-plot]').count(),0);
  await mode('all');
  await button('Галерея').click();
  await feed.locator('[data-picture=episode-labyrinth-thread]').click();
  await menu.selectBook(page,'t');
  assert.equal(await feed.locator('.picture-viewer,[data-picture=episode-labyrinth-thread]').count(),0);
  assert.equal(await feed.locator('[data-picture]').count(),expected('t','all',chapters,done).pictures.size);
  assert.deepEqual((await profile(page)).learning?.done||[],done);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch();
  try{for(const partial of [false,true])await check(browser,partial)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
