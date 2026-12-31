'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');

async function check(browser,width,colorScheme){
  const page=await browser.newPage({offline:true,colorScheme,reducedMotion:'reduce',
    viewport:{width,height:width===375?670:568}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(10000);
  const click=s=>page.click(s);
  const mode=async value=>{
    await click('#moreMenu');
    await page.selectOption('#contextVisibility',value);
    await page.waitForSelector('#sections',{state:'hidden'});
  };
  const top=async s=>(await page.locator(s).first().boundingBox()).y;
  const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const recent='#homeList button';
  const reset=async()=>{
    await page.reload();
    await page.waitForSelector('#featured');
  };
  await page.clock.setFixedTime(new Date(2026,6,12,12));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForSelector('#featured');
  assert(!await page.isVisible('#homeRecent'));
  assert(!await page.isVisible('#findAtlas'));
  assert(await top('#homeSearch')<await top('#featured'));
  assert(await top('#featured')<await top('.primary-nav'));
  assert.equal(await page.locator('#featured [data-art]').count(),1);
  assert(!/трениров|Указатель|Мои знания|Факт дня|Библиотек/i.test(await page.innerText('#homeContent')));
  const first=await page.innerText('#featured');
  await click('#featured');
  await page.waitForSelector('#v-personal');
  await page.goBack();
  await page.waitForSelector(recent);
  assert.equal(await page.innerText('#featured'),first);
  await page.fill('#homeSearch','Ахилл');
  await click('#globalResults [data-key=achilles]');
  await click('#goBack');
  await click('#clearGlobal');
  assert.equal(await page.getAttribute(recent,'data-key'),'achilles');
  await page.clock.setFixedTime(new Date(2026,6,13,12));
  await reset();
  assert.notEqual(await page.innerText('#featured'),first);
  assert.equal(await page.getAttribute(recent,'data-key'),'achilles');
  assert(await top('#homeSearch')<await top(recent)&&await top(recent)<await top('#featured'));
  for(const size of [16,20]){
    await page.evaluate(n=>document.documentElement.style.fontSize=n+'px',size);
    await fit();
    const box=await page.locator(recent).first().boundingBox();
    assert(box.y+box.height<await top('.primary-nav'));
    console.log(width,colorScheme,size,'Ахилл y',Math.round(box.y));
  }
  await click(recent);
  await page.waitForSelector('#profile h2:has-text("Ахилл")');
  await page.goBack();
  await page.waitForSelector('#homeList [data-key=achilles]:focus');
  await page.waitForSelector('#dailyStory');
  if(width===375){
    await page.clock.setFixedTime(new Date(2026,6,13,13));
    await click('#dailyStory');
    await page.waitForSelector('.episode[open]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#homeList [data-kind=episode]');
    await page.clock.setFixedTime(new Date(2026,6,13,14));
    await page.fill('#homeSearch','Итака');
    await click('#globalResults [data-key=Итака]');
    await click('#v-atlas [data-act=start]');
    await page.waitForSelector('#v-atlas h1');
    await reset();
    assert.deepEqual(await page.locator(recent).evaluateAll(ns=>ns.map(n=>n.dataset.kind)),['place','episode','person']);
    await fit();
    await click('#allHistory');
    await page.waitForSelector('[data-saved=history][aria-pressed=true]');
    assert.equal(await page.innerText('#favList>button:first-child'),'Итака');
    await click('#favoritesBack');
    await page.waitForSelector('#featured');
    for(const book of ['m','h','t','k']){
      await menu.selectBook(page,book);
      assert(await page.evaluate(book=>{
        const id=$('featured').dataset.person;
        const text=$('featured').querySelector('.detail')?.textContent;
        const story=$('dailyStory').textContent;
        return L.some(p=>p.id===id)&&catalog.facts.some(f=>f.book===book&&f.people.includes(id)&&
          f.fact===text&&DATA.episodes.some(e=>story.endsWith(e.title)&&e.versions.some(v=>v.facts.includes(f.key)&&v.people.includes(id))));
      },book),book);
    }
    await mode('names');
    assert.equal(await page.locator('#homeContent [data-art],#homeList [data-kind]:not([data-kind=person]),#featured .detail').count(),0);
    assert(!await page.isVisible('#dailyStory'));
    await click('#surprise');
    await page.waitForSelector('#v-personal');
    assert.equal(await page.locator('#profile [data-art]').count(),0);
    await page.goBack();
    await page.waitForSelector('#featured');
    await mode('read');
    assert.equal(await page.locator('#homeContent button:visible').count(),0);
    assert(await page.isVisible('#homeSearch'));
    await menu(page,'settings');
    await click('#readingSettings [data-book=k]');
    await page.locator('.chapter-checklist input').nth(122).check();
    await page.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 1 из")');
    await click('#chapterProgress button:has-text("Готово")');
    await click('#closeOptions');
    await page.waitForSelector('#surprise');
    assert.equal(await page.locator('#homeContent [data-art]').count(),0);
    await page.evaluate(()=>Math.random=()=>0.999999);
    await click('#surprise');
    await page.locator('#v-facts').getByText('Удивить меня · 1 из 5').waitFor();
    const key=await page.getAttribute('#v-facts [data-fact]','data-fact');
    assert(await page.evaluate(key=>{
      const f=catalog.facts.find(x=>x.key===key);
      return f.book==='k'&&f.chapters.length===1&&f.chapters[0]==='k:ch1-30.xhtml:id122';
    },key));
  }
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [375,320,430])for(const theme of ['light','dark'])await check(browser,width,theme);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
