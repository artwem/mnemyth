'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');

// У каждого есть упоминание в отмеченной главе и как минимум одно за её пределами.
const samples=[
  ['k','ПРОИСХОЖДЕНИЕ МИРА И БОГОВ','selene','Приходит к спящему Эндимиону'],
  ['m','Тройняшки','gorgons','За застывшими улыбками'],
  ['h','Мужчины','ajax','Теламону родили сыновей'],
  ['t','Троянцы и их союзники','electraP','Среди сыновей плеяд'],
  ['',null,'ajax','Защищал в бою тела Патрокла']
];

async function markChapters(page){
  await menu(page,'settings','protection');
  for(const [book,title] of samples){
    if(!book)continue;
    await page.click('#readingSettings [data-book='+book+']');
    await page.locator('.chapter-checklist').getByLabel(title,{exact:true}).check();
    await page.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 1 из")');
    await page.click('#chapterProgress button:has-text("Готово")');
  }
  await page.click('#closeOptions');
}

async function check(browser,partial){
  const page=await browser.newPage({offline:true,viewport:{width:375,height:670},
    colorScheme:partial?'dark':'light',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  const card=page.locator('#profile');
  const setMode=async policy=>{
    await page.click('#moreMenu');
    await page.selectOption('#contextVisibility',policy);
    await page.waitForSelector('#sections',{state:'hidden'});
  };
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  if(partial)await markChapters(page);
  const done=(await profile(page)).learning?.done||[];
  assert.equal(done.length,partial?4:0);
  await page.click('.primary-nav [data-tab=cards]');
  for(const [book,,id,note] of samples){
    await menu.selectBook(page,book);
    const tile=page.locator('#out [data-person='+id+']');
    const {name,refs}=await page.evaluate(({id,done})=>{
      const person=DATA.people.find(p=>p.id===id);
      return {name:person.name,refs:person.refs.map(r=>({
        label:B[r.b]+' · '+r.c+' · § '+r.p,book:r.b,read:done.includes(chapterKey(r.b,r.f,r.anchor))
      }))};
    },{id,done});
    for(const mode of ['all','names','read']){
      const label=[book||'all books',mode,partial?'partial':'empty'].join(' ');
      console.log(label,id);
      const hidden=mode==='read'&&!partial;
      if(!hidden)await setMode(mode);
      await tile.evaluate(el=>el.scrollIntoView({block:'center'}));
      const y=await page.evaluate(()=>scrollY);
      await tile.click();
      await card.waitFor();
      if(hidden){
        // Смена защиты при открытой карточке должна убрать и саму запись из выдачи.
        await setMode('read');
        assert.match(await card.innerText(),/скрыта/);
        assert.equal(await card.locator('h2,[data-fav],[data-art],.directory-card').count(),0);
        await page.click('#goBack');
        await page.waitForSelector('#v-cards');
        assert.equal(await tile.count(),0);
        continue;
      }
      const summary=async()=>{
        assert((await card.innerText()).includes(note),label);
        if(book&&id==='ajax')assert.doesNotMatch(await card.innerText(),/Главка|Царевич Саламина/);
      };
      const protectedCard=async()=>{
        assert.equal(await card.locator('h2').first().innerText(),name.split(' (')[0]);
        assert.equal(await card.locator('.note,[data-art],[data-zoom],[data-act=family],[data-act=pedigree],[data-place-ref]').count(),0);
        if(id==='ajax')assert.doesNotMatch(await card.innerText(),/Главка|Царевич Саламина/);
        if(mode==='names'){
          assert.equal(await card.locator('.card-role,.manual-compare,[data-act=books],[data-act=stories],[data-act=versions]').count(),0);
        }
        assert(!(await card.textContent()).includes(note));
      };
      const back=async()=>{
        await page.click('#goBack');
        await tile.and(page.locator(':focus')).waitFor();
        assert.equal(await page.evaluate(()=>scrollY),y);
        assert.equal(await page.inputValue('#contextVisibility'),mode);
      };
      if(mode==='all'){
        await summary();
        assert(await card.locator('[data-art='+id+']').isVisible());
        if(!book){
          const variants=async()=>{
            const text=await card.innerText();
            assert.match(text,/Троя · Главка/);
            assert.match(text,/Герои · Перибея/);
          };
          await variants();
          await card.locator('[data-act=versions]').click();
          await variants();
          assert.match(await card.innerText(),/После поединка Гектор/);
          assert.match(await card.innerText(),/Теламону родили сыновей/);
          await page.goBack();
          await card.locator('[data-act=versions]:focus').waitFor();
        }
      }else{
        await protectedCard();
        const reveal=card.getByRole('button',{name:'Раскрыть эту карточку'});
        await reveal.click();
        await summary();
        assert.equal(await card.locator('.note .name-link').count(),0);
        if(mode==='names')assert.equal(await card.locator('.directory-card>.control').count(),0);
        await card.getByRole('button',{name:'Снова скрыть'}).click();
        await protectedCard();
        await reveal.click();
        await back();
        await tile.click();
        await protectedCard();
      }
      if(mode!=='names'){
        await card.locator('[data-act=books]').click();
        const expected=refs.filter(r=>(!book||r.book===book)&&(mode==='all'||r.read));
        assert(expected.length>0);
        const labels=(await card.locator('button').allTextContents()).filter(t=>refs.some(r=>r.label===t));
        assert.deepEqual(labels.sort(),expected.map(r=>r.label).sort(),label);
        await page.click('#goBack');
        await card.locator('[data-act=books]:focus').waitFor();
        if(mode==='read'){
          await protectedCard();
          await card.locator('[data-act=compare]').click();
          await card.locator('.manual-compare summary').click();
          const options=card.locator('.manual-compare>select');
          await options.locator('option').first().waitFor({state:'attached'});
          const candidates=await options.locator('option[value]:not([value=""])').evaluateAll(nodes=>nodes.map(n=>n.value));
          assert.deepEqual(candidates.sort(),await page.evaluate(id=>directory.candidates().map(p=>p.id).filter(k=>k!==id).sort(),id));
          if(candidates.length){
            await options.selectOption(candidates.includes('cronus')?'cronus':candidates[0]);
            assert.equal(await card.locator('.kinship,.profile-evidence,.person-row').count(),0);
            for(const ref of await card.locator('.comparison .source-link').all()){
              await ref.click();
              assert(await page.evaluate(({done,book})=>(!book||book===activeRef.b)&&
                done.includes(chapterKey(activeRef.b,activeRef.f,activeRef.anchor)),{done,book}));
              await page.click('#closeRef');
              await page.waitForFunction(()=>!history.state.layer);
            }
          }
          await page.click('#goBack');
          await card.locator('[data-act=compare]:focus').waitFor();
        }
      }
      await back();
    }
  }
  assert.deepEqual((await profile(page)).learning?.done||[],done);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch();
  try{for(const partial of [false,true])await check(browser,partial)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
