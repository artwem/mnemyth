'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');

async function check(browser,colorScheme){
  const page=await browser.newPage({offline:true,colorScheme,reducedMotion:'reduce',viewport:{width:375,height:670}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  const hit=page.locator('#compareQuery');
  const box=page.locator('#kinLookup');
  const answer=box.locator('.pair-answer');
  async function search(query){
    await page.fill('#homeSearch',query);
    await hit.click();
    await answer.waitFor();
    assert.equal(await box.locator('.pair-face [data-art]').count(),2);
    assert.match(await answer.innerText(),/Брат и сестра/);
    assert(await answer.evaluate(el=>el.getBoundingClientRect().bottom<
      document.querySelector('.primary-nav').getBoundingClientRect().top));
  }
  for(const [book,title] of Object.entries({'':'',m:'Мифы',h:'Герои',k:'Кун',t:'Троя'})){
    if(book)await menu.selectBook(page,book);
    for(const [query,role] of [['Зевс и Гера',/Зевс — муж, Гера — жена/],['Кронос Рея',/Кронос и Рея — пара/]]){
      await search(query);
      assert.match(await answer.innerText(),role);
      if(book){
        assert.deepEqual(await answer.locator('small').allTextContents(),[title]);
        const refs=await box.locator('.comparison .source-link').allTextContents();
        assert(refs.length&&refs.every(text=>text.startsWith(title)));
      }
      await box.getByText('Различия',{exact:true}).click();
      await box.locator('.comparison strong').first().waitFor();
      await box.locator('.pair-sources summary').click();
      const source=box.locator('.pair-sources button').first();
      if(book)assert((await source.innerText()).startsWith(title));
      await source.click();
      assert.equal(await page.evaluate(()=>activeRef.b),book||'k');
      await page.click('#closeRef');
      await page.waitForFunction(()=>!history.state.layer);
      await page.goBack();
      await hit.and(page.locator(':focus')).waitFor();
      assert.equal(await page.inputValue('#homeSearch'),query);
    }
  }
  await menu.selectBook(page,'');
  await page.fill('#homeSearch','Меропа и Зевс');
  assert.equal(await hit.count(),0);
  await page.click('.primary-nav [data-tab=great]');
  await page.selectOption('#treeTabs','great');
  const field=page.locator('.olive-search input');
  await field.fill('Зевс');
  await field.press('Enter');
  await page.locator('.olive-family button').filter({hasText:/^Геражена$/}).click();
  await page.click('.olive-compare');
  assert.match(await answer.innerText(),/Гера — жена, Зевс — муж/);
  await page.goBack();
  await page.waitForSelector('.olive-compare:focus');
  assert.equal(await page.innerText('.olive-family [aria-current] small'),'муж');
  await page.selectOption('#treeTabs','personal');
  await page.click('#familyCompare');
  assert.equal(await box.locator('select').first().inputValue(),await page.evaluate(()=>selected));
  await page.click('#findAtlas');
  await search('Как связаны Зевс и Гера?');
  await page.goBack();
  await hit.and(page.locator(':focus')).waitFor();
  await page.goBack();
  await page.waitForSelector('#atlasSearchPanel',{state:'hidden'});
  assert.equal(await box.locator('select').nth(1).inputValue(),'');
  await box.locator('input').first().fill('Ахилл');
  await box.locator('input').first().press('Enter');
  await box.locator('input').nth(1).fill('Патрокл');
  await box.locator('input').nth(1).press('Enter');
  assert.match(await answer.innerText(),/друзья/);
  assert.match(await answer.innerText(),/возлюбленный\.\nТроя\n/);
  await box.locator('input').first().fill('');
  await box.locator('input').nth(1).fill('');
  await box.locator('select').first().selectOption('polyphemus');
  await box.locator('select').nth(1).selectOption('poseidon');
  assert.match(await answer.innerText(),/Посейдон — отец[\s\S]*просит покарать Одиссея/);
  const directed=await page.evaluate(()=>{
    const relations=[{subject:'zeus',object:'hera',text:'А'},{subject:'hera',object:'zeus',text:'Б'}];
    const version={book:'k',people:['zeus','hera'],relations};
    const index={byId:new Map([['test',{versions:[version]}]])};
    return kinship.connections('zeus','hera',index).other.filter(r=>r.steps[0].kind==='event')
      .map(r=>[r.steps[0].from,r.steps[0].to,r.steps[0].label]);
  });
  assert.deepEqual(directed,[['zeus','hera','А'],['hera','zeus','Б']]);
  await box.getByText('Различия',{exact:true}).click();
  for(const width of [320,375,430])for(const font of [16,20]){
    await page.setViewportSize({width,height:670});
    await page.evaluate(size=>document.documentElement.style.fontSize=size+'px',font);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  for(const policy of ['names','read']){
    await page.click('#moreMenu');
    await page.selectOption('#contextVisibility',policy);
    await page.waitForSelector('#sections',{state:'hidden'});
    assert(!await box.isVisible());
    await page.click('#findAtlas');
    await page.fill('#homeSearch','Зевс и Гера');
    assert.equal(await hit.count(),0);
    if(policy==='names'){
      await page.click('#revealSearch');
      assert.equal(await hit.count(),0);
    }
    await page.goBack();
    await page.waitForSelector('#atlasSearchPanel',{state:'hidden'});
    assert(!await box.isVisible());
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(colorScheme,'✓');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const theme of ['light','dark'])await check(browser,theme);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
