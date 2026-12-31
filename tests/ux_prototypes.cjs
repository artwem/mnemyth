'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

const root=pathToFileURL('prototypes/v2/').href;
const variants=['hellas','gallery','agora'];

async function isolated(browser,viewport,colorScheme,run){
  const page=await browser.newPage({viewport,colorScheme,offline:true,reducedMotion:'reduce'});
  const errors=[];
  page.setDefaultTimeout(4500);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('requestfailed',request=>errors.push(request.url()));
  page.on('request',request=>{
    if(!request.url().startsWith('file:')||/\.epub\b|\/books\//i.test(request.url()))errors.push(request.url());
  });
  // Ловим и чтение, и кратковременную запись, в том числе в дочерних окнах сравнения.
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});
  await page.addInitScript(()=>{
    for(const key of ['localStorage','sessionStorage','indexedDB','caches','serviceWorker']){
      const target=key==='serviceWorker'?navigator:window;
      if(key in target)Object.defineProperty(target,key,{get(){
        console.error('Обращение к '+key);
        throw new Error(key);
      }});
    }
  });
  try{
    await run(page);
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}

async function compare(page){
  await page.goto(root+'compare.html');
  const frames=page.frames().slice(1);
  assert.equal(frames.length,3);
  for(const name of variants){
    const frame=frames.find(f=>f.url()===root+'index.html?variant='+name);
    assert(frame,name);
    await frame.locator('main[data-screen=home]').waitFor({state:'attached'});
    assert.equal(await frame.locator('html').getAttribute('data-variant'),name);
    assert(await frame.evaluate(url=>[...document.styleSheets].some(sheet=>sheet.href===url),root+name+'.css'));
  }
  const [a,b,c]=frames;
  for(const frame of [a,b]){
    await frame.locator('[data-do=people]').click();
    await frame.locator('main[data-screen=people]').waitFor();
  }
  await a.locator('[data-do=back]').click();
  await a.locator('main[data-screen=home]').waitFor();
  assert(await b.locator('main[data-screen=people]').isVisible());
  assert(await c.locator('main[data-screen=home]').isVisible());
  for(const screen of ['episode','profile','search','people','recent','home']){
    await page.selectOption('#preview',screen);
    for(const name of variants){
      const frame=page.frameLocator('iframe[src*="variant='+name+'"]');
      await frame.locator('main[data-screen="'+(screen==='recent'?'home':screen)+'"]').waitFor();
      if(screen==='recent')await frame.locator('#recent').waitFor();
      if(screen==='episode'){
        await frame.locator('[data-do=back]').click();
        await frame.locator('main[data-screen=profile]').waitFor();
      }
    }
  }
}

async function scenario(page,variant,large){
  const main=page.locator('main');
  const action=name=>page.locator(`[data-do="${name}"]`);
  const click=name=>action(name).click();
  const search=main.locator('input[type=search]');
  const hero=main.locator('[data-do="person:achilles"]').first();
  const category=page.locator('#category');
  const position=()=>main.evaluate(el=>el.scrollTop);
  const firstLineVisible=async locator=>{
    const box=await locator.boundingBox(), viewport=await main.boundingBox();
    const nav=await page.locator('nav').boundingBox();
    assert(box.y>=viewport.y && box.y+Math.min(24,box.height)<=Math.min(nav.y,viewport.y+viewport.height),
      'Не видно без прокрутки: '+await locator.innerText());
  };
  const screen=async name=>{
    await page.locator(`main[data-screen="${name}"]`).waitFor();
    const overflow=await page.evaluate(()=>[...document.querySelectorAll('html,body,header,nav,main,dialog[open],nav button')]
      .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.tagName+' '+el.className));
    assert.deepEqual(overflow,[],name+' '+overflow);
  };
  const demo=async state=>{
    await click('demo');
    await click(state);
    await screen('home');
  };
  const first=async()=>{
    await screen('home');
    assert.equal(await page.locator('#recent').count(),0);
    assert(await page.locator('#daily').isVisible());
    await firstLineVisible(search);
  };
  await page.goto(root+'index.html'+(variant?'?variant='+variant:''));
  const enlarge=()=>page.addStyleTag({content:'html {font-size:20px!important}'});
  if(large)await enlarge();
  await first();
  await demo('returning');
  assert((await page.locator('#recent').boundingBox()).y<(await page.locator('#daily').boundingBox()).y);
  await demo('first');
  await first();
  await search.click();
  await click('example');
  await screen('search');
  assert.equal(await search.inputValue(),'Ахилл');
  await demo('reset');

  // На общем каркасе пройти все комбинации, в вариантах чередовать способы возврата.
  for(const source of ['search','people'])for(const system of variant?[large]:[false,true]){
    const back=button=>system?page.goBack():click(button);
    if(source==='search'){
      await search.fill('Ахилл');
      await screen(source);
    }else{
      await click('people');
      await screen(source);
      assert.equal(await action('grid').getAttribute('aria-pressed'),'true');
      if(system)await category.selectOption('heroes');
      const selection=()=>main.locator('[data-do^="person:"]').evaluateAll(els=>els.map(el=>el.dataset.do));
      const grid=await selection();
      assert(grid.includes('person:achilles'));
      await click('list');
      assert.deepEqual(await selection(),grid);
      await click('grid');
      assert.deepEqual(await selection(),grid);
      await click('list');
    }
    await hero.evaluate(el=>el.scrollIntoView({block:'center'}));
    await main.evaluate(el=>{if(!el.scrollTop)el.scrollTop=24});
    const y=await position();
    if(source==='people'&&!system)assert(y>0,'Нужна прокручиваемая выборка');
    if(system)await hero.press('Enter');
    else await hero.click();
    await screen('profile');
    assert.equal(await main.locator('h1').innerText(),'Ахилл');
    assert(await main.locator('[data-art=achilles]').first().isVisible());
    if(!large)for(const selector of ['h1','small','p'])await firstLineVisible(main.locator(selector).first());
    assert.match(await action('mini:peleus').innerText(),/Пелей/);
    assert.match(await action('mini:thetis').innerText(),/Фетида/);
    const saved=()=>action('save').getAttribute('aria-pressed');
    assert.equal(await saved(),'false');
    await click('save');
    assert.equal(await saved(),'true');
    await action('episode').scrollIntoViewIfNeeded();
    const profileY=await position();
    await click('episode');
    await screen('episode');
    assert.match(await main.locator('h1').innerText(),/Ссора из-за Брисеиды/);
    assert.match(await main.locator(':scope > small').innerText(),/Н\. А\. Кун/iu);
    await action('mini:athena').scrollIntoViewIfNeeded();
    const episodeY=await position();
    await click('mini:athena');
    const dialog=page.locator('dialog[open]');
    await dialog.waitFor();
    assert.match(await dialog.locator('h2').innerText(),/Афина/);
    await screen('episode');
    await back('close');
    await dialog.waitFor({state:'hidden'});
    await page.locator('[data-do="mini:athena"]:focus').waitFor();
    assert.equal(await position(),episodeY);
    await back('back');
    await screen('profile');
    await main.locator('[data-do=episode]:focus').waitFor();
    assert.equal(await position(),profileY);
    assert.equal(await saved(),'true');
    await back('back');
    await screen(source);
    await main.locator('[data-do="person:achilles"]:focus').waitFor();
    assert.equal(await position(),y);
    if(source==='search')assert.equal(await search.inputValue(),'Ахилл');
    else{
      assert.equal(await category.inputValue(),system?'heroes':'all');
      assert.equal(await action('list').getAttribute('aria-pressed'),'true');
    }
    if(system){
      await page.reload();
      if(large)await enlarge();
    }
    else await demo('reset');
    await first();
  }
  await search.fill('Ахилл');
  await hero.click();
  assert.equal(await action('save').getAttribute('aria-pressed'),'false');
}

(async()=>{
  const browser=await chromium.launch();
  try{
    await isolated(browser,{width:1280,height:900},'light',compare);
    await isolated(browser,{width:375,height:670},'light',page=>scenario(page,'',false));
    console.log('OK compare + base');
    await Promise.all(variants.map(async variant=>{
      for(const width of [320,375,430])for(const theme of ['light','dark'])for(const large of [false,true]){
        await isolated(browser,{width,height:670},theme,page=>scenario(page,variant,large));
        console.log('OK',variant,width,theme,large?'20px':'default');
      }
    }));
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
