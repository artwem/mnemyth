const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {pathToFileURL} = require('node:url');
const {profile} = require('./profile.cjs');

async function check(browser,width,colorScheme) {
  const page = await browser.newPage({offline:true,viewport:{width,height:810},colorScheme});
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
  const person=key=>({type:'person',key}), fact=key=>({type:'fact',key});
  assert.deepEqual(await profile(page),{...legacy,collections:[],saved:[person('zeus')]});
  const facts = async () => {
      await page.click('.primary-nav [data-tab=facts]');
      await page.click('.story-navigation button:has-text("Детали")');
    };
  await facts();
  const card = page.locator('[data-fact]').first();
  const key = await card.getAttribute('data-fact');
  await card.locator('[aria-label^="В избранное"]').click();
  await card.locator('[aria-pressed=true]').waitFor();
  await page.locator('.saved-notice').getByText('В коллекцию').click();
  const name = 'ДлинноеНазвание'.repeat(5);
  await page.getByPlaceholder('Новая коллекция').fill(name);
  await page.locator('#editCollections').getByText('Добавить').click();
  await page.locator('#editCollections [aria-pressed=true]').waitFor();
  await fits();
  await page.locator('#editCollections').getByText('Готово').click();
  await page.getByRole('button',{name:'Мои коллекции',exact:true}).click();
  await fits();
  await page.getByText('Моя · '+name).click();
  assert.equal(await page.locator('[data-fact]').count(),1);
  await fits();
  async function download() {
    await require('./menu.cjs')(page,'settings','data');
    const [file] = await Promise.all([page.waitForEvent('download'),page.click('.backup button')]);
    return JSON.parse(await fs.readFile(await file.path(),'utf8'));
  }
  const copy = await download();
  const current = await profile(page);
  const local = await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)
    .filter(([key])=>['fry-atlas-v4-audit','mnem-visits','mnem-recent'].includes(key))));
  assert.deepEqual(copy,{version:4,...current,local,practice:null});
  assert.deepEqual(copy.collections,[{name,facts:[key],items:[fact(key)]}]);
  assert.deepEqual(copy.saved,[person('zeus'),fact(key)]);
  assert.deepEqual(copy.learning.stars,[key]);
  const upload = data => page.locator('.backup input').setInputFiles({
    name:'copy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
  });
  await upload({...copy, collections:[{name,facts:[false],items:[]}]});
  await page.getByText(/Не удалось восстановить/).waitFor();
  assert.deepEqual(await profile(page),current);
  const v1 = {version:1,favorites:['athena'],bookmarks:[],positions:{}};
  const cancel=page.waitForEvent('dialog').then(async dialog=>{
    await dialog.dismiss();
    assert.match(dialog.message(),/Сейчас.*\nКопия v1.*\n.*Создать резервную копию/);
  });
  await Promise.all([cancel,upload(v1)]);
  assert.deepEqual(await profile(page),current);
  // Replace every field so the subsequent import cannot pass by doing nothing.
  await page.evaluate(async () => {
    const store = await userStorage.open();
    await store.update(data => Object.assign(data,userStorage.empty()));
    store.close();
  });
  async function restore(data,expected){
    page.once('dialog',d=>d.accept());
    await Promise.all([page.waitForEvent('load'),upload(data)]);
    assert.deepEqual(await download(),expected);
  }
  await restore(copy,copy);
  // Partial copies have no browsing history. Keep the current value across each reload.
  await page.evaluate(()=>userStorage.local.setItem('mnem-recent','["athena"]'));
  copy.local['mnem-recent']='["athena"]';
  await restore(v1,{...copy,...v1,version:4,saved:[person('athena'),fact(key)]});
  const {lastBook,...v2Fields}=legacy;
  const v2={version:2,...v2Fields,font:20};
  await restore(v2,{...copy,...v2,version:4,saved:[person('zeus')]});
  const v3={version:3,...v2Fields,lastBook:'',collections:[{name:'Перенос',facts:[key]}],
    learning:{...legacy.learning,stars:[key]}};
  await restore(v3,{...copy,...v3,version:4,collections:[{...v3.collections[0],items:[fact(key)]}]});
  await page.close();
  console.log('Migration, collections, cancellation, v4 round trip and v1–v3 restore OK',width,colorScheme);
}

(async()=>{
  const browser = await chromium.launch();
  try {
    for (const width of [320,375,430]) for (const theme of ['light','dark']) await check(browser,width,theme);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
