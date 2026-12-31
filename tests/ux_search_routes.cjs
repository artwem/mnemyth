'use strict';
const openMenu=require('./menu.cjs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');

async function importKun(page,edition){
  const file=fs.readdirSync('books').find(name=>name.startsWith('K')&&name.endsWith('.epub'));
  assert(file,'Для --books нужен EPUB Куна в books/');
  const buffer=fs.readFileSync('books/'+file);
  if(edition==='other')buffer[10]^=1; // Меняем время ZIP только в памяти.
  await openMenu(page,'library');
  await page.setInputFiles('#importEPUB',{name:'test.epub',mimeType:'application/epub+zip',buffer});
  await page.locator('#readerStatus').filter({hasText:edition==='exact'?'Точные отсылки доступны':'Другое издание'}).waitFor();
  await page.click('.brand');
}

async function check(browser,header,scenario,edition='missing'){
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
    if(edition!=='missing')await importKun(page,edition);
    if(header){
      await click('.primary-nav [data-tab=cards]');
      await click('#findAtlas');
      await panel.waitFor();
    }
    console.log(header?'Шапка':'Главная',scenario.name,edition);
    await scenario({page,find,click,query,hits,position,center,restored,y,focused,edition,panel});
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
  assert.equal(await find('#profile .identity h2').innerText(),'Ахилл');
  assert.equal(await find('#profile .card-role').innerText(),'герой ахейцев');
  assert.equal(await find('dialog[open]').count(),0);
  // У длинного описания проверяем только начало первой строки.
  for(const selector of ['.identity h2','.card-role','.note']){
    const row=find('#profile '+selector).first();
    const visible=await row.evaluate(el=>{
      const range=document.createRange();
      range.selectNodeContents(el);
      const first=range.getClientRects()[0];
      return first&&first.top>=0&&first.bottom<=innerHeight&&el.contains(document.elementFromPoint(first.x+3,first.y+first.height/2));
    });
    console.log(selector,'видно сразу',visible);
    assert(visible,selector);
  }
  const pedigree=find('#profile [data-act=pedigree]');
  await center(pedigree);
  const profile=await y();
  await pedigree.click();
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
  await focused(pedigree);
  assert.equal(await y(),profile);
  await page.goBack();
  await restored(hero,'Ахилл',top);
  console.log('Эак → ветвь Пелея → Ахилл',before,top);
}

async function sourceTarget({page,find,edition},file,paragraph,term){
  if(edition==='exact'){
    const target=find('#readerContent .target[data-para="'+paragraph+'"]');
    await target.waitFor();
    assert.match(await target.innerText(),term);
    await page.waitForFunction(()=>{
      const el=document.querySelector('#readerContent .target');
      const rect=el.getBoundingClientRect();
      return rect.top<innerHeight&&rect.bottom>document.querySelector('.reader-nav').getBoundingClientRect().bottom;
    });
    assert.equal(await page.evaluate(()=>readerNavigation.snapshot().place.file),'OPS/'+file);
  }else{
    await find('#readerStatus').filter({hasText:edition==='missing'?/Импортируй «Кун»/:/издание не совпадает/}).waitFor();
    assert(!await find('#reader').isVisible());
  }
  await page.goBack();
}

async function episodeSource(ctx){
  const {query,page,find,center,position,restored,focused}=ctx;
  await query.fill('Одиссей Полифем');
  await page.waitForFunction(()=>!document.querySelector('#globalCount').textContent.includes('Ищу'));
  const episode=find('#globalResults [data-key=escape-polyphemus]');
  await center(episode);
  const top=await position();
  await episode.click();
  const dialog=find('.episode[open][data-episode=escape-polyphemus]');
  const ref=dialog.getByLabel(/абзац 31/).first();
  await center(ref);
  const before=await dialog.evaluate(el=>el.scrollTop);
  assert(before>0);
  await ref.click();
  await sourceTarget(ctx,'ch1-30.xhtml',31,/Посейдона/);
  await focused(ref);
  assert.equal(await dialog.evaluate(el=>el.scrollTop),before);
  await page.goBack();
  await restored(episode,'Одиссей Полифем',top);
  console.log('§ 31 → эпизод → выдача',before,top);
}

async function father(ctx){
  const {query,page,hits,find,center,position,restored}=ctx;
  await query.fill('отец Ахилла');
  await page.waitForFunction(()=>!document.querySelector('#globalCount').textContent.includes('Ищу'));
  const answer=hits.first();
  assert.equal(await answer.getAttribute('data-key'),'peleus');
  assert.equal(await answer.getAttribute('data-books'),'kht');
  assert.equal(await hits.and(find('[data-answer]')).count(),1);
  assert.match(await answer.innerText(),/Пелей/);
  assert.match(await answer.locator('.source-books').innerText(),/Кун.*Герои.*Троя/s);
  const refs=find('#globalResults [data-source-book]');
  assert.deepEqual(await refs.allTextContents(),['Кун · §41','Герои · §108','Троя · §48']);
  const ref=refs.and(find('[data-source-book=k]'));
  await center(ref);
  const top=await position();
  await ref.click();
  await sourceTarget(ctx,'ch1-19.xhtml',41,/Пеле/);
  await restored(ref,'отец Ахилла',top);
  console.log('§ 41 → источник Пелея',top);
}

async function details({query,hits,find,page,click}){
  await query.fill('лабиринт');
  const first=await hits.evaluateAll(nodes=>nodes.slice(0,5).map(el=>({
    key:el.dataset.key,detail:el.querySelector('span').innerText
  })));
  for(const keys of [['theseus','ariadne','minotaur','daedalus'],['labyrinth-thread','asterion-labyrinth','knossos-song']]){
    const index=first.findIndex(hit=>keys.includes(hit.key)&&/лабиринт/i.test(hit.detail));
    assert(index>=0,JSON.stringify(first));
    console.log('Лабиринт',index+1,first[index].key);
  }
  await query.fill('отец Ахилла');
  for(const mode of ['names','read']){
    if(!await find('#visibility').isVisible())await click('#searchFilters summary');
    await page.selectOption('#visibility',mode);
    assert.equal(await find('#globalResults [data-answer],#globalResults [data-source-book]').count(),0);
    assert.doesNotMatch(await find('#globalResults').innerText(),/отец Ахилла/i);
  }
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
  const family=find('#profile [data-act=family]');
  await family.click();
  const laius=find('#profile .person-row[data-person=laius]');
  await center(laius);
  const profile=await y();
  await laius.click();
  assert.equal(await find('#sheetTitle').innerText(),'Лай');
  await page.goBack();
  await focused(laius);
  assert.equal(await y(),profile);
  await laius.click();
  await click('#fullCard');
  await find('#profile [data-fav=laius]').waitFor();
  await page.goBack();
  await focused(laius);
  assert.equal(await y(),profile);
  await page.goBack();
  await focused(family);
  await page.goBack();
  await restored(oedipus,'Меропа',top);
  assert.deepEqual(await keys(),initial);
  console.log('Лай → Эдип → Меропа',profile,top,initial);
}

async function ithaca({page,query,find,click,center,position,restored,panel}){
  await query.fill('Итака');
  const place=find('#globalResults [data-type=place] [data-key=Итака]');
  await center(place);
  // Точное совпадение теперь вверху. Проверяем возврат после небольшой прокрутки.
  await panel.evaluate(el=>(el.open?el:window).scrollBy(0,50));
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
    for(const header of [false,true]){
      for(const scenario of [achilles,details,merope,ithaca])await check(browser,header,scenario);
      for(const edition of process.argv.includes('--books')?['missing','other','exact']:['missing']){
        await check(browser,header,episodeSource,edition);
        await check(browser,header,father,edition);
      }
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
