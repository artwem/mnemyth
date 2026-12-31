'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');

async function check(browser,header,scenario){
  const page=await browser.newPage({offline:true,viewport:{width:375,height:670},colorScheme:'light',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(5000);
  const find=s=>page.locator(s);
  const click=s=>find(s).click();
  const query=find('#homeSearch');
  const hits=find('#globalResults .search-hit');
  const panel=find('#atlasSearchPanel');
  const y=()=>page.evaluate(()=>scrollY);
  const position=()=>header?panel.evaluate(el=>el.scrollTop):y();
  const center=el=>el.evaluate(n=>n.scrollIntoView({block:'center'}));
  const focused=el=>el.and(find(':focus')).waitFor();
  const restored=async(el,text,top)=>{
    await focused(el);
    assert.equal(await query.inputValue(),text);
    assert.equal(await position(),top);
    if(header)assert(await panel.isVisible());
  };
  try{
    await page.goto(pathToFileURL('index.html').href);
    await page.waitForFunction(()=>window.mnemTab);
    if(header){
      await click('.primary-nav [data-tab=cards]');
      await click('#findAtlas');
      await panel.waitFor();
    }
    console.log(header?'Шапка':'Главная',scenario.name);
    await scenario({page,find,click,query,hits,position,center,restored,y,focused});
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}

async function achilles({page,find,click,query,hits,position,center,restored,y,focused}){
  assert(await query.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.top>=0&&r.bottom<=innerHeight&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;
  }));
  await query.fill('Ахилл');
  const hero=hits.first();
  assert.equal(await hero.getAttribute('data-key'),'achilles');
  const top=await position();
  await hero.click();
  await find('#sheetTitle').waitFor();
  assert.equal(await find('#sheetTitle').innerText(),'Ахилл');
  assert.equal(await find('.person-sheet .card-role').innerText(),'герой ахейцев');
  // У длинного описания проверяем только начало первой строки.
  for(const selector of ['#sheetTitle','.card-role','.note']){
    const row=find('.person-sheet '+selector).first();
    const visible=await row.evaluate(el=>{
      const range=document.createRange();
      range.selectNodeContents(el);
      const first=range.getClientRects()[0];
      return first&&first.top>=0&&first.bottom<=innerHeight&&el.contains(document.elementFromPoint(first.x+3,first.y+first.height/2));
    });
    console.log(selector,'видно сразу',visible);
    assert(visible,selector);
  }
  await click('#centerTree');
  const tree=find('#personaltree');
  const branch=tree.locator('[data-expand=peleus]');
  await branch.click();
  const aeacus=tree.locator('[data-person=aeacus]').first();
  await center(aeacus);
  const before=await y();
  await aeacus.click();
  await click('#centerTree');
  await tree.locator('.focus[data-person=aeacus]').waitFor();
  await page.goBack();
  await focused(aeacus);
  assert.equal(await branch.getAttribute('aria-expanded'),'true');
  assert.equal(await y(),before);
  await page.goBack();
  await restored(hero,'Ахилл',top);
  console.log('Эак → ветвь Пелея → Ахилл',before,top);
}

async function details({query,hits,find}){
  // Известные расхождения c52b0c6. При исправлении заменить на проверку нового ответа.
  await query.fill('отец Ахилла');
  assert.equal(await hits.first().getAttribute('data-key'),'amyntor');
  assert.match(await hits.first().innerText(),/отец Феникса/);
  assert.equal(await find('#globalResults [data-key=peleus]').count(),0);
  console.log('Нет прямого ответа «Пелей». Первый результат',await hits.first().innerText());
  await query.fill('лабиринт');
  assert.equal(await hits.first().getAttribute('data-key'),'daedalus');
  assert.match(await hits.first().innerText(),/создатель лабиринта/);
  const keys=await hits.evaluateAll(nodes=>nodes.map(el=>el.dataset.key));
  const episode=find('#globalResults [data-type=episode] .search-hit').first();
  assert.equal(await episode.getAttribute('data-key'),'asterion-labyrinth');
  assert.equal(keys.indexOf('asterion-labyrinth')+1,9);
  assert.doesNotMatch(await episode.innerText(),/лабиринт/i);
  console.log('Лабиринт, позиция первого эпизода',keys.indexOf('asterion-labyrinth')+1,await episode.innerText());
}

async function merope({page,find,query,click,center,position,restored,y,focused}){
  await query.fill('Меропа');
  const people=find('#globalResults [data-type=person]');
  const oedipus=people.locator('[data-key=oedipus]');
  assert.equal(await oedipus.count(),0);
  await people.getByRole('button',{name:'Показать ещё'}).click();
  const keys=()=>people.locator('.search-hit').evaluateAll(nodes=>nodes.map(el=>el.dataset.key));
  const initial=await keys();
  await center(oedipus);
  const top=await position();
  assert(top>0);
  await oedipus.click();
  await click('#fullCard');
  await click('#profile [data-act=family]');
  const laius=find('#profile .person-row[data-person=laius]');
  await center(laius);
  const profile=await y();
  await laius.click();
  await find('#profile [data-fav=laius]').waitFor();
  await page.goBack();
  await focused(laius);
  assert.equal(await y(),profile);
  await page.goBack();
  await restored(oedipus,'Меропа',top);
  assert.deepEqual(await keys(),initial);
  console.log('Лай → Эдип → Меропа',profile,top,initial);
}

async function ithaca({page,query,find,click,center,position,restored}){
  await query.fill('Итака');
  const place=find('#globalResults [data-type=place] [data-key=Итака]');
  await center(place);
  const top=await position();
  assert(top>0);
  await place.click();
  await click('#v-atlas [data-act=start]');
  await click('#v-atlas [data-act=locate]');
  await find('#v-atlas .earth-map [title=Итака][aria-pressed=true]').waitFor();
  await page.goBack();
  await find('#v-atlas h1').waitFor();
  assert.equal(await find('#v-atlas h1').innerText(),'Итака');
  await page.goBack();
  await restored(place,'Итака',top);
  console.log('Карта → Итака → выдача',top);
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const header of [false,true])for(const scenario of [achilles,details,merope,ithaca]){
      await check(browser,header,scenario);
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
