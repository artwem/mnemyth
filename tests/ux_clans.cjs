'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {selectBook}=require('./menu.cjs');

async function check(browser,width,colorScheme,font){
  const page=await browser.newPage({viewport:{width,height:670},colorScheme,offline:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(6000);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(size=>document.documentElement.style.fontSize=size+'px',font);
  const choose=id=>page.selectOption('#branchmenu',id);
  const click=selector=>page.click(selector);
  const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await click('.primary-nav [data-tab=great]');
  await page.selectOption('#treeTabs','parts');
  await choose('olympus');
  await click('#ov-olympus [data-path=zeus]');
  await click('#ov-olympus [data-path="zeus,aeacus"]');
  await choose('aeacus');
  const clan=page.locator('#ov-aeacus');
  await clan.locator('.tree-lookup summary').press('Enter');
  assert.match(await clan.locator('.tree-lookup').innerText(),/Спор за доспехи/);
  await clan.locator('.clan-families summary').press('Enter');
  assert(await clan.locator('.childrenline [data-person=ajax]').isVisible());
  await fit();
  await click('#ov-aeacus [data-path=telamon]');
  await click('#ov-aeacus [data-path=peleus]');
  const search=page.locator('#branchArea .tree-nav input');
  await search.fill('Ахилл');
  await page.getByText('Великое древо · Ахилл',{exact:true}).press('Enter');
  assert(await page.locator('#v-great').evaluate(root=>{
    const state=root.snapshot();
    return state.id==='achilles'&&state.fitting;
  }));
  await page.goBack();
  await search.waitFor();
  assert.equal(await search.inputValue(),'Ахилл');
  await search.fill('');
  const branches='#overviewcontent [data-expand][aria-expanded=true]';
  assert.equal(await page.locator(branches).count(),4);
  await click('#branchArea [aria-label="Увеличить древо"]');
  await click('#ov-aeacus .lineage .nested [data-person=achilles]');
  const y=await page.evaluate(()=>scrollY);
  await click('#centerTree');
  await click('#goBack');
  await page.waitForSelector('#ov-aeacus .lineage .nested [data-person=achilles]');
  assert.equal(await page.evaluate(()=>scrollY),y);
  assert.equal(await page.innerText('#branchArea [aria-label="Исходный масштаб"]'),'115%');
  assert.equal(await page.locator(branches).count(),4);
  assert(await page.isVisible('#ov-olympus .nested .nested [data-person=telamon]'));
  assert(await clan.locator('.clan-families[open]').isVisible());
  assert(await clan.locator('.tree-lookup[open]').isVisible());
  await fit();
  await click('#collapseAll');
  assert.equal(await page.locator('#overviewcontent details[open]').count(),0);
  assert.equal(await page.locator(branches).count(),0);
  await page.locator('#branchRoots [data-group=aeacus]').press('Enter');
  assert(await clan.locator('.lineage').isVisible());
  if(width===375&&font===16&&colorScheme==='light'){
    for(const book of ['','k','m','h','t']){
      if(book)await selectBook(page,book);
      // Both presentations must cover the same people once, irrespective of edition.
      const missing=await page.evaluate(()=>groups.filter(([id])=>{
        const panel=$('ov-'+id);
        loadGroup(panel);
        const ids=s=>[...panel.querySelectorAll(s)].map(b=>b.dataset.person).sort().join();
        const expected=bygroup[id].map(o=>o.id).sort().join();
        return ids('.childrenline .personnode,.familyunit .nodes .personnode')!==expected||
          ids('.lineage>ul>li>.personnode')!==expected;
      }));
      assert.deepEqual(missing,[],book);
    }
    for(const mode of ['names','read']){
      await click('#moreMenu');
      await page.selectOption('#contextVisibility',mode);
      await page.waitForSelector('#branchArea',{state:'hidden'});
      assert.equal(await page.locator('#overviewcontent>*,#branchRoots>*,#branchmenu>*').count(),0);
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
