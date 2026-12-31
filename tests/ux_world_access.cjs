'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');

async function check(browser,partial){
  const page=await browser.newPage({offline:true,viewport:{width:375,height:670},
    colorScheme:partial?'dark':'light',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(5000);
  const click=s=>page.click(s);
  const policy=async value=>{
    await click('#moreMenu');
    await page.selectOption('#contextVisibility',value);
    await page.waitForSelector('#sections',{state:'hidden'});
  };
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(async partial=>{
    const store=await userStorage.open();
    try{
      await store.update(data=>{
        const facts=Object.keys(B).map(b=>catalog.facts.find(f=>f.book===b));
        const keys=facts.map(f=>f.key);
        data.favorites=['zeus','eileithyia'];
        data.collections=[{name:'Четыре книги',facts:keys}];
        data.learning={stars:keys,seen:keys,done:partial?[...facts.map(f=>f.chapters[0]),
          'k:ch1-19.xhtml:id76','m:ch1-26.xhtml:id166','h:ch1-37.xhtml:id117','t:ch1-3.xhtml:id5']:[],
          factViews:{},reviews:{},safe:false};
        for(const {ref:{b,f,anchor,c,p}} of facts){
          const position={b,file:'OPS/'+f,anchor,p,chapter:c};
          data.positions[b]=position;
          data.bookmarks.push({...position,label:B[b]+' · '+c});
        }
      });
    }finally{store.close()}
  },partial);
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  const before=await profile(page);
  assert.equal(before.learning.done.length,partial?8:0);
  assert(before.learning.done.every(Boolean));
  const atlas=page.locator('#v-atlas');
  const start=atlas.locator('[data-act=start]');
  const input=page.locator('.olive-search input');
  async function hiddenTree(){
    await page.waitForSelector('#treeTools');
    assert.match(await page.innerText('#treeTools'),/Родство скрыто/);
    assert.equal(await page.locator('#treeTabs:visible,#v-great:visible,#branchArea:visible,.olive-detail:visible').count(),0);
    assert(await page.isVisible('#treeAtlas'));
  }
  async function warning(book,mode){
    if(!await start.isVisible())await atlas.locator('.notice summary').click();
    await start.waitFor();
    assert.match(await start.innerText(),/Временно/);
    assert.match(await atlas.locator('aside.notice').innerText(),/до выхода из атласа/);
    assert.equal(await atlas.locator('#filter').inputValue(),book);
    assert.equal(await atlas.locator('[data-act=read],[data-act=character],[data-act=episode]').count(),0);
    if(!partial||mode==='names')assert.equal(await atlas.locator('img,svg,article,[data-act=place]').count(),0);
    assert.equal(await page.inputValue('#contextVisibility'),mode);
  }
  await click('.primary-nav [data-tab=great]');
  // Default direct edges of Zeus in d6dcc66, counting distinct roles separately.
  for(const [book,edges] of [['k',55],['m',52],['h',46],['t',40],['',64]]){
    await menu.selectBook(page,book);
    await input.waitFor();
    for(const [name,books] of [['Илифия','h'],['Аглая','m'],['Геба','kh'],['Метида','mht']]){
      await input.fill(name);
      const hits=await page.locator('.olive-hits button').allTextContents();
      assert.equal(hits.some(text=>text.startsWith(name+' · ')),!book||books.includes(book),name);
    }
    await input.fill('Зевс');
    await input.press('Enter');
    assert.match(await page.innerText('.olive-detail'),/Зевс/);
    assert.equal(await page.locator('.olive-lines path').count(),edges);
    assert.equal((await page.innerText('.olive-detail')).includes('Илифия'),!book||book==='h');
    await click('#treeAtlas');
    assert.equal(await start.count(),0);
    await atlas.locator('.earth-map').waitFor();
    assert.equal(await atlas.locator('#filter').inputValue(),book);
    for(const mode of ['names','read']){
      await policy(mode);
      await warning(book,mode);
      if(partial&&mode==='read'){
        const place=({k:'Авлида',m:'Акид',h:'Абдера',t:'Анатолия'})[book]||'Авлида';
        await atlas.locator('input').fill(place);
        await atlas.locator('[data-act=result][data-value="'+place+'"]').click();
        assert.equal(await atlas.locator('h1').innerText(),place);
        assert.equal(await atlas.locator('img,[data-act=episode],[data-act=character],[data-act=read]').count(),0);
        const addresses=await atlas.locator('[data-act=ref]').evaluateAll(nodes=>nodes.map(n=>n.dataset.value));
        assert.ok(addresses.length&&addresses.every(key=>!book||key.split('|')[1]===book));
        await page.goBack();
        await atlas.locator('[data-act=result]').first().waitFor();
        await page.goBack();
        await atlas.locator('.earth-map').waitFor();
      }
      // Decline. The original history entry may still contain the selected Zeus.
      await atlas.locator('[data-act=back]').click();
      await hiddenTree();
      await click('#treeAtlas');
      await warning(book,mode);
      await start.click();
      await atlas.locator('.earth-map').waitFor();
      await click('#treeFamily');
      await hiddenTree();
      await page.goBack();
      await warning(book,mode);
    }
    await click('#treeFamily');
    await hiddenTree();
    await policy('all');
    if(!await input.isVisible())await page.selectOption('#treeTabs','great');
    await input.waitFor();
    assert.deepEqual(await profile(page),{...before,bookScope:book});
    console.log(book||'all books',partial?'partial':'empty','all / names / read ✓');
  }
  // Changing the policy or scope revokes a live grant, even without leaving the map.
  await policy('names');
  await click('#treeAtlas');
  await warning('','names');
  await start.click();
  await atlas.locator('.earth-map').waitFor();
  await policy('read');
  await warning('','read');
  await start.click();
  await atlas.locator('.earth-map').waitFor();
  await menu.selectBook(page,'k');
  await warning('k','read');
  await page.goBack();
  await page.waitForSelector('#v-home');
  assert.equal(await page.inputValue('#book'),'k');
  assert.deepEqual(await profile(page),{...before,bookScope:'k'});
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const partial of [false,true])await check(browser,partial)}
  finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
