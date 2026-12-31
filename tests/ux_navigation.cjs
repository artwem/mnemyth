'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');

async function route(browser,width,colorScheme,large,source,system){
  const page=await browser.newPage({viewport:{width,height:670},colorScheme,offline:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(5000);
  const find=s=>page.locator(s);
  const tab=name=>find(`.primary-nav [data-tab="${name}"]`);
  const back=button=>system?page.goBack():button.click();
  const position=()=>page.evaluate(()=>scrollY);
  const center=button=>button.evaluate(el=>el.scrollIntoView({block:'center'}));
  const focused=button=>button.and(find(':focus')).waitFor();
  const restored=async(button,y)=>{
    await focused(button);
    assert.equal(await position(),y,'Прокрутка у '+await button.innerText());
  };
  const home=source==='home';
  const query=find(home?'#homeSearch':'#q');
  const hero=find(home?'#globalResults .search-hit':'#out .tile[data-person=achilles]').first();
  const view=name=>find(`#directoryViews [data-view="${name}"]`);
  const heroes=find('#leg [data-kind=r]');
  const favorite=find('#profile [data-fav=achilles]');
  const stories=find('#profile [data-act=stories]');
  const allStories=find('#profile [data-section=stories]');
  const story=find('#profile .biography button').filter({hasText:'Ссора из-за Брисеиды'}).first();
  const episode=find('dialog.episode[open][data-episode=briseis-envoys]');
  const athena=episode.locator('[data-version=briseis-envoys-k]').getByRole('button',{name:'Афина',exact:true});
  const close=find('#sheetClose');
  const pressed=async button=>assert.equal(await button.getAttribute('aria-pressed'),'true');
  try{
    await page.goto(pathToFileURL('index.html').href);
    await page.waitForFunction(()=>window.mnemTab);
    if(large)await page.addStyleTag({content:'html {font-size:20px!important}'});
    if(!home){
      await tab('cards').click();
      await heroes.click();
      await view('gallery').click();
    }
    await query.fill('Ахилл');
    if(home)assert.equal(await hero.getAttribute('data-key'),'achilles');
    else{
      await find('#out [data-person=achilles]').waitFor();
      await view('list').click();
    }
    await center(hero);
    const sourceY=await position();
    const sourceTop=(await hero.boundingBox()).y;
    const checkSource=async()=>{
      await focused(hero);
      assert(Math.abs((await hero.boundingBox()).y-sourceTop)<=1,'Положение Ахилла в выдаче');
      assert.equal(await query.inputValue(),'Ахилл');
      if(!home){
        assert.equal(await position(),sourceY);
        await pressed(heroes);
        await pressed(view('list'));
      }
    };
    if(home&&system){
      await hero.click();
      await favorite.waitFor();
      await page.goBack();
      await checkSource();
    }
    if(system)await hero.press('Enter');
    else await hero.click();
    await favorite.waitFor();
    assert.equal(await find('dialog[open]').count(),0);
    assert.equal(await find('#profile .identity h2').innerText(),'Ахилл');
    assert.equal(await favorite.getAttribute('aria-pressed'),'false');
    await favorite.click();
    await find('#profile [data-fav=achilles][aria-pressed=true]').waitFor();
    await pressed(favorite);
    await center(find('#profile .person-row[data-person=patroclus]'));
    assert.match(await find('#profile .person-row[data-person=peleus]').innerText(),/Пелей/);
    await center(stories);
    const summaryY=await position();
    await stories.click();
    await center(story);
    const profileY=await position();
    assert(profileY>0);
    assert.equal(await story.evaluate(el=>{
      let row=el.parentElement;
      while(row&&!row.matches('h4'))row=row.previousElementSibling;
      return row?.innerText;
    }),'Кун');
    await story.click();
    await center(athena);
    const episodeY=await episode.evaluate(el=>el.scrollTop);
    assert(episodeY>0);
    await athena.click();
    await close.waitFor();
    assert.equal(await find('#sheetTitle').innerText(),'Афина');
    assert.equal(await find('dialog[open]').count(),2);
    await back(close);
    await close.waitFor({state:'hidden'});
    await restored(athena,profileY);
    assert.equal(await episode.evaluate(el=>el.scrollTop),episodeY);
    if(width===375){
      await athena.click();
      await find('#fullCard').click();
      await find('#profile [data-fav=athena]').waitFor();
      assert.equal(await find('dialog[open]').count(),0);
      await back(find('#goBack'));
      await restored(athena,profileY);
      assert.equal(await episode.evaluate(el=>el.scrollTop),episodeY);
      assert.equal(await find('dialog[open]').count(),1);
    }
    await back(episode.getByLabel('Закрыть эпизод'));
    await episode.waitFor({state:'hidden'});
    await restored(story,profileY);
    await allStories.waitFor();
    await back(find('#goBack'));
    await restored(stories,summaryY);
    await pressed(favorite);
    await back(find('#goBack'));
    await checkSource();
    assert.equal(await find('dialog[open]').count(),0);

    // Уход в соседний раздел без команды «Назад» тоже сохраняет позицию.
    await tab('facts').click();
    await find('#v-facts').waitFor();
    await tab(source).click();
    await checkSource();
    if(!home){
      await hero.click();
      await stories.click();
      await center(story);
      await story.focus();
      const y=await position();
      await tab('facts').click();
      await find('#v-facts').waitFor();
      await tab('cards').click();
      await restored(story,y);
      await allStories.waitFor();
      await back(find('#goBack'));
      await focused(stories);
      await pressed(favorite);
    }else if(width===375){
      // Матрица UX, сценарий 12. Эдипа нет среди первых четырёх результатов.
      await query.fill('Меропа');
      const people=find('#globalResults [data-type=person]');
      const oedipus=people.locator('[data-key=oedipus]');
      assert.equal(await oedipus.count(),0);
      await people.getByRole('button',{name:'Показать ещё'}).click();
      await center(oedipus);
      const y=await position();
      const count=await people.locator('.search-hit').count();
      await oedipus.click();
      await find('#profile [data-act=family]').click();
      await find('#profile [data-section=family]').waitFor();
      await back(find('#goBack'));
      await focused(find('#profile [data-act=family]'));
      await back(find('#goBack'));
      await restored(oedipus,y);
      await tab('facts').click();
      await find('#v-facts').waitFor();
      await tab('home').click();
      await restored(oedipus,y);
      assert.equal(await query.inputValue(),'Меропа');
      assert.equal(await people.locator('.search-hit').count(),count);
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}

async function directoryReturn(browser){
  const p=await browser.newPage({offline:true,viewport:{width:375,height:670},reducedMotion:'reduce'});
  try{
    p.setDefaultTimeout(5000);
    await p.goto(pathToFileURL('index.html').href);
    await p.waitForFunction(()=>window.mnemTab);
    const tab=name=>p.click('.bottom-tab[data-tab='+name+']');
    await tab('cards');
    await p.click('#leg [data-kind=r]');
    await p.fill('#q','а');
    await p.selectOption('#directorySort','alpha');
    const order=()=>p.locator('#out .tile').evaluateAll(nodes=>nodes.map(n=>n.dataset.person));
    const ids=await order();
    const target=p.locator('#out [data-person=jason]');
    for(const view of ['gallery','list']){
      await p.click('#directoryViews [data-view='+view+']');
      await target.evaluate(e=>{e.scrollIntoView({block:'center'});e.focus({preventScroll:true})});
      const y=await p.evaluate(()=>scrollY);
      assert(y>0);
      await p.keyboard.press('Enter');
      await p.waitForSelector('#profile [data-zoom=jason]');
      await tab('facts');
      await tab('cards');
      await p.waitForSelector('#profile [data-zoom=jason]');
      if(view==='gallery')await p.goBack();
      else await p.click('#goBack');
      await p.waitForSelector('#out [data-person=jason]:focus');
      assert.equal(await p.evaluate(()=>scrollY),y);
      assert.equal(await p.inputValue('#q'),'а');
      assert.equal(await p.inputValue('#directorySort'),'alpha');
      assert.equal(await p.getAttribute('#directoryViews [aria-pressed=true]','data-view'),view);
      assert.equal(await p.getAttribute('#leg [data-kind=r]','aria-pressed'),'true');
      assert.deepEqual(await order(),ids);
      console.log('Ясон',view,ids.length,y);
    }
  }finally{await p.close()}
}

async function layers(browser){
  const p=await browser.newPage({offline:true,viewport:{width:320,height:670}});
  try{
    p.setDefaultTimeout(5000);
    const errs=[];
    p.on('pageerror',e=>errs.push(e.message));
    await p.goto(pathToFileURL('index.html').href);
    await p.waitForFunction(()=>window.mnemTab);
    const c=s=>p.click(s);
    await c('#moreMenu');
    await c('#settings');
    await c('#settingsIndex [data-page=protection]');
    await c('#readingSettings [data-book=m]');
    await p.goBack();
    await p.waitForSelector('#chapterProgress',{state:'hidden'});
    await p.waitForSelector('#options[open]');
    await p.goBack();
    await p.waitForSelector('#options',{state:'hidden'});
    await p.waitForSelector('#moreMenu:focus');
    await c('.primary-nav [data-tab=cards]');
    await c('#openFilters');
    await p.check('#multipleKinds');
    await p.goBack();
    await p.waitForSelector('#openFilters:focus');
    assert(!await p.isChecked('#multipleKinds'));
    await c('#out [data-person=zeus]');
    await c('[data-zoom=zeus]');
    await p.goBack();
    await p.waitForSelector('#profile [data-zoom=zeus]:focus');
    await p.goBack();
    await p.waitForSelector('#out [data-person=zeus]:focus');
    assert.deepEqual(errs,[]);
  }finally{await p.close()}
}

(async()=>{
  const browser=await chromium.launch();
  try{
    await directoryReturn(browser);
    await layers(browser);
    for(const width of [375,320,430])for(const theme of ['light','dark'])for(const large of [false,true]){
      for(const source of ['home','cards']){
        const system=(theme==='light')!==large;
        console.log(width,theme,large?'20px':'16px',source,system?'Back':'кнопки');
        await route(browser,width,theme,large,source,system);
      }
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
