'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');

async function check(browser,width,colorScheme,size){
  const page=await browser.newPage({viewport:{width,height:670},colorScheme,offline:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  try{
    await page.goto(pathToFileURL('index.html').href);
    await page.waitForFunction(()=>window.mnemTab);
    await page.evaluate(px=>document.documentElement.style.fontSize=px+'px',size);
    await menu.selectBook(page,'k');
    await page.fill('#homeSearch','Итака');
    await page.click('#globalResults [data-type=place] [data-key="Итака"]');
    const root=page.locator('#v-atlas');
    const action=(a,value)=>root.locator('[data-act="'+a+'"][data-value="'+value+'"]');
    const focused=async loc=>{
      await loc.waitFor();
      assert.ok(await loc.evaluate(el=>el===el.getRootNode().activeElement));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    };
    const map=root.locator('.atlas-locator img').first();
    await map.evaluate(img=>img.decode());
    assert.match(await root.locator('.atlas-locator figcaption').innerText(),/Итака/);
    const episode=root.locator('details [data-act=episode]').first();
    await root.locator('summary').filter({hasText:/^События/}).click();
    assert.equal(await episode.getAttribute('data-book'),'k');
    await episode.press('Enter');
    await page.waitForSelector('dialog.episode[open]');
    await page.goBack();
    await page.waitForFunction(()=>!history.state.episode);
    await focused(episode);
    const person=root.locator('details [data-act=character]').first();
    await root.locator('summary').filter({hasText:/Участники событий/}).click();
    await person.press('Enter');
    await page.waitForSelector('#profile .directory-card');
    const reverse=page.locator('#profile [data-place-ref^="Итака|k|"]').first();
    await page.locator('#profile summary').filter({hasText:'Атлас · адреса мест'}).click();
    await reverse.click();
    assert.equal(await root.locator('h1').innerText(),'Итака');
    await page.goBack();
    await reverse.waitFor();
    assert.ok(await reverse.evaluate(el=>document.activeElement===el));
    await page.goBack();
    await focused(person);
    const journey=action('journey','odysseus-k');
    await journey.press('Enter');
    const first=root.locator('.journey').first();
    assert.equal(await first.getAttribute('data-journey'),'odysseus-k');
    await map.evaluate(img=>img.decode());
    const heading=await first.locator('.itinerary').innerText();
    assert.doesNotMatch(heading,/§/);
    assert.match(heading,/Итака · Издали/);
    assert.match(heading,/Итака · Посещение/);
    assert.equal((heading.match(/Остров Эола/g)||[]).length,2);
    assert.match(await root.locator('.route.disputed').innerText(),/мнимый/);
    assert.ok(await root.locator('.itinerary .plan').count());
    await root.locator('[data-act=plans]').click();
    assert.equal(await root.locator('.plan').count(),0);
    const key='Остров Эола|k|ch1-30.xhtml|42';
    const stop=action('stop',key);
    await stop.evaluate(el=>el.scrollIntoView({block:'center'}));
    const y=await page.evaluate(()=>scrollY);
    await stop.press('Enter');
    await root.locator('[data-act=read]').waitFor();
    assert.match(await root.locator('section.atlas').innerText(),/§42/);
    await page.goBack();
    await focused(stop);
    assert.equal(await page.evaluate(()=>scrollY),y);
    assert.equal(await stop.getAttribute('aria-pressed'),'true');
    assert.equal(await root.locator('.plan').count(),0);
    await page.goBack();
    await focused(journey);
    assert.equal(await page.inputValue('#book'),'k');
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430]) for(const size of [16,20]){
      await Promise.all(['light','dark'].map(theme=>check(browser,width,theme,size)));
      console.log(width,size,'✓');
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
