const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url=require('node:url').pathToFileURL(process.cwd()+'/index.html').href;

async function start(page){
  await page.goto(url);
  await page.click('.primary-nav [data-tab=study]');
  await page.selectOption('#v-study select[aria-label="Тематика"]','Римские имена');
  await page.click('#v-study .primary');
}
async function download(page){
  await page.click('header [data-tab=favorites]');
  const file=page.waitForEvent('download');
  await page.click('.backup button');
  return JSON.parse(fs.readFileSync(await (await file).path(),'utf8'));
}
const progress=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('mnem-learning')));
const attempts=data=>Object.values(data?.reviews||{}).reduce((n,r)=>n+r.history.length,0);
const answer=page=>page.locator('.learn-answer:enabled').first().click();

(async()=>{
  const browser=await chromium.launch();
  try{
    const width=Number(process.env.WIDTH||375);
    const context=await browser.newContext({viewport:{width,height:810},colorScheme:process.env.THEME||'light'});
    context.setDefaultTimeout(4000);
    const a=await context.newPage(),b=await context.newPage();
    await start(a);
    await start(b);
    const failOnce=(method,target)=>a.evaluate(([method,target])=>{
      const original=Storage.prototype[method];
      Storage.prototype[method]=function(key,value){
        if(key===target){
          Storage.prototype[method]=original;
          throw new DOMException('Full','QuotaExceededError');
        }
        return original.call(this,key,value);
      };
    },[method,target]);
    await failOnce('setItem','mnem-learning');
    await answer(a);
    assert.equal(attempts(await progress(a)),0);
    assert.match(await a.locator('#v-study [role=alert]').innerText(),/Ответ не сохранён/);
    assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.equal(attempts((await download(a)).learning),0);
    assert.match(await a.locator('.backup').innerText(),/ответ не вошёл в копию/);
    await a.click('.primary-nav [data-tab=study]');
    await a.getByRole('button',{name:'Повторить запись'}).click();
    const first=await progress(a);
    assert.equal(attempts(first),1);
    await answer(b);
    const both=await progress(a);
    assert.equal(attempts(both),2);
    const key=Object.keys(first.reviews)[0];
    assert.deepEqual(both.reviews[key].history[0],first.reviews[key].history[0]);
    await b.click('#v-study .primary');
    await b.evaluate(()=>document.querySelector('#theme').click());
    const data=await download(a);
    assert.deepEqual(data.learning,both);
    assert.equal(data.theme,await b.evaluate(()=>document.documentElement.dataset.theme));
    const unexpected=[];
    a.on('download',file=>unexpected.push(file.suggestedFilename()));
    await failOnce('getItem','mnem-learning');
    await a.click('.backup button');
    assert.match(await a.locator('.backup').innerText(),/Не удалось прочитать/);
    data.learning=first;
    data.bookScope='m';
    const restore=()=>{
      a.once('dialog',d=>d.accept());
      return a.locator('.backup input').setInputFiles({
        name:'copy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
      });
    };
    await failOnce('setItem','mnem-generation');
    await restore();
    await a.getByText(/Не удалось восстановить/).waitFor();
    assert.deepEqual(await progress(b),both);
    assert.equal(await b.evaluate(()=>localStorage.getItem('mnem-bookScope')),null);
    await Promise.all([a.waitForEvent('load'),restore()]);
    assert.deepEqual(await progress(b),first);
    await answer(b);
    await b.locator('#reloadRequired').waitFor();
    assert.deepEqual(await progress(a),first);
    await Promise.all([b.waitForEvent('load'),b.click('#reloadRequired button')]);
    assert.equal(await b.inputValue('#book'),'m');
    assert.deepEqual((await download(b)).learning,first);
    assert.deepEqual(unexpected,[]);
    console.log('Write retry, sequential answers, export, rollback and stale tab OK',width,process.env.THEME||'light');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
