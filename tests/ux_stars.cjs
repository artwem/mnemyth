'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {profile,failOnce}=require('./profile.cjs');
const materials=require('../src/materials.js');

async function check(browser,width,colorScheme,size){
  const page=await browser.newPage({offline:true,colorScheme,reducedMotion:'reduce',viewport:{width,height:670}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  page.setDefaultTimeout(6000);
  const ready=async()=>{
    await page.waitForFunction(()=>window.mnemTab);
    await page.evaluate(px=>document.documentElement.style.fontSize=px+'px',size);
  };
  await page.goto(pathToFileURL('index.html').href);
  await ready();
  const expected=[];
  async function save(selector,item){
    const star=page.locator(selector);
    assert.equal(await star.getAttribute('aria-pressed'),'false');
    await star.press('Enter');
    await page.locator(selector+'[aria-pressed=true]').waitFor();
    const notice=page.locator('.saved-notice:visible');
    const add=notice.getByRole('button',{name:'В коллекцию'});
    await add.waitFor();
    assert.match(await notice.innerText(),/В избранном/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    expected.push(item);
    assert.deepEqual((await profile(page)).saved,expected);
    await page.keyboard.press('Tab');
    assert(await add.evaluate(n=>n===document.activeElement),item.type);
    if(width===375&&size===16){
      await page.keyboard.press('Enter');
      const dialog=page.locator('#editCollections[open]');
      await dialog.getByLabel('Новая коллекция').fill('Из книг');
      await dialog.getByRole('button',{name:'Добавить'}).press('Enter');
      await dialog.locator('[aria-pressed=true]').waitFor();
      await page.keyboard.press('Escape');
      await page.waitForFunction(()=>!history.state.layer);
      assert(await star.evaluate(n=>n===n.getRootNode().activeElement),item.type);
      assert.deepEqual((await profile(page)).collections[0].items,expected);
    }
  }
  async function search(query,key){
    await page.fill('#homeSearch',query);
    await page.locator('#globalResults [data-key='+key+']').click();
  }
  await search('Ахилл','achilles');
  const person='#profile [data-fav=achilles]';
  if(width===375&&size===16){
    await failOnce(page,'put','saved');
    await page.click(person);
    await page.waitForSelector('#writeError');
    assert.deepEqual((await profile(page)).saved,[]);
    assert.equal(await page.locator('.saved-notice').count(),0);
  }
  await save(person,{type:'person',key:'achilles'});
  await page.click('#goBack');
  await search('Доспехи Ахилла','achilles-armor');
  const event={type:'episode',key:'achilles-armor'};
  await save('.episode[open] .sheet-content > [data-star=episode]',event);
  for(const book of ['k','t']){
    const version='achilles-armor-'+book;
    await save('.episode[open] [data-version='+version+'] [data-star=episode]',{...event,version});
  }
  assert(await page.locator('.episode[open]').evaluate(n=>n.scrollWidth<=n.clientWidth));
  await page.keyboard.press('Escape');
  await page.waitForSelector('#globalResults [data-key=achilles-armor]:focus');
  await search('Итака','Итака');
  await save('#v-atlas [data-star=place]',{type:'place',key:'Итака'});
  await page.goBack();
  await page.waitForSelector('#globalResults [data-key=Итака]:focus');
  await page.click('.primary-nav [data-tab=facts]');
  const plot='.plot[data-cycle=theseus]';
  await page.locator(plot+' > summary').press('Enter');
  await save(plot+' [data-star=plot]',{type:'plot',key:'theseus'});
  await page.locator('#v-facts').getByRole('button',{name:'Детали',exact:true}).click();
  const key=await page.locator('#v-facts [data-fact]').first().getAttribute('data-fact');
  await save('#v-facts [data-fact="'+key+'"] [data-star=fact]',{type:'fact',key});
  await page.reload();
  await ready();
  const data=await profile(page);
  assert(materials.valid(data));
  assert.deepEqual(data.saved,expected);
  assert.deepEqual(data.learning.stars,[key]);
  assert.deepEqual(data.favorites,['achilles']);
  await search('Доспехи Ахилла','achilles-armor');
  assert.equal(await page.locator('.episode[open] [data-star=episode][aria-pressed=true]').count(),3);
  assert.deepEqual(errors,[]);
  console.log('Stars OK',width,colorScheme,size);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])
      for(const size of [16,20])await check(browser,width,theme,size);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
