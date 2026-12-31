'use strict';
const openMenu=require('./menu.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const files=['K','G','M','T'].map(k=>'books/'+fs.readdirSync('books').find(n=>n.startsWith(k)&&n.endsWith('.epub')));

async function check(browser,width,colorScheme,edition){
  const page=await browser.newPage({viewport:{width,height:690},colorScheme,offline:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.evaluate(()=>document.documentElement.style.fontSize='20px');
  if(edition!=='missing'){
    await openMenu(page,'library');
    if(edition==='exact'){
      await page.setInputFiles('#importEPUB',files);
      await page.waitForFunction(()=>document.querySelector('#bookList').innerText.split('Точные ссылки').length===5);
    }else{
      const buffer=fs.readFileSync(files[0]);
      buffer[10]^=1; // Change only a ZIP timestamp in memory.
      await page.setInputFiles('#importEPUB',{name:'other.epub',mimeType:'application/epub+zip',buffer});
      await page.getByText(/Книга добавлена.*Другое издание/).waitFor();
    }
    await page.click('.brand');
  }
  await openMenu.selectBook(page,'m');
  await page.click('.primary-nav [data-tab=great]');
  await page.click('#treeAtlas');
  const atlas=page.locator('#v-atlas');
  const act=(a,v)=>atlas.locator('[data-act="'+a+'"]'+(v?'[data-value="'+v+'"]':'')).first();
  const click=(a,v)=>act(a,v).click();
  const filter=async id=>{
    await require('./atlas_menu.cjs')(atlas);
    await atlas.locator('#filter').selectOption(id);
  };
  const focus=async(a,v)=>page.waitForFunction(([a,v])=>{
    const el=document.querySelector('#v-atlas').shadowRoot.activeElement;
    return !history.state.episode&&el?.dataset.act===a&&(!v||el.dataset.value===v);
  },[a,v]);
  async function read(key){
    const ref=act('ref',key);
    await ref.waitFor({state:'attached'});
    if(!await ref.isVisible())await ref.locator('xpath=ancestor::details/summary').click();
    await ref.press('Enter');
    await click('read');
    if(edition==='exact'){
      const target=page.locator('#readerContent .target');
      await target.waitFor();
      await page.waitForFunction(()=>history.state.reader?.atlas);
      assert.ok(await target.evaluate(el=>el.getBoundingClientRect().top<innerHeight&&el.getBoundingClientRect().bottom>0));
      assert.equal(await page.evaluate(()=>history.state.reader.place.file),'OPS/'+key.split('|')[2]);
      if(key.endsWith('|27'))assert.match(await target.innerText(),/^олимп$/i);
      await page.click('#backToAtlas');
      await focus('read');
    }else{
      const message=atlas.locator('[role=status]');
      await message.filter({hasText:edition==='missing'?'Добавьте книгу':'Другое издание'}).waitFor();
      assert.match(await message.innerText(),/§42/);
      assert.equal(await page.isVisible('#reader'),false);
      if(width===375&&colorScheme==='light'){
        const chooser=page.waitForEvent('filechooser');
        await atlas.locator('#atlasImport').click();
        if(edition==='other')page.once('dialog',dialog=>dialog.accept());
        await (await chooser).setFiles(files[0]);
        // Atlas §42 counts all paragraphs. In the reader this is the 34th p.p1.
        await page.waitForSelector('#readerContent .target[data-para="34"]');
        assert.equal(await page.evaluate(()=>readerNavigation.snapshot().place.file),'OPS/ch1-30.xhtml');
        await page.waitForFunction(()=>history.state.reader?.atlas);
        await page.click('#backToAtlas');
        await focus('read');
      }
    }
    await page.goBack();
    await focus('ref',key);
  }
  await filter('k');
  await click('routes');
  const second='Остров Эола|k|ch1-30.xhtml|42';
  await read(second);
  assert.equal(await act('stop',second).getAttribute('aria-pressed'),'true');
  if(edition==='exact'){
    await click('stop',second);
    await click('episode');
    await atlas.getByText(/Полная карточка недоступна/).waitFor();
    await page.goBack();
    await focus('episode');
    await page.goBack();
    await focus('stop',second);
    await filter('h');
    await click('plans');
    assert.equal(await act('ref','Симплегады|h|ch1-21.xhtml|256').count(),0);
    await read('Симплегады|h|ch1-21.xhtml|316');
    await page.goBack();
    await focus('routes');
    for(const key of ['Олимп|k|ch1-5.xhtml|27','Дельфы|m|ch1-13.xhtml|56','Ида (Фригия)|t|ch1-3.xhtml|14']){
      const [name,book]=key.split('|');
      await filter(book);
      await click('search');
      await atlas.locator('input').fill(name);
      await click('result',name);
      await read(key);
      if(book==='m'){
        await click('ref',key);
        await click('episode');
        await page.waitForSelector('dialog.episode[open] [data-version="deucalion-flood-m"]');
        await page.click('[aria-label="Закрыть эпизод"]');
        await focus('episode');
        await page.goBack();
        await focus('ref',key);
      }
      await page.goBack();
      await focus('result',name);
      await page.goBack();
      await focus('search');
    }
    await filter('m');
    await click('earth-frame',1);
    await atlas.locator('.earth-list [data-value="Дельфы"]').click();
    await act('scene').waitFor();
    await page.goBack();
    await focus('place','Дельфы');
    await click('earth-zoom',2);
    await click('earth-zoom',3);
    const pin=atlas.locator('.earth-map [data-value="Дельфы"]');
    await pin.click();
    await click('scene','Дельфы|m|ch1-13.xhtml|56');
    await click('again');
    const character=act('character');
    const id=await character.getAttribute('data-value');
    await character.click();
    await page.waitForSelector('#profile .directory-card');
    await page.goBack();
    await focus('character',id);
    await click('read');
    await page.waitForFunction(()=>history.state.reader?.atlas==='m');
    await page.goBack();
    await focus('read');
    await page.goBack();
    await focus('again','Дельфы|m|ch1-13.xhtml|56');
    await page.goBack();
    await focus('place','Дельфы');
    assert.ok(await pin.evaluate(el=>el.getRootNode().activeElement===el));
    assert.match(await atlas.locator('.earth h2').innerText(),/0,32°/);
  }
  assert.equal(await page.inputValue('#book'),'m');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,colorScheme,edition,'✓');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])
      await Promise.all(['exact','missing','other'].map(edition=>check(browser,width,theme,edition)));
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
