'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');

async function run(browser,old,query,button){
  const page=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:375,height:670},reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>errors.push(r.url()));
  try{
    await page.goto(pathToFileURL((old?(process.argv[2]||'work/ux10base'):'.')+'/index.html').href);
    await page.waitForFunction(()=>window.mnemTab);
    await page.evaluate(()=>document.documentElement.style.fontSize='16px');
    if(query==='Тесей'){
      if(old)await page.selectOption('#book','k');
      else await menu.selectBook(page,'k');
    }
    const length=()=>page.evaluate(()=>history.length);
    const y=()=>page.evaluate(()=>scrollY);
    const start=await length();
    const find=s=>page.locator(s).first();
    const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))));
    let taps=0,scroll=0;
    async function show(el){
      await el.waitFor();
      await settle();
      scroll+=await el.evaluate(n=>{
        if(n.closest('.primary-nav'))return 0;
        const box=n.getBoundingClientRect();
        const nav=document.querySelector('.primary-nav').getBoundingClientRect();
        const bottom=nav.top>0?Math.min(innerHeight,nav.top):innerHeight;
        const before=scrollY;
        if(box.bottom>bottom)window.scrollBy(0,Math.ceil(box.bottom-bottom));
        return Math.abs(scrollY-before);
      });
    }
    async function click(el){
      await show(el);
      const before=await el.evaluate(n=>{
        n.addEventListener('pointerdown',()=>window.pressY=scrollY,{once:true});
        return scrollY;
      });
      await el.click();
      const top=await page.evaluate(()=>window.pressY);
      scroll+=Math.abs(top-before);
      taps++;
      await settle();
      return top;
    }
    async function report(){
      console.log(old?'1.8':'2.0',query,button?'кнопка':'система',taps,await length()-start,scroll,'y',await y());
    }
    async function back(control){
      if(button)await find(control).click();
      else await page.goBack();
      await settle();
    }
    async function restored(el,top,input){
      await el.waitFor();
      await settle();
      assert.equal(await input.inputValue(),query);
      const focus=await el.evaluate(n=>n.matches(':focus'));
      console.log('возврат',top,await y(),focus);
      assert(focus);
      assert.equal(await y(),top);
    }
    const input=find('#homeSearch');
    if(query==='Тесей'){
      await click(find('.primary-nav [data-tab=facts]'));
      const search=find('#v-facts input:visible');
      await click(search);
      await search.fill(query);
      await click(find('[data-cycle=theseus] > summary'));
      const events=page.locator('[data-cycle=theseus] [data-plot]');
      assert.equal(await events.count(),10);
      const event=events.nth(5);
      assert.equal(await event.getAttribute('data-plot'),'labyrinth-thread-k');
      const top=await click(event);
      for(const id of ['minos-ring-k','black-sails-k'])assert(await find('.episode[open] [data-next='+id+']').isVisible());
      await report();
      await back('.episode[open] [aria-label="Закрыть эпизод"]');
      if(old&&!button){
        assert(await input.isVisible());
        console.log('Главная',await y(),await page.evaluate(()=>document.activeElement.tagName));
      }else await restored(event,top,search);
    }else if(old&&query.includes(' и ')){
      await click(find('.primary-nav [data-tab=parts]'));
      await click(find('#treeTabs [data-tab=kin]'));
      for(const [i,name] of query.split(' и ').entries()){
        const field=page.locator('#kinLookup input').nth(i);
        await click(field);
        await field.fill(name);
        await field.press('Enter');
        taps++;
        await settle();
      }
      assert.match(await page.innerText('.kinship'),/Брат и сестра/);
      await click(find('#kinLookup [data-relation=other]'));
      assert.match(await page.innerText('.kinship'),/— пара/);
      await report();
      await back();
      assert(await find('#treeTabs [data-tab=great][aria-current]').isVisible());
      console.log('Древо',await y(),await page.evaluate(()=>document.activeElement.tagName));
    }else{
      await click(input);
      await input.fill(query);
      await page.waitForFunction(()=>!document.querySelector('#globalCount').textContent.includes('Ищу'));
      const hits=page.locator('#globalResults .search-hit');
      await hits.first().waitFor();
      if(query==='лабиринт'||query==='отец Ахилла'){
        const targets=query==='лабиринт'?
          ['daedalus','asterion-labyrinth']:
          (old?['amyntor']:['peleus']);
        for(const key of targets){
          const hit=find('#globalResults [data-key="'+key+'"]');
          await show(hit);
          assert.match(await hit.innerText(),key==='asterion-labyrinth'&&old?/Второй Астерион/:
            query==='лабиринт'?/лабиринт/i:old?/отец Феникса/:/отец Ахилла/);
          const rank=1+(await hits.evaluateAll(ns=>ns.map(n=>n.dataset.key))).indexOf(key);
          assert(rank>0&&rank<=(query==='лабиринт'?(old?9:5):1));
          console.log(key,rank);
        }
        await report();
      }else{
        const hit=query.includes(' и ')?find('#compareQuery'):query==='Ахилл'?hits.first():find('#globalResults [data-key=Итака]');
        const top=await click(hit);
        if(query==='Ахилл'){
          const card=find(old?'dialog[open]':'#profile');
          assert.equal(await card.locator('h2').first().innerText(),'Ахилл');
          assert.match(await card.innerText(),/герой ахейцев/);
          for(const s of ['h2','.card-role','.note']){
            assert(await card.locator(s).first().evaluate(n=>{
              const range=document.createRange();
              range.selectNodeContents(n);
              const rect=range.getClientRects()[0];
              return n.contains(document.elementFromPoint(rect.x+3,rect.y+rect.height/2));
            }),s);
          }
          await report();
          await back(old?'#sheetClose':'#goBack');
        }else if(query==='Итака'){
          if(old)await click(find('#v-atlas [data-act=start]'));
          const locate=find('#v-atlas [data-act=locate]');
          const place=await click(locate);
          await find('#v-atlas .earth-map [title=Итака][aria-pressed=true]').waitFor();
          await report();
          const control='#v-atlas [data-act=back]';
          await back(control);
          assert.equal(await page.innerText('#v-atlas h1'),query);
          assert.equal(await y(),place);
          assert(await locate.evaluate(n=>n.matches(':focus')));
          await back(control);
        }else{
          const answer=await page.innerText('#kinLookup .pair-answer');
          assert.match(answer,/Брат и сестра/);
          assert.match(answer,query.startsWith('Зевс')?/Зевс — муж, Гера — жена/:/Кронос и Рея — пара/);
          await report();
          await back();
        }
        // В 1.8 у краткой карточки нет своей записи в истории.
        if(old&&query==='Ахилл'&&!button)assert.equal(page.url(),'about:blank');
        else await restored(hit,top,input);
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const old of [true,false]){
      for(const query of ['Ахилл','отец Ахилла','лабиринт','Зевс и Гера','Кронос и Рея','Тесей','Итака']){
        await run(browser,old,query,false);
        if(['Ахилл','Тесей','Итака'].includes(query))await run(browser,old,query,true);
      }
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
