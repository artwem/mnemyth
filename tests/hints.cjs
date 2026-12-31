'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const openMenu=require('./menu.cjs');
const {profile}=require('./profile.cjs');

async function check(browser){
  const page=await browser.newPage({viewport:{width:375,height:720},reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  const study=page.locator('#v-study');
  const press=name=>study.getByRole('button',{name,exact:true}).click();
  await openMenu(page,'study');
  await study.locator('.advanced summary').click();
  await study.getByLabel('Формат').selectOption('list');
  await press('Начать · 4');
  for(let i=0;i<4;i++){
    const title=await study.locator('h2').first().innerText();
    const q=await page.evaluate(title=>catalog.questions.find(q=>q.question===title),title);
    const options=study.locator('.learn-answer');
    const before=await options.allTextContents();
    const wrong=before.filter(v=>!q.answers.includes(v));
    for(const v of wrong)await press(v);
    await press('Подсказка');
    assert.deepEqual(await options.allTextContents(),before);
    await press('Исключить неверный вариант');
    const after=await options.allTextContents();
    assert.equal(after.length,before.length-1);
    assert.ok(q.answers.every(v=>after.includes(v)));
    assert.ok(await study.getByRole('button',{name:'Проверить',exact:true}).isDisabled());
    for(const v of wrong.filter(v=>after.includes(v)))await press(v);
    for(const v of q.answers)await press(v);
    await press('Проверить');
    await study.getByText('Вспомнил с подсказкой. Ступень сохранена.').waitFor();
    const review=(await profile(page)).learning.reviews[q.key];
    assert.equal(review.stage,0);
    assert.deepEqual(review.history[0].slice(1),[true,true]);
    await press(i===3?'Итоги':'Дальше →');
  }
  await press('Завершить');
  await study.locator('.advanced summary').click();
  await study.getByLabel('Формат').selectOption('');
  await study.getByLabel('Длина раунда').selectOption('Infinity');
  await page.click('#freeMode');
  await press('Начать · 2997');
  // Один свободный раунд без записи оставшихся ответов в хранилище.
  const count=await page.evaluate(()=>{
    const box=document.querySelector('#v-study');
    const byText=new Map(catalog.questions.map(q=>[q.question,q]));
    const button=text=>Array.from(box.querySelectorAll('button')).find(b=>b.textContent===text);
    const click=text=>{
      const b=button(text);
      if(!b||b.disabled)throw Error(text+' / '+box.innerText.slice(0,200));
      b.click();
    };
    const seen=new Set();
    let n=0,illustrations=0;
    while(n<2997){
      const title=box.querySelector('h2').textContent;
      if(box.querySelector('.review-art'))throw Error('Иллюстрация до ответа · '+title);
      const q=byText.get(title);
      if(q)seen.add(q.key);
      click('Подсказка');
      if(q&&!box.textContent.includes(q.hints[0]))throw Error(q.key);
      if(q?.kind==='list'){
        click('Исключить неверный вариант');
        for(const v of q.answers)click(v);
        click('Проверить');
      }else if(['order','match'].includes(q?.kind)){
        click(q.labels?'Соединить первую пару':'Поставить первое событие');
        for(const v of q.choices.slice(1))click(v);
        click('Проверить');
      }else{
        click('Ещё подсказка');
        if(q&&!box.textContent.includes(q.hints[1]))throw Error(q.key);
        if(q?.mask||button('Первая буква и длина'))click('Первая буква и длина');
        click('Показать ответ');
        click('Вспомнил');
      }
      if(!Array.from(box.querySelectorAll('h2')).some(h=>h.textContent==='Верно'))throw Error(title);
      const art=box.querySelector('.review-art [data-art]');
      if(art){
        if(q&&!q.people.includes(art.dataset.art))throw Error('Чужая иллюстрация · '+title);
        illustrations++;
      }
      if(q&&!box.querySelector('button[aria-label^="В избранное ·"]'))throw Error(q.key);
      n++;
      click(n===2997?'Итоги':'Дальше →');
    }
    return {questions:seen.size,illustrations};
  });
  assert.equal(count.questions,2723);
  assert(count.illustrations>0);
  assert.equal(Object.keys((await profile(page)).learning.reviews).length,4);
  assert.deepEqual(errors,[]);
  console.log('All 2997 questions, lists, assistance and review links OK');
}
(async()=>{
  const browser=await chromium.launch();
  try{await check(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
