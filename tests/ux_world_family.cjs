'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {selectBook}=require('./menu.cjs');

async function check(browser,width,colorScheme,font){
  const page=await browser.newPage({offline:true,viewport:{width,height:670},colorScheme,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(size=>{
    document.documentElement.style.fontSize=size+'px';
    localStorage.setItem('mnem-tree','close');
  },font);
  await page.click('.primary-nav [data-tab=great]');
  const tree=page.locator('#personaltree');
  const field=tree.locator('#treeName');
  const press=selector=>tree.locator(selector).press('Enter');
  const center=async name=>{
    await field.fill(name);
    await tree.getByText('В центр · '+name,{exact:true}).press('Enter');
  };
  assert.equal(await page.inputValue('#treeTabs'),'personal');
  assert.equal(await tree.locator('input[type=search]').count(),1);
  await press('[data-expand=cronus]');
  await press('[data-mode=kids]');
  assert(!await tree.locator('.lineage-parents').isVisible());
  await press('[data-mode=family]');
  assert(await tree.locator('[data-expand=cronus][aria-expanded=true]').isVisible());
  await field.fill('Уран');
  await field.press('Enter');
  assert(await tree.locator('.nested .personnode:focus').isVisible());
  await press('.legend-toggle');
  await press('[aria-label="Увеличить древо"]');
  await field.fill('Ахилл');
  await tree.getByText('Великое древо · Ахилл',{exact:true}).click();
  const map=page.locator('#v-great');
  assert(await map.locator('.olive-port:focus').isVisible());
  async function checkFit(person){
    const {id,fitting}=await map.evaluate(root=>root.snapshot());
    assert.equal(id,person);
    assert.equal(fitting,true);
    assert(await map.locator('.olive-family button').count()>0);
  }
  await checkFit('achilles');
  await map.getByLabel('Приблизить',{exact:true}).click();
  await map.locator('input[type=search]').fill('Зевс');
  await map.locator('input[type=search]').press('Enter');
  await checkFit('zeus');
  await page.goBack();
  await field.waitFor();
  assert.equal(await field.inputValue(),'Ахилл');
  await field.press('Enter');
  await tree.locator('.focus[data-person=achilles]').waitFor();
  await page.goBack();
  await tree.locator('.focus[data-person=zeus]').waitFor();
  assert.equal(await field.inputValue(),'Ахилл');
  assert.equal(await tree.getByLabel('Исходный масштаб').innerText(),'115%');
  assert(await tree.locator('.tree-legend').isVisible());
  assert(await tree.locator('[data-expand=cronus][aria-expanded=true]').isVisible());
  await center('Афина');
  const siblings=tree.locator('.near-kin').filter({hasText:'Братья'});
  await siblings.locator('summary').press('Enter');
  assert.match(await siblings.innerText(),/брат по отцу\s*Аполлон/i);
  await center('Афродита');
  await press('.fold summary');
  assert.match(await tree.innerText(),/Альтернативные родители/i);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(width===375&&font===16&&colorScheme==='light'){
    await center('Зевс');
    for(const book of ['','k','m','h','t']){
      if(book)await selectBook(page,book);
      const {expected,actual}=await tree.evaluate(root=>{
        const zeus=D.zeus;
        const ids=s=>[...root.querySelectorAll(s)].map(n=>n.dataset.person);
        return {
          expected:[zeus.parents,zeus.partners,kinship.siblings(zeus).map(s=>s.id),kidGroups(zeus).map(g=>g.ids)],
          actual:[ids('.lineage-parents .personnode'),ids('.near-kin:first-of-type .personnode'),
            ids('.near-kin:last-of-type .personnode'),[...root.querySelectorAll('.lineage-kids>ul')].map(ul=>
              [...ul.querySelectorAll('.personnode')].map(n=>n.dataset.person))]
        };
      });
      assert.deepEqual(actual,expected,book);
    }
    await page.selectOption('#treeTabs','parts');
    await page.goBack();
    await field.waitFor();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'treeTabs');
    for(const mode of ['names','read']){
      await page.click('#moreMenu');
      await page.selectOption('#contextVisibility',mode);
      await page.waitForSelector('#sections',{state:'hidden'});
      assert(!await tree.isVisible());
      await page.goBack();
      assert(!await tree.isVisible());
    }
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,colorScheme,font,'✓');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [375,320,430])for(const theme of ['light','dark'])
      for(const size of [16,20])await check(browser,width,theme,size);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
