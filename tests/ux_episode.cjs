'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const menu=require('./menu.cjs');
const episodes=require('../data/episodes.json');
const story=require('../data/stories.json').cycles.find(s=>s.id==='theseus');
const scene=episodes.find(e=>e.id==='labyrinth-thread');
const versions=new Map(episodes.flatMap(e=>e.versions.map(v=>[v.id,v])));
const center=locator=>locator.evaluate(n=>n.scrollIntoView({block:'center'}));
const enter=locator=>locator.press('Enter');
const focused=locator=>locator.evaluate(n=>n===document.activeElement&&n.getBoundingClientRect().top>=0&&
  n.getBoundingClientRect().bottom<=innerHeight);

async function practice(box,key){
  const task=box.locator('[data-task='+key+']');
  assert.equal(await box.locator('[data-task]:visible').count(),0);
  const toggle=box.locator('summary').filter({hasText:'Проверить себя'});
  await enter(toggle);
  await task.waitFor();
  return task;
}

async function check(browser,width,colorScheme,size,protectedMode=false){
  const page=await browser.newPage({offline:true,colorScheme,viewport:{width,height:670},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.addStyleTag({content:'html{font-size:'+size+'px!important}'});
  const book=protectedMode||colorScheme==='light'?'k':'h';
  if(protectedMode){
    // Все книги выбраны, но открыт только Тесей Куна.
    await menu(page,'settings','protection');
    await page.click('#readingSettings [data-book=k]');
    await page.locator('.chapter-checklist').getByLabel('ТЕСЕЙ[149]',{exact:true}).check();
    await page.locator('#chapterProgress [aria-live]').filter({hasText:'Прочитано 1 из'}).waitFor();
    await page.click('#chapterProgress button:has-text("Готово")');
    await page.click('#closeOptions');
    await page.click('#moreMenu');
    await page.selectOption('#contextVisibility','read');
    await page.waitForSelector('#sections',{state:'hidden'});
  }else await menu.selectBook(page,book);
  await page.click('.primary-nav [data-tab=facts]');
  const plot=page.locator('.plot[data-cycle=theseus]');
  await enter(plot.locator(':scope > summary'));
  const version=scene.versions.find(v=>v.book===book);
  const branch=story.branches.find(b=>b.some(step=>step.version===version.id));
  assert.equal(await plot.locator('.plot-branch').count(),1);
  assert.equal(await plot.locator('.plot-intro').innerText(),versions.get(branch[0].version).summary);
  await enter(plot.locator('.plot-people summary'));
  for(const id of version.people)assert(await plot.locator('[data-participant='+id+']').isVisible());
  const steps=await plot.locator('[data-kind]').evaluateAll(ns=>ns.map(n=>[n.dataset.kind,n.innerText]));
  assert.equal(steps.length,branch.length-1);
  for(const [i,[kind,text]] of steps.entries()){
    assert.equal(kind,branch[i+1].kind);
    assert(text.includes(branch[i+1].reason));
  }
  if(!protectedMode){
    assert(await plot.locator('[data-related]').count()>0);
    assert(await plot.locator('[data-place-ref]').count()>0);
    if(width===375&&size===16){
      await enter(plot.locator('details:has([data-place-ref])>summary'));
      const place=plot.locator('[data-place-ref]').first();
      const related=plot.locator('[data-related]').first();
      const target=await related.getAttribute('data-related');
      assert.notEqual(target,story.id);
      for(const [link,destination] of [[place,'#v-atlas'],[related,'.plot[open][data-cycle='+target+']']]){
        await center(link);
        const scroll=await page.evaluate(()=>scrollY);
        await enter(link);
        await page.locator(destination).waitFor();
        await page.goBack();
        await link.and(page.locator(':focus')).waitFor();
        assert.equal(await page.evaluate(()=>scrollY),scroll);
        assert(await focused(link));
      }
    }
  }else{
    assert.equal(await plot.locator('[data-place-ref]').count(),0);
    assert.doesNotMatch(await plot.textContent(),/подкупить начальника стражи/);
  }
  const key='q-'+version.facts[0];
  const plotTask=await practice(plot,key);
  const otherKey=book==='k'?'q-d6':'q-k46i';
  assert.equal(await plot.locator('[data-task='+otherKey+']').count(),0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const event=plot.locator('[data-plot='+version.id+']');
  await center(event);
  const top=await page.evaluate(()=>scrollY);
  await enter(event);
  const dialog=page.getByRole('dialog',{name:scene.title});
  await dialog.waitFor();
  assert(await dialog.evaluate(n=>n.offsetHeight===innerHeight&&n.offsetWidth===innerWidth));
  assert(await focused(dialog.getByLabel('Закрыть эпизод')));
  assert(await dialog.locator('[data-art=episode-labyrinth-thread]').isVisible());
  assert.equal(await dialog.locator('[data-version]').getAttribute('data-version'),version.id);
  assert((await dialog.innerText()).includes(version.summary));
  for(const name of ['Тесей','Ариадна','Минотавр'])assert(await dialog.getByRole('button',{name,exact:true}).isVisible());
  assert.equal(await dialog.locator('[data-place-ref]').count()>0,!protectedMode);
  const task=await practice(dialog,key);
  assert.equal(await task.innerText(),await plotTask.innerText());
  assert.deepEqual(await dialog.locator('[data-task]').evaluateAll(ns=>ns.map(n=>n.dataset.task).sort()),
    scene.questions.filter(q=>q.sources.every(k=>version.facts.includes(k))).map(q=>q.key).sort());
  assert(await dialog.evaluate(n=>n.scrollWidth<=n.clientWidth));
  if(width===375&&size===16){
    const batch=dialog.getByRole('button',{name:/^Все вопросы ·/});
    await center(batch);
    const offset=await dialog.evaluate(n=>n.scrollTop);
    await enter(batch);
    await page.locator('#studyStart').waitFor();
    assert.equal(await dialog.isVisible(),false);
    assert.equal(await page.inputValue('#v-study [aria-label="Содержание"]'),'tasks');
    await page.goBack();
    await batch.and(page.locator(':focus')).waitFor();
    assert.equal(await dialog.evaluate(n=>n.scrollTop),offset);
  }
  const i=branch.findIndex(s=>s.version===version.id);
  for(const step of [branch[i-1],branch[i+1]]){
    const jump=dialog.locator('[data-next='+step.version+']');
    await center(jump);
    const offset=await dialog.evaluate(n=>n.scrollTop);
    await enter(jump);
    await page.locator('.episode[open] [data-version='+step.version+']').waitFor();
    await enter(page.getByLabel('Назад к эпизоду'));
    await task.waitFor();
    assert.equal(await dialog.evaluate(n=>n.scrollTop),offset);
    assert(await focused(jump));
  }
  await page.goBack();
  await event.and(page.locator(':focus')).waitFor();
  assert.equal(await page.evaluate(()=>scrollY),top);
  assert(await focused(event));
  const batch=plot.getByRole('button',{name:/^Все вопросы ·/});
  await center(batch);
  const y=await page.evaluate(()=>scrollY);
  await enter(batch);
  assert.equal(await page.inputValue('#v-study [aria-label="Содержание"]'),'tasks');
  assert.match(await page.innerText('#v-study'),/Тесей/);
  await page.goBack();
  await batch.and(page.locator(':focus')).waitFor();
  assert.equal(await page.evaluate(()=>scrollY),y);
  const question=await plotTask.innerText();
  await enter(plotTask);
  await page.locator('#v-study').getByText(question,{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log(width,colorScheme,size,version.id,protectedMode?'read':'all',top);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const scheme of ['light','dark'])
      for(const size of [16,20])await check(browser,width,scheme,size);
    await check(browser,375,'light',16,true);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
