const openMenu=require('./menu.cjs');
const {profile,failOnce}=require('./profile.cjs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url=require('node:url').pathToFileURL(process.cwd()+'/index.html').href;

async function start(page){
  await page.goto(url);
  await openMenu(page,'study');
  await page.selectOption('#v-study select[aria-label="Тематика"]','Римские имена');
  await page.click('#v-study .primary');
  await page.getByRole('button',{name:'Показать варианты',exact:true}).click();
}
async function download(page){
  await openMenu(page,'settings','data');
  const file=page.waitForEvent('download');
  await page.click('.backup button');
  return JSON.parse(fs.readFileSync(await (await file).path(),'utf8'));
}
const progress=async page=>(await profile(page)).learning;
const attempts=data=>Object.values(data?.reviews||{}).reduce((n,r)=>n+r.history.length,0);
const answer=page=>page.locator('.learn-answer:enabled').first().click();

(async()=>{
  const browser=await chromium.launch();
  try{
    const width=Number(process.env.WIDTH||375);
    const context=await browser.newContext({offline:true,viewport:{width,height:810},colorScheme:process.env.THEME||'light'});
    context.setDefaultTimeout(4000);
    const a=await context.newPage(),b=await context.newPage();
    await start(a);
    await a.locator('#v-study:not([inert]) .learn-answer:enabled').first().waitFor();
    await failOnce(a,'put');
    await answer(a);
    assert.equal(attempts(await progress(a)),0);
    assert.match(await a.locator('#v-study [role=alert]').innerText(),/Ответ не сохранён/);
    assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth),width);
    await a.getByRole('button',{name:'Отложить'}).click();
    assert.equal(attempts((await download(a)).learning),0);
    assert.match(await a.locator('.backup').innerText(),/ответ не вошёл в копию/);
    await a.click('#closeOptions');
    await openMenu(a,'study');
    await a.getByRole('button',{name:'Повторить запись'}).click();
    await a.getByRole('button',{name:/^Дальше/}).waitFor();
    const first=await progress(a);
    assert.equal(attempts(first),1);
    await a.getByRole('button',{name:'Отложить'}).click();
    await b.goto(url);
    await openMenu(b,'study');
    await b.locator('#v-study').getByRole('button',{name:/^Продолжить/}).click();
    const next=b.getByRole('button',{name:/^Дальше/});
    await next.waitFor();
    assert.deepEqual((await progress(b)).reviews,first.reviews);
    await next.click();
    await b.getByRole('button',{name:'Показать варианты',exact:true}).click();
    await answer(b);
    await next.waitFor();
    const both=await progress(a);
    assert.equal(attempts(both),2);
    assert.equal(Object.keys(both.reviews).length,2);
    const key=Object.keys(first.reviews)[0];
    assert.deepEqual(both.reviews[key].history[0],first.reviews[key].history[0]);
    await b.getByRole('button',{name:'Отложить'}).click();
    await b.evaluate(()=>document.querySelector('#theme').click());
    const draft=page=>page.evaluate(async()=>{
      const store=await userStorage.open();
      try{
        if(store.practice)return JSON.parse(JSON.stringify(store.practice,(_,value)=>value instanceof Set?[...value]:value));
      }finally{store.close()}
    });
    const local=page=>page.evaluate(()=>userStorage.local.getItem('mnem-recent'));
    await b.evaluate(()=>localStorage.setItem('mnem-recent','["zeus"]'));
    const data=await download(a);
    assert.equal(data.version,4);
    assert.deepEqual(data.learning,both);
    const savedDraft=await draft(b);
    assert(savedDraft);
    assert.deepEqual(data.practice,savedDraft);
    assert.equal(data.local['mnem-recent'],'["zeus"]');
    assert.equal(data.theme,await b.evaluate(()=>document.documentElement.dataset.theme));
    const unexpected=[];
    a.on('download',file=>unexpected.push(file.suggestedFilename()));
    await failOnce(a,'get');
    await a.click('.backup button');
    await a.getByText(/Не удалось прочитать/).waitFor();
    data.learning=first;
    data.practice=null;
    data.local['mnem-recent']='["athena"]';
    data.bookScope='m';
    const restore=()=>{
      a.once('dialog',d=>d.accept());
      return a.locator('.backup input').setInputFiles({
        name:'copy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
      });
    };
    await failOnce(a,'put','generation');
    await restore();
    await a.getByText(/Не удалось восстановить/).waitFor();
    assert.deepEqual(await progress(b),both);
    assert.deepEqual(await draft(b),savedDraft);
    assert.equal(await local(b),'["zeus"]');
    assert.equal((await profile(b)).bookScope,'');
    await Promise.all([a.waitForEvent('load'),restore()]);
    assert.deepEqual(await progress(b),first);
    await b.locator('#reloadRequired').waitFor();
    assert.deepEqual(await progress(a),first);
    await b.evaluate(()=>userStorage.local.setItem('mnem-recent','[]'));
    assert.equal(await local(a),'["athena"]');
    await Promise.all([b.waitForEvent('load'),b.click('#reloadRequired button')]);
    await b.waitForFunction(()=>window.mnemTab);
    assert.equal(await b.inputValue('#book'),'m');
    assert.deepEqual((await download(b)).learning,first);
    assert.equal(await draft(b),undefined);
    assert.deepEqual(unexpected,[]);
    console.log('Write retry, sequential answers, export, rollback and stale tab OK',width,process.env.THEME||'light');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
