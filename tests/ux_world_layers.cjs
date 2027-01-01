'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');

async function check(browser,width,colorScheme,font){
  const page=await browser.newPage({viewport:{width,height:670},colorScheme,offline:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(size=>document.documentElement.style.fontSize=size+'px',font);
  const tab=name=>page.click('.primary-nav [data-tab='+name+']');
  const root=page.locator('#v-great');
  const snapshot=()=>root.evaluate(el=>{
    const {id,x,y,z,layers,query,scroll,via}=el.snapshot();
    return {id,x,y,z,layers,query,scroll,via,page:scrollY};
  });
  const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const focused=async selector=>{
    await page.waitForSelector(selector+':focus');
    assert(await page.locator(selector).evaluate(el=>{
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&getComputedStyle(el).outlineStyle!=='none';
    }),selector);
  };
  await tab('great');
  await fit();
  assert.equal(await page.inputValue('#treeTabs'),'great');
  assert(await page.isVisible('.olive-hint'));
  const overview=root.getByRole('button',{name:'Всё древо',exact:true});
  const coordinates=()=>root.locator('.olive-actions button').evaluateAll(buttons=>buttons.map(b=>{
    const {x,y,width,height}=b.getBoundingClientRect();
    return [x,y,width,height];
  }));
  const initial=await coordinates();
  const baseZoom=(await snapshot()).z;
  await root.locator('.olive-actions button').nth(2).click();
  assert((await snapshot()).z>baseZoom);
  await root.locator('.olive-actions button').first().click();
  assert(Math.abs((await snapshot()).z-baseZoom)<0.001);
  assert.deepEqual((await snapshot()).layers,[true,true,true,true,false]);
  const input=root.locator('input[type=search]');
  if(width===375&&colorScheme==='light'&&font===16){
    const missing=await page.evaluate(()=>{
      const missing=[];
      for(const book of ['','m','k','h','t']){
        const people=peopleForBook(book),search=query=>nameSearch.find(people,query);
        for(const p of people){
          const names=[p.name,...p.nameForms.map(f=>f.name),...p.alias.split(/\s+/).filter(t=>/^[а-яё]{3,}$/i.test(t))];
          for(const name of new Set(names)){
            if(!search(name).slice(0,7).includes(p))missing.push([book,p.id,name]);
          }
        }
        if(search('Фаетон').some(o=>o.id==='phaethon')!==['','m','t'].includes(book))missing.push([book,'phaethon']);
      }
      return missing;
    });
    assert.deepEqual(missing,[]);
  }
  await input.focus();
  await page.keyboard.press('Tab');
  const full='.olive-search [aria-label="На весь экран"]';
  await focused(full);
  await page.keyboard.press('Enter');
  assert(!await page.isVisible('.primary-nav'));
  await page.keyboard.press('Tab');
  await focused('.olive-layers');
  await page.keyboard.press('Enter');
  await fit();
  await page.getByLabel('Другие версии родства',{exact:true}).press('Space');
  await page.goBack();
  await page.waitForSelector('.olive-options',{state:'hidden'});
  assert(await page.isVisible('.olive-full'));
  assert.match(await page.innerText('.olive-layers'),/5/);
  await page.goBack();
  await focused(full);
  assert(await page.isVisible('.primary-nav'));
  const hits=root.locator('.olive-hits button');
  for(const name of ['Фаетон','Фаэтон',' ФАЕТОНА ','Фаэтоном']){
    await input.fill(name);
    assert.match(await hits.first().innerText(),/^Фаэтон ·/);
    await input.press('Enter');
    assert.equal((await snapshot()).id,'phaethon');
    const cycnus=root.locator('.olive-family button').filter({hasText:'Кикн'});
    assert.equal(await cycnus.count(),1);
    assert.match(await cycnus.innerText(),/влюблённый друг/);
  }
  for(const [query,title] of [['Гадес','Аид'],['Цербер','Кербер'],['Ахиллес','Ахилл'],['Лаерт','Лаэрт'],['Юпитер','Зевс']]){
    await input.fill(query);
    assert.equal((await hits.first().innerText()).split(' · ')[0],title);
  }
  await input.fill('Аянт');
  assert.equal(await hits.count(),2);
  await input.fill('Зевс');
  await input.press('Enter');
  assert.deepEqual(await coordinates(),initial);
  await root.getByLabel('Приблизить',{exact:true}).click();
  await overview.click();
  const whole=await snapshot();
  assert.deepEqual([whole.id,whole.x,whole.y,whole.z],[null,.5,.5,1]);
  assert.deepEqual(whole.layers,[true,true,true,true,true]);
  assert.deepEqual(await coordinates(),initial);
  await input.fill('Зевс');
  await input.press('Enter');
  await root.getByRole('button',{name:'Вписать связи'}).click();
  assert(await root.evaluate(el=>{
    const top=el.querySelector('.olive-actions').getBoundingClientRect().bottom;
    const bottom=el.querySelector('.olive-detail').getBoundingClientRect().top;
    return [...el.querySelectorAll('[data-olive]')].every(node=>{
      const rect=node.getBoundingClientRect();
      return rect.top>=top&&rect.bottom<=bottom;
    });
  }));
  await page.click('.olive-summary button:first-child');
  assert(await page.locator('.olive-family button:first-child').evaluate(el=>el===document.activeElement));
  const role=font===16?'жена':'сестра';
  await page.locator('.olive-family button').filter({hasText:new RegExp('^Гера'+role+'$')}).click();
  assert.equal((await snapshot()).id,'hera');
  assert.equal(await page.innerText('.olive-family [aria-current] small'),font===16?'муж':'брат');
  assert.equal(await page.locator('.olive-route').count(),1);
  const port=root.locator('.olive-port');
  await port.press('+');
  await port.press('ArrowDown');
  await fit();
  await input.fill('Афи');
  await input.press('Escape');
  await page.locator('#treeAtlas').scrollIntoViewIfNeeded();
  const saved=await snapshot();
  assert.equal(saved.query,'Афи');
  await page.click('#treeAtlas');
  await page.click('#treeFamily');
  assert.deepEqual(await snapshot(),saved);
  assert(await input.evaluate(el=>el===document.activeElement));
  assert(!await page.isVisible('.olive-hint'));
  await tab('cards');
  await tab('great');
  assert.deepEqual(await snapshot(),saved);
  await page.locator('.olive-card').scrollIntoViewIfNeeded();
  const profile=await snapshot();
  await page.click('.olive-card');
  await page.waitForSelector('#v-personal');
  await page.goBack();
  await page.waitForSelector('.olive-card:focus');
  assert.deepEqual(await snapshot(),profile);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,colorScheme,font,'✓');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])
      for(const size of [16,20])await check(browser,width,theme,size);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
