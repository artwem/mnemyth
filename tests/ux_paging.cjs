'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const menu=require('./menu.cjs');

async function check(browser){
  const page=await browser.newPage({offline:true,viewport:{width:375,height:670},
    colorScheme:'light',reducedMotion:'reduce',isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  const tab=name=>page.click('.bottom-tab[data-tab='+name+']');
  const tiles=page.locator('#out .tile');
  const order=()=>tiles.evaluateAll(nodes=>nodes.map(n=>n.dataset.person));
  const pager=page.locator('#profile .profile-pager');
  const buttons=pager.locator('button'),prev=buttons.first(),next=buttons.last();
  const client=await page.context().newCDPSession(page);
  async function swipe(area,from,to){
    const box=await area.boundingBox();
    const y=box.y+box.height/2;
    for(let i=0;i<=5;i++)await client.send('Input.dispatchTouchEvent',{
      type:i?'touchMove':'touchStart',touchPoints:[{x:from+(to-from)*i/5,y}]
    });
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  async function at(ids,i){
    await page.waitForSelector('#profile [data-fav="'+ids[i]+'"]');
    assert.equal(await pager.innerText(),(i+1)+' / '+ids.length);
    assert.equal(await prev.isDisabled(),i===0);
    assert.equal(await next.isDisabled(),i===ids.length-1);
    assert.equal(await page.locator('dialog[open]').count(),0);
  }
  const identity=page.locator('#profile .identity');
  await tab('cards');
  await page.click('#leg [data-kind=r]');
  await page.fill('#q','а');
  await page.selectOption('#directorySort','alpha');
  const ids=await order(),last=ids.length-1;
  assert.equal(ids[last],'jason');
  for(const view of ['gallery','list']){
    await page.click('#directoryViews [data-view='+view+']');
    await tiles.last().evaluate(e=>{e.scrollIntoView({block:'center'});e.focus({preventScroll:true})});
    const y=await page.evaluate(()=>scrollY);
    assert(y>0);
    await page.keyboard.press('Enter');
    await at(ids,last);
    await swipe(identity,275,90);
    await at(ids,last);
    await prev.press('Enter');
    await at(ids,last-1);
    await swipe(pager,90,275);
    await at(ids,last-2);
    await swipe(identity,275,90);
    await at(ids,last-1);
    await next.click();
    await at(ids,last);
    assert(await prev.evaluate(e=>e===document.activeElement));
    await swipe(identity,90,275);
    await at(ids,last-1);
    await tab('facts');
    await tab('cards');
    await at(ids,last-1);
    if(view==='gallery')await page.goBack();
    else await page.click('#goBack');
    await page.waitForSelector('#out [data-person=jason]:focus');
    assert.equal(await page.evaluate(()=>scrollY),y);
    assert.equal(await page.inputValue('#q'),'а');
    assert.equal(await page.inputValue('#directorySort'),'alpha');
    assert.equal(await page.getAttribute('#leg [data-kind=r]','aria-pressed'),'true');
    assert.deepEqual(await order(),ids);
    console.log('Paging OK',view,ids.length,y);
  }
  await page.fill('#q','Ясон');
  assert.equal(await tiles.count(),1);
  await tiles.click();
  assert.equal(await pager.count(),0);
  await page.click('#goBack');
  await page.waitForSelector('#v-cards');
  await menu.selectBook(page,'t');
  await page.click('#openFilters');
  await page.selectOption('#directoryPolicy select','names');
  await page.click('#applyFilters');
  const troy=await order();
  assert.equal(troy[0],'achilles');
  await tiles.first().click();
  await at(troy,0);
  await swipe(identity,90,275);
  await at(troy,0);
  await page.locator('#profile').getByText('Раскрыть эту карточку').click();
  await swipe(identity,275,90);
  await at(troy,1);
  assert.equal(await page.locator('#profile .card-role,#profile .note,#profile [data-art]').count(),0);
  await prev.click();
  await at(troy,0);
  assert(await next.evaluate(e=>e===document.activeElement));
  await swipe(identity,352,195);
  await at(troy,0);
  await page.selectOption('#profile .learn-row select','read');
  assert.equal(await pager.count(),0);
  await page.click('#goBack');
  await page.waitForSelector('#v-cards');
  assert.equal(await tiles.count(),0);
  await menu(page,'settings','protection');
  await page.click('#readingSettings [data-book=t]');
  const chapters=page.locator('.chapter-checklist');
  assert.equal(await chapters.getByText('Троянцы и их союзники',{exact:true}).count(),0);
  await chapters.getByLabel('Глава 80',{exact:true}).check();
  await page.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 1 из")');
  assert(await chapters.getByLabel('Троянцы и их союзники',{exact:true}).isChecked());
  await page.click('#chapterProgress button:has-text("Готово")');
  await page.click('#closeOptions');
  const known=await order();
  assert(known.length>=3&&known.length<troy.length);
  assert(known.every(id=>troy.includes(id)));
  await tiles.first().click();
  await at(known,0);
  await next.click();
  await at(known,1);
  await swipe(identity,270,90);
  await at(known,2);
  await page.click('#goBack');
  await page.waitForSelector('#v-cards');
  assert.deepEqual(await order(),known);
  assert.deepEqual(errors,[]);
  console.log('Paging OK Troy',troy.length,'read',known.length);
}

(async()=>{
  const browser=await chromium.launch();
  try{await check(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
