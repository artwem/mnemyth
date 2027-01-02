'use strict';
const openMenu=require('./menu.cjs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {profile}=require('./profile.cjs');

async function check(browser,width,colorScheme){
  const page=await browser.newPage({viewport:{width,height:730},colorScheme,reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.addStyleTag({content:'html {font-size:125% !important}'});
  const fit=async()=>assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  const feed=page.locator('#v-facts'),dialog=page.locator('.episode[open]');
  const press=name=>feed.getByRole('button',{name,exact:true}).click();
  const close=async()=>{
    await dialog.getByLabel('Закрыть эпизод').click();
    await dialog.waitFor({state:'hidden'});
  };
  const cards=feed.locator('[data-fact]');
  const click=async s=>{
    if(s.startsWith('[data-plot=')){
      const plot=page.locator(s).first().locator('xpath=ancestor::details');
      if(!await plot.evaluate(d=>d.open))await plot.locator(':scope > summary').click();
    }
    await page.click(s);
  };
  await click('.primary-nav [data-tab=facts]');
  assert.equal(await feed.locator('.plot').count(),67);
  assert.equal(await feed.locator('.story-era').count(),10);
  assert.equal(await feed.locator('.plot').first().getAttribute('data-cycle'),'uranus-fall');
  await feed.locator('input').fill('Персей');
  assert(await feed.locator('[data-cycle=perseus]').isVisible());
  assert(!await feed.locator('[data-cycle=uranus-fall]').isVisible());
  await press('Детали');
  const first=await cards.first().getAttribute('data-fact');
  await cards.first().locator('.story-text').evaluate(e=>e.scrollIntoView({block:'center'}));
  await cards.last().evaluate(e=>e.scrollIntoView());
  await press('Сюжеты');
  await fit();
  assert.equal(await feed.locator('[data-plot]').count(),787);
  const cycles=feed.getByLabel('Сюжет',{exact:true});
  await cycles.selectOption({label:'Персей'});
  assert.equal(await feed.locator('.plot').count(),1);
  assert.equal(await feed.locator('.plot h3').count(),2);
  await click('[data-plot=danae-rain-h]');
  await dialog.getByText(/Детали и источники/).click();
  await dialog.locator('details button').first().click();
  await cards.waitFor();
  await page.goBack();
  await dialog.locator('details[open]').waitFor();
  await close();
  assert.equal(await cycles.locator('option:checked').innerText(),'Персей');
  await cycles.selectOption('');
  await click('[data-plot=danae-rain-h]');
  await click('[data-next=danae-box-h]');
  assert.match(await dialog.innerText(),/плач Персея/);
  await click('[data-next=dictys-catch-h]');
  assert.match(await dialog.innerText(),/сети Диктиса/);
  await click('[data-next=polydectes-visits-h]');
  await click('[data-next=polydectes-demand-h]');
  await click('[data-next=danae-gorgons-h]');
  assert.match(await dialog.innerText(),/Стено и Эвриала/);
  await fit();
  await close();
  await click('[data-plot=dictys-farewell-h]');
  await click('[data-next=dodona-siblings-h]');
  await click('[data-next=graeae-eye-h]');
  assert.match(await dialog.innerText(),/гарпу и эгиду/);
  await click('[data-next=dodona-oaks-h]');
  assert.match(await dialog.innerText(),/Лесбос/);
  await click('[data-next=graeae-scent-h]');
  assert.match(await dialog.innerText(),/Пемфредо/);
  await click('[data-next=graeae-bargain-h]');
  assert.match(await dialog.innerText(),/у берегов Ливии/);
  await fit();
  await close();
  for(const [from,to,detail] of [
    ['misia-delay-h','medusa-shield-h',/колпак Аида/],
    ['extra-labours-h','antaeus-earth-h',/Антеем/],
    ['chimera-deer-h','chimera-flight-h',/свинец/],
    ['orpheus-condition-h','eurydice-steps-h',/десяти шагах/],
    ['idmon-warning-h','mysia-oar-h',/Калаида/],
    ['mysia-oar-h','hylas-search-h',/Киос/],
    ['boar-first-blood-h','meleager-end-h',/полено/],
    ['laius-killer-h','two-shepherds-h',/Стратон/],
    ['bronze-reflection-h','asterion-horn-h',/Астерион/]
  ]){
    await click('[data-plot='+from+']');
    await click('[data-next='+to+']');
    assert.match(await dialog.innerText(),detail);
    await fit();
    await close();
  }
  await click('[data-plot=priam-guide-k]');
  await click('[data-next=hector-ransom-k]');
  assert.match(await dialog.innerText(),/десять дней/);
  assert(!/двенадцати днях/.test(await dialog.innerText()));
  await fit();
  await close();
  await click('[data-plot=rhea-stone-m]');
  await click('[data-next=zeus-cave-m]');
  assert.match(await dialog.innerText(),/Адамантея/);
  assert.equal(await dialog.locator('[data-version]').count(),1);
  await fit();
  await close();
  await click('[data-plot=cerberus-terms-k]');
  await click('[data-next=antaeus-earth-k]');
  await click('[data-next=atlas-burden-k]');
  assert.match(await dialog.innerText(),/подушку для плеч/);
  assert.equal(await dialog.locator('[data-version]').count(),1);
  assert.equal(await dialog.locator('[data-task=xZ05]').count(),0);
  await fit();
  await close();
  await click('[data-plot=areopagus-k]');
  await click('[data-next=taurian-prisoners-k]');
  assert.match(await dialog.innerText(),/изображением Артемиды/);
  await close();
  for(const book of ['t','k']){
    await click('[data-plot=achilles-armor-'+book+']');
    await click('[data-next=ajax-night-'+book+']');
    assert.equal(await dialog.locator('[data-version]').count(),1);
    assert.equal(await dialog.locator('[data-version]').getAttribute('data-version'),'ajax-night-'+book);
    await click('[data-next=ajax-burial-'+book+']');
    assert.equal(await dialog.locator('[data-version]').getAttribute('data-version'),'ajax-burial-'+book);
    await close();
  }
  await press('Детали');
  await feed.locator('input').fill('Сокровища, которые сдули надежду');
  await press('Эпизод · Подарок повелителя ветров');
  await click('[data-next=return-aeolus-k]');
  assert.match(await dialog.innerText(),/Прямая причина/);
  await dialog.getByText(/Детали и источники/).click();
  await dialog.getByLabel(/абзац 34/).click();
  await click('#studyReturn');
  await dialog.locator('details[open]').waitFor();
  await dialog.getByLabel('Назад к эпизоду').click();
  await close();
  assert.equal(await cards.getAttribute('data-fact'),'o4');
  await cards.getByText('Связанные истории').click();
  assert.match(await cards.innerText(),/вырвавшиеся ветры/);
  await cards.getByText(/Второй приём у Эола/).click();
  await press('← Вернуться');
  assert.equal(await cards.getAttribute('data-fact'),'o4');
  await press('Детали');
  const groups=feed.locator('.fact-groups summary');
  await groups.click();
  await feed.getByText(/Когда видимость обманывает/).click();
  const history=[];
  for(let i=0;i<4;i++){
    assert.equal(await cards.count(),1);
    history.push(await cards.getAttribute('data-fact'));
    await fit();
    await press(i===3?'Завершить подборку':'Следующая история →');
  }
  assert.equal(new Set(history).size,4);
  assert.match(await feed.innerText(),/Подборка завершена/);
  await press('← Вернуться');
  await feed.locator('.fact-groups[open]').waitFor();
  await press('Удивить меня');
  const random=new Set();
  for(let i=0;i<5;i++){
    assert.equal(await cards.count(),1);
    random.add(await cards.getAttribute('data-fact'));
    await press(i===4?'Завершить подборку':'Следующая история →');
  }
  assert.equal(random.size,5);
  await press('← Вернуться');
  await feed.locator('.fact-groups[open]').waitFor();
  assert(!(await profile(page)).learning?.seen.includes(first));
  await feed.getByText('Одиссей и Тесей · 50').click();
  await press('← Вернуться');
  await feed.locator('.collection-list').waitFor();
  await press('Сюжеты');
  await press('Галерея');
  const grid=feed.locator('[data-picture]');
  const ids=require('../data/episodes.json').map(e=>'episode-'+e.id);
  assert.equal(await grid.count(),877);
  await cycles.selectOption('perseus');
  assert(await grid.count()>0&&await grid.count()<877);
  await cycles.selectOption('');
  await fit();
  await grid.first().click();
  const frame=feed.locator('.picture-frame');
  const zoom=feed.getByLabel('Сбросить масштаб');
  await fit();
  await press('Предыдущая иллюстрация');
  await frame.locator('[data-art='+ids.at(-1)+']').waitFor();
  await frame.press('ArrowRight');
  await frame.locator('[data-art='+ids[0]+']').waitFor();
  const bounds=await frame.boundingBox();
  const x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2;
  const session=await page.context().newCDPSession(page);
  const touch=(type,...xs)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map(x=>({x,y}))});
  await touch('touchStart',x+55);
  await touch('touchMove',x-55);
  await touch('touchEnd');
  await frame.locator('[data-art='+ids[1]+']').waitFor();
  await touch('touchStart',x-40,x+40);
  await touch('touchMove',x-60,x+60);
  await touch('touchEnd');
  await feed.getByText('150%').waitFor();
  await press('Увеличить');
  assert.equal(await zoom.innerText(),'200%');
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x-65,y);
  await page.mouse.up();
  const transform=()=>frame.locator('[data-art='+ids[1]+']').evaluate(n=>n.style.transform);
  const panned=await transform();
  assert.match(panned,/translate\(-/);
  await press('Открыть эпизод');
  assert.equal('episode-'+await dialog.getAttribute('data-episode'),ids[1]);
  await close();
  assert.equal(await transform(),panned);
  await zoom.click();
  assert.equal(await zoom.innerText(),'100%');
  await press('К галерее');
  await grid.first().waitFor();
  await grid.first().click();
  await click('.primary-nav [data-tab=home]');
  await click('.primary-nav [data-tab=facts]');
  await press('К галерее');
  await grid.first().waitFor();
  await openMenu.selectBook(page,'k');
  assert.deepEqual(await grid.evaluateAll(nodes=>nodes.map(n=>n.dataset.picture)),
    require('../data/episodes.json').filter(e=>e.versions.some(v=>v.book==='k')).map(e=>'episode-'+e.id));
  await openMenu.selectBook(page,'');
  await press('Без спойлеров · выкл');
  await feed.locator('[aria-pressed=true]:has-text("вкл")').waitFor();
  assert.match(await feed.innerText(),/Нет доступных иллюстраций/);
  assert.equal(await grid.count(),0);
  await press('Детали');
  assert(await feed.getByRole('button',{name:'Удивить меня'}).isDisabled());
  assert.match(await feed.innerText(),/Нет доступных историй/);
  await press('Сюжеты');
  assert.equal(await feed.locator('[data-plot]').count(),0);
  await openMenu(page,'settings','protection');
  await click('#readingSettings [data-book=k]');
  await page.locator('.chapter-checklist input').nth(122).check();
  await page.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 1 из")');
  await click('#chapterProgress button:has-text("Готово")');
  await click('#closeOptions');
  assert.equal(await feed.locator('[data-plot]').count(),7);
  assert(!/Аякс|доспехи/.test(await feed.innerText()));
  await press('Детали');
  await groups.click();
  await feed.getByText('Когда видимость обманывает · 2').click();
  await press('Отметить просмотр');
  await cards.getByText('Просмотрен',{exact:true}).waitFor();
  await press('Следующая история →');
  assert.equal(await cards.getAttribute('data-fact'),'o4');
  if(width===375){
    await cards.locator('.story-text').evaluate(e=>e.scrollIntoView({block:'center'}));
    await cards.getByText('Просмотрен',{exact:true}).waitFor();
    const learning=(await profile(page)).learning;
    assert.equal(learning.factViews.o4.count,1);
    assert(!learning.seen.includes(first));
    await page.evaluate(async()=>{
      const store=await userStorage.open(),at=Date.now()-14*86400000;
      await store.update(data=>{
        const state=data.learning;
        state.reviews['q-o3']=recordReview(null,false,false,at);
        state.reviews['q-o1']={...recordReview(null,true,false,at),stage:5};
        state.reviews['q-k110a-v2']=recordReview(null,false,false,at);
      });
      store.close();
    });
    await page.reload();
    await click('.primary-nav [data-tab=study]');
    await page.getByRole('button',{name:'Давно не встречались · 2'}).click();
    assert.equal(await cards.getAttribute('data-fact'),'o3');
    assert.equal(await cards.locator('.story-status').innerText(),'Проверен');
    await press('Следующая история →');
    assert.equal(await cards.getAttribute('data-fact'),'o1');
    assert.equal(await cards.locator('.story-status').innerText(),'Освоен');
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Stories OK',width,colorScheme);
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])await check(browser,width,theme);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
