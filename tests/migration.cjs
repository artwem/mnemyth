const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {pathToFileURL} = require('node:url');
const {profile} = require('./profile.cjs');

async function check(browser,width,colorScheme) {
  const page = await browser.newPage({viewport:{width,height:810},colorScheme});
  page.setDefaultTimeout(6000);
  const position = {b:'m',file:'OPS/page.xhtml',anchor:'',p:1,chapter:'Маяк'};
  const legacy = {positions:{m:position},bookmarks:[{...position,label:'Начало'}],
    favorites:['zeus'],lastBook:'m',theme:colorScheme,links:false,font:23,bookScope:'',
    learning:{reviews:{q:{stage:1,due:100,failed:false,history:[[0,true,false]]}},
      safe:false,done:['chapter'],seen:[],stars:[]}};
  await page.addInitScript(data => {
    for (const [key,value] of Object.entries(data)) localStorage.setItem('mnem-'+key, JSON.stringify(value));
  },legacy);
  const fits = async () => assert(await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth)));
  await page.goto(pathToFileURL('index.html').href);
  await page.locator('#storageUpgrade').waitFor();
  await fits();
  await page.getByText('Перенести данные',{exact:true}).click();
  await page.waitForFunction(()=>window.mnemTab);
  assert.deepEqual(await profile(page),{...legacy,collections:[]});
  const facts = async () => {
      await page.click('.primary-nav [data-tab=facts]');
      await page.click('.story-navigation button:has-text("Факты")');
    };
  await facts();
  const card = page.locator('[data-fact]').first();
  const key = await card.getAttribute('data-fact');
  await card.locator('[aria-label^="В избранное"]').click();
  await card.locator('[aria-pressed=true]').waitFor();
  await card.getByText('В коллекцию').click();
  const name = 'ДлинноеНазвание'.repeat(5);
  await page.getByPlaceholder('Новая коллекция').fill(name);
  await page.locator('#editCollections').getByText('Добавить').click();
  await page.locator('#editCollections [aria-pressed=true]').waitFor();
  await fits();
  await page.locator('#editCollections').getByText('Готово').click();
  await page.getByRole('button',{name:'Подборки',exact:true}).click();
  await page.getByRole('button',{name:'Коллекции',exact:true}).click();
  await fits();
  await page.getByText('Моя · '+name).click();
  assert.equal(await page.locator('[data-fact]').count(),1);
  await fits();
  async function download() {
    await page.click('header [data-tab=favorites]');
    const [file] = await Promise.all([page.waitForEvent('download'),page.click('.backup button')]);
    return JSON.parse(await fs.readFile(await file.path(),'utf8'));
  }
  const copy = await download();
  assert.deepEqual(copy,{version:3,...await profile(page)});
  assert.deepEqual(copy.collections,[{name,facts:[key]}]);
  assert.deepEqual(copy.learning.stars,[key]);
  const upload = data => page.locator('.backup input').setInputFiles({
    name:'copy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
  });
  await upload({...copy, favorites:[], collections:[{name,facts:[false]}]});
  await page.getByText(/Не удалось восстановить/).waitFor();
  assert.deepEqual({version:3,...await profile(page)},copy);
  // Replace every field so the subsequent import cannot pass by doing nothing.
  await page.evaluate(async () => {
    const store = await userStorage.open();
    await store.update(data => Object.assign(data,userStorage.empty()));
    store.close();
  });
  page.once('dialog',d=>d.accept());
  await Promise.all([page.waitForEvent('load'),upload(copy)]);
  assert.deepEqual(await download(),copy);
  const v1 = {version:1,favorites:['athena'],bookmarks:[],positions:{}};
  page.once('dialog',d=>d.accept());
  await Promise.all([page.waitForEvent('load'),upload(v1)]);
  assert.deepEqual(await download(),{...copy,...v1,version:3});
  await page.close();
  console.log('Migration, collections, v3 round trip and v1 partial restore OK',width,colorScheme);
}

(async()=>{
  const browser = await chromium.launch();
  try {
    for (const width of [320,375,430]) for (const theme of ['light','dark']) await check(browser,width,theme);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
