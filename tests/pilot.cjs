'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {profile}=require('./profile.cjs');
const openMenu=require('./menu.cjs');
const books=process.argv.includes('--books');

async function check(browser){
  const page=await browser.newPage({viewport:{width:320,height:690},reducedMotion:'reduce'});
  page.setDefaultTimeout(3000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  const study=page.locator('#v-study');
  const press=name=>study.getByRole('button',{name,exact:true}).click();
  const questions=await page.evaluate(()=>{
    document.documentElement.style.fontSize='20px';
    return pilot.questions;
  });
  assert.equal(questions.length,80);
  assert.equal(questions.filter(q=>q.mask).length,9);
  if(books){
    await openMenu(page,'library');
    const files=require('node:fs').readdirSync('books');
    await page.locator('#importEPUB').setInputFiles(['Kun','Gieroi'].map(prefix=>'books/'+files.find(f=>f.startsWith(prefix))));
    await page.waitForFunction(()=>document.querySelector('#bookList').innerText.split('Точные ссылки').length===3,null,{timeout:15000});
  }
  await openMenu(page,'study');
  await study.getByLabel('Содержание').selectOption('pilot:pilot');
  await study.getByLabel('Длина раунда').selectOption('Infinity');
  await press('Начать · 80');
  for(let i=0;i<questions.length;i++){
    const title=await study.locator('h2').first().innerText();
    const q=questions.find(item=>item.question===title);
    assert.ok(q,title);
    const multi=['match','order'].includes(q.kind);
    assert.equal(q.hints.length,multi?1:2,q.key);
    assert.ok(q.hints.every(h=>h.trim()&&!h.toLowerCase().includes(q.choices[0].toLowerCase())),q.key);
    assert.ok(!(await study.innerText()).includes(q.hints[0]));
    await press('Подсказка');
    assert.ok((await study.innerText()).includes(q.hints[0]));
    if(multi){
      await press(q.choices[1]);
      await press(q.labels?'Соединить первую пару':'Поставить первое событие');
      await press('Отменить шаг');
      assert.equal(await study.locator('.learn-answer').count(),q.choices.length-1);
      for(const value of q.choices.slice(1))await press(value);
      await press('Проверить');
    }else{
      await press('Ещё подсказка');
      assert.ok((await study.innerText()).includes(q.hints[1]));
      if(q.mask){
        await press('Первая буква и длина');
        assert.ok((await study.innerText()).includes(q.mask));
      }else assert.equal(await study.getByText('Первая буква и длина').count(),0);
      await press('Показать ответ');
      await press('Вспомнил');
    }
    await study.getByText('Вспомнил с подсказкой. Ступень сохранена.').waitFor();
    const sources=study.getByText('Источники и подробности',{exact:true});
    assert(!await study.locator('button').filter({hasText:' · § '}).first().isVisible(),q.key);
    await sources.click();
    const text=await study.innerText();
    for(const ref of q.refs||[q.ref])assert.ok(text.includes(ref.c+' · § '+ref.p+' ↗'),q.key);
    if(books&&['x1','x28'].includes(q.key)){
      for(const ref of q.refs){
        await study.getByRole('button').filter({hasText:ref.c+' · § '+ref.p+' ↗'}).click();
        await page.locator('#readerContent .target[data-para="'+ref.p+'"]').waitFor();
        await page.click('#studyReturn');
        await study.getByText(q.question,{exact:true}).waitFor();
      }
    }
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),q.key);
    const stars=study.locator('[aria-label^="В избранное ·"]');
    assert.equal(await stars.count(),(q.refs||[q.ref]).length,q.key);
    if(q.key==='q-n1'){
      await stars.first().click();
      await study.locator('[aria-pressed=true][aria-label^="В избранное ·"]').waitFor();
      assert.deepEqual((await profile(page)).learning.stars,['n1']);
    }
    await press(i===79?'Итоги':'Дальше →');
  }
  const {reviews}= (await profile(page)).learning;
  for(const q of questions){
    assert.equal(reviews[q.key].stage,0,q.key);
    assert.deepEqual(reviews[q.key].history[0].slice(1),[true,true],q.key);
  }
  assert.deepEqual(errors,[]);
  console.log('80 pilot questions, hints, sources and reviews OK');
}
(async()=>{
  const browser=await chromium.launch();
  try{await check(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
