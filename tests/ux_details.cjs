'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');

async function check(browser,width,colorScheme,size){
  const page=await browser.newPage({offline:true,colorScheme,reducedMotion:'reduce',viewport:{width,height:670}});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(px=>document.documentElement.style.fontSize=px+'px',size);
  const tab=name=>page.click('.primary-nav [data-tab='+name+']');
  const feed=page.locator('#v-facts');
  const button=name=>feed.getByRole('button',{name,exact:true});
  const search=feed.getByRole('searchbox');
  const status=feed.getByLabel('Показывать');
  const surprise=button('Удивить меня');
  const cards=feed.locator('[data-fact]');
  const back=button('← Вернуться');
  const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const position=async link=>{
    await link.evaluate(e=>e.scrollIntoView({block:'center'}));
    return page.evaluate(()=>scrollY);
  };
  async function restored(link,y){
    await link.and(page.locator(':focus')).waitFor();
    assert.equal(await page.evaluate(()=>scrollY),y);
    const box=await link.boundingBox();
    assert(box.y>=0&&box.y+box.height<=(await page.locator('.primary-nav').boundingBox()).y);
    await fit();
  }

  await tab('facts');
  await button('Детали').click();
  await fit();
  const star=cards.first().locator('[aria-label^="В избранное"]');
  await star.click();
  await cards.locator('[aria-pressed=true]').first().waitFor();
  await status.selectOption('star');
  assert.equal(await cards.count(),1);
  await star.click();
  await button('Сбросить фильтры').waitFor();
  assert(await surprise.isDisabled());
  // At 320 px with large text the persistent undo notice covers the reset button.
  const notice=page.locator('.saved-notice');
  await notice.getByRole('button',{name:'Закрыть уведомление'}).click();
  await notice.waitFor({state:'detached'});
  await button('Сбросить фильтры').click();
  const title='Сокровища, которые сдули надежду';
  await search.fill(title);
  const theme=await page.evaluate(()=>catalog.facts.find(f=>f.key==='o4').topic);
  const topics=feed.getByLabel('Темы',{exact:true});
  await topics.selectOption(theme);
  assert.equal(await cards.count(),1);
  const y=await position(surprise);
  await surprise.press('Enter');
  await button('Завершить подборку').waitFor();
  assert.equal(await cards.getAttribute('data-fact'),'o4');
  const hero=cards.locator('.quick-person').first();
  const heroY=await position(hero);
  await hero.click();
  await page.click('#fullCard');
  await page.locator('#profile').waitFor();
  await page.goBack();
  await restored(hero,heroY);
  await tab('home');
  await tab('facts');
  await restored(hero,heroY);
  await back.click();
  await restored(surprise,y);
  assert.equal(await search.inputValue(),title);
  assert.equal(await topics.inputValue(),theme);
  await status.selectOption('fresh');
  await button('Отметить просмотр').click();
  await button('Сбросить фильтры').waitFor();
  assert(await surprise.isDisabled());
  await button('Сбросить фильтры').click();
  await feed.locator('.fact-groups summary').click();
  const group=button('Когда видимость обманывает · 4');
  const groupY=await position(group);
  await group.press('Enter');
  await button('Следующая история →').click();
  const second=await cards.getAttribute('data-fact');
  await button('← Предыдущая история').click();
  assert.notEqual(await cards.getAttribute('data-fact'),second);
  await button('Следующая история →').click();
  assert.equal(await cards.getAttribute('data-fact'),second);
  await page.goBack();
  await restored(group,groupY);
  await button('Детали').click();
  await search.fill(title);
  await button('В коллекцию').click();
  const editor=page.locator('#editCollections');
  await editor.locator('input').fill('Море');
  await editor.getByText('Добавить').click();
  await editor.locator('[aria-pressed=true]').waitFor();
  await editor.getByText('Готово').click();
  await button('Мои коллекции').click();
  await search.fill('Сокровища');
  const personal=button('Моя · Море · 1');
  const personalY=await position(personal);
  await personal.press('Enter');
  await cards.waitFor();
  assert.equal(await cards.getAttribute('data-fact'),'o4');
  await back.click();
  await restored(personal,personalY);
  assert.equal(await search.inputValue(),'Сокровища');
  await personal.click();
  await button('В коллекцию').click();
  await editor.locator('[aria-pressed=true]').click();
  await editor.locator('[aria-pressed]').waitFor({state:'detached'});
  await page.keyboard.press('Escape');
  await cards.waitFor({state:'detached'});
  await back.click();
  await button('Сбросить фильтры').waitFor();
  assert.equal(await personal.count(),0);
  assert.deepEqual(errors,[]);
  console.log('Details OK',width,colorScheme,size);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [375,320,430])for(const scheme of ['light','dark'])
      for(const size of [16,20])await check(browser,width,scheme,size);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
