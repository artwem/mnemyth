'use strict';
const openMenu=require('./menu.cjs');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function check(browser,width,colorScheme){
  const page=await browser.newPage({viewport:{width,height:690},colorScheme,reducedMotion:'reduce',offline:true});
  const errors=[];
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>errors.push(r.url()));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(()=>document.documentElement.style.fontSize='20px');
  const atlas=page.locator('#v-atlas');
  const action=(act,value,scope='')=>atlas.locator(scope+' [data-act="'+act+'"]'+
    (value===undefined?'':'[data-value="'+value+'"]'));
  const click=(...args)=>action(...args).click();
  const filter=atlas.locator('#filter');
  const back=()=>click('back');
  async function fit(){
    assert.deepEqual(await atlas.evaluate(host=>{
      const nodes=[document.documentElement,host,...host.shadowRoot.querySelectorAll('*')];
      return nodes.filter(el=>el.clientWidth&&(el.scrollWidth>el.clientWidth+1||
        (el.scrollHeight>el.clientHeight+1&&/auto|scroll/.test(getComputedStyle(el).overflowY))))
        .map(el=>el.id||el.className||el.tagName);
    }),[]);
  }
  async function focused(button){
    await button.waitFor();
    assert.ok(await button.evaluate(el=>{
      const root=el.getRootNode();
      const r=el.getBoundingClientRect();
      return root.activeElement===el&&el.contains(root.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),String(button));
  }
  await page.click('.primary-nav [data-tab=great]');
  const entry=page.locator('#treeAtlas');
  await entry.click();
  await atlas.getByText(/спойлер/i).first().waitFor();
  assert.equal(await action('place').count(),0);
  await fit();
  await click('start');
  assert.equal(await filter.inputValue(),'');
  assert.equal(await page.getAttribute('html','data-theme'),colorScheme);
  const ink=()=>filter.evaluate(el=>getComputedStyle(el).color);
  const initial=await ink();
  await openMenu(page,'quickTheme');
  await page.waitForSelector('html[data-theme='+(colorScheme==='dark'?'light':'dark')+']');
  assert.notEqual(await ink(),initial);
  await openMenu(page,'quickTheme');
  await page.waitForSelector('html[data-theme='+colorScheme+']');
  assert.equal(await ink(),initial);
  await fit();

  await click('earth-preview','p15');
  const preview=atlas.locator('.earth-preview');
  assert.match(await preview.innerText(),/Колхида/);
  await fit();
  await click('place','Колхида','.earth-preview');
  await atlas.locator('h1').filter({hasText:'Колхида'}).waitFor();
  await page.goBack();
  await focused(action('place','Колхида','.earth-preview'));
  await page.keyboard.press('Escape');
  await focused(action('earth-preview','p15'));
  await click('earth-preview','aegean');
  assert.match(await preview.innerText(),/Эгейского моря/);
  await click('earth-frame',1,'.earth-preview');
  for(const [id,name] of [['p02','Олимп'],['p16','Троя'],['p17','Итака'],['p05','Делос'],['p06','Крит'],['pair','Парнас']]){
    const pin=action('earth-preview',id);
    await pin.press('Enter');
    assert.ok(await preview.evaluate(el=>el===el.getRootNode().activeElement));
    assert.ok((await preview.innerText()).includes(name));
    assert.equal(await preview.locator('[data-act=place]').count(),id==='pair'?2:1);
    await fit();
    await click('earth-dismiss');
    await focused(pin);
  }
  const list=action('place','Дельфы','.earth-list');
  await list.press('Enter');
  await atlas.locator('h1').filter({hasText:'Дельфы'}).waitFor();
  await fit();
  await page.goBack();
  await focused(list);
  await click('earth-zoom',2);
  await click('earth-zoom',3);
  await filter.selectOption('m');
  await fit();
  const pin=action('place','Дельфы','.earth-map');
  await pin.click();
  const plan=action('plan','local-delphi');
  await plan.click();
  await click('plan-mode','story');
  const stop=action('plan-stop','m1','.plan-list');
  await stop.press('Enter');
  await fit();
  const ref=action('ref','Дельфы|m|ch1-13.xhtml|56');
  await ref.click();
  await atlas.getByText(/§56/).first().waitFor();
  await fit();
  await page.goBack();
  await focused(ref);
  assert.equal(await stop.getAttribute('aria-pressed'),'true');
  await page.goForward();
  await atlas.getByText(/§56/).first().waitFor();
  await back();
  await focused(ref);
  await back();
  await focused(plan);
  const key='Дельфы|m|ch1-10.xhtml|51';
  await click('scene',key);
  assert.ok(await action('again',key).isVisible());
  await filter.selectOption('k');
  assert.equal(await action('again',key).count(),0);
  assert.equal(await action('scene',key).count(),0);
  await back();
  await focused(pin);
  assert.equal(await filter.inputValue(),'m');
  assert.match(await atlas.locator('.earth h2').innerText(),/0,32°/);

  await filter.selectOption('');
  await click('map','cosmos');
  await fit();
  const arc=action('place','Океан','.cosmos-map').nth(1);
  await arc.click();
  await back();
  await focused(arc);
  await click('search');
  const query=atlas.locator('input[type=search]');
  await query.fill('Пифо');
  const result=action('result','Дельфы');
  await fit();
  await result.press('Enter');
  await plan.waitFor();
  await page.goBack();
  await focused(result);
  assert.equal(await query.inputValue(),'Пифо');
  await back();
  await focused(action('search'));
  assert.equal(await action('map','cosmos').getAttribute('aria-pressed'),'true');
  await page.goBack();
  await focused(entry);
  await page.goForward();
  await atlas.locator('.cosmos-map').waitFor();
  await page.goBack();
  await focused(entry);
  await openMenu.selectBook(page,'k');
  await entry.click();
  await atlas.locator('.earth-map').waitFor();
  assert.equal(await filter.inputValue(),'k');
  await filter.selectOption('h');
  await back();
  await focused(entry);
  assert.equal(await page.inputValue('#book'),'k');
  await entry.click();
  await page.click('.primary-nav [data-tab=home]');
  await page.click('.primary-nav [data-tab=great]');
  await atlas.locator('.earth-map').waitFor();
  await page.click('#treeTabs [data-tab=great]');
  await page.locator('#v-great').waitFor();
  await entry.press('Enter');
  await atlas.locator('.earth-map').waitFor();
  assert.equal(await page.locator('.primary-nav [aria-current=page]').getAttribute('data-tab'),'great');
  await page.goBack();
  await focused(entry);
  await page.locator('#v-great').waitFor();
  await page.click('#treeTabs [data-tab=kin]');
  await entry.click();
  await atlas.locator('.earth-map').waitFor();
  await back();
  await focused(entry);
  assert.equal(await page.locator('#treeTabs [aria-current=page]').getAttribute('data-tab'),'kin');
  await entry.click();
  await click('map','cosmos');
  await action('search').click();
  await query.fill('Пифо');
  await result.focus();
  await page.click('.primary-nav [data-tab=cards]');
  await page.click('.primary-nav [data-tab=great]');
  await focused(result);
  assert.equal(await query.inputValue(),'Пифо');
  await openMenu.selectBook(page,'m');
  await atlas.locator('.earth-map').waitFor();
  assert.equal(await filter.inputValue(),'m');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,colorScheme,'✓');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])
      for(const theme of ['light','dark'])await check(browser,width,theme);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
