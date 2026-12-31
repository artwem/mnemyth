'use strict';
const openMenu=require('./menu.cjs');
const assert = require('node:assert/strict');

// Scenarios 8–10. Start on map-earth with all four verified editions.
module.exports = async function plans(page, keyboard, books, app=false) {
  assert.ok(books);
  const host = app ? page.locator('#v-atlas') : page;
  const at = selector => host.locator(selector);
  const button = (action,value) => '[data-act="'+action+'"]'+
    (value == null ? '' : '[data-value="'+value+'"]');
  const hit = async selector => {
    if(app&&/info|overlay/.test(selector))await require('./atlas_menu.cjs')(host);
    const node = at(selector);
    if (keyboard) await node.press('Enter');
    else await node.click();
  };
  const back = () => hit(button('back'));
  const place = name => (keyboard ? '.earth-list ' : '.earth-map ')+button('place',name);
  const stop = value => (keyboard ? '.plan-list ' : '.plan-drawing ')+button('plan-stop',value);
  const mode = value => hit(button('plan-mode',value));
  const focused = selector => at(selector).evaluate(node => node === node.getRootNode().activeElement);
  async function checkArt(id,line) {
    const image = at('.plan-frame img');
    assert.equal(await image.getAttribute('src'),'assets/atlas/local-'+id+'.svg');
    assert.ok(await image.getAttribute('alt'));
    await image.evaluate(img=>img.decode());
    assert.equal(await at('.plan-frame svg').count(),Number(line));
    assert.ok(await at('.plan-frame').evaluate(frame=>{
      const box = frame.getBoundingClientRect();
      const buttons = [...frame.querySelectorAll('button')].map(b=>b.getBoundingClientRect());
      return buttons.every((r,i)=>r.width>=44&&r.height>=44&&r.left>=box.left&&r.right<=box.right&&
        r.top>=box.top&&r.bottom<=box.bottom&&buttons.slice(i+1).every(t=>
          t.left>=r.right||t.right<=r.left||t.top>=r.bottom||t.bottom<=r.top));
    }),id+' · 44 px');
  }
  const inputs = [
    ['Дельфы','delphi','m',[[10,51],[13,56]]],
    ['Дельфы','delphi','k',[[33,43]]],
    ['Кносс','knossos','h',[[29,315],[29,315],[29,278]]],
    ['Кносс','knossos','k',[[14,217],[15,47]]],
    ['Троя','troy','t',Array(5).fill([11,47])],
    ['Троя','troy','k',[[20,10]]]
  ];
  for (const [name,id,book,refs] of inputs) {
    if(app)await require('./atlas_menu.cjs')(host);
    await at('#filter').selectOption(book);
    await hit('.earth-scales '+button('earth-frame',1));
    if (!keyboard && id === 'delphi') {
      await hit(app ? button('earth-preview','pair') : button('earth-group','Парнас'));
      await hit('.earth-choice '+button('place',name));
    } else if (app && !keyboard) {
      await hit(button('earth-preview',id==='knossos'?'p06':'p16'));
      await hit('.earth-preview '+button('place',id==='knossos'?'Крит':name));
    } else await hit(place(id === 'knossos' ? 'Крит' : name));
    await back();
    await hit(button('earth-zoom',2));
    if (id === 'troy') assert.equal(await at(place('Ида (Фригия)')).count(),1);
    if (id === 'knossos') {
      if (!keyboard) await hit(button('earth-group','Ираклион'));
      await hit(keyboard ? place(name) : '.earth-choice '+button('place',name));
      await back();
    }
    await hit(button('earth-zoom',3));
    if (id === 'knossos') {
      await hit(place('Ираклион'));
      await back();
    }
    const coords = () => at('.earth-map '+button('place',name)).evaluate(el=>el.style.cssText);
    const initial = await coords();
    await hit(place(name));
    await hit(button('plan','local-'+id));
    await hit(button('info'));
    for (const layer of ['overview','detail']) {
      await mode(layer);
      if (app) await checkArt(id,id==='delphi');
      const count = await at('.plan-list button').count();
      assert.ok(count >= 2);
      assert.equal(await at('.plan-drawing button').count(),count);
      for (let i=0;i<count;i++) {
        await hit(stop(await at('.plan-list button').nth(i).getAttribute('data-value')));
        assert.equal(await at('.local-plan [data-act="plan-stop"][aria-pressed=true]').count(),2);
      }
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    }
    await hit(button('info'));
    if (id === 'delphi') assert.equal(await at('.plan-list').getByText(/Омфал № 7/).count(),0);
    await mode('story');
    if (app) {
      await checkArt(id,book==='h'||book==='t');
      await hit(button('overlay'));
      assert.equal(await at('.plan-drawing button,.plan-drawing svg').count(),0);
      await hit(button('overlay'));
    }
    const addresses = app && book==='h' ? [...refs.slice(0,2),null,null,null,refs[2]] : refs;
    assert.equal(await at('.plan-list button').count(),addresses.length);
    for (const [i,address] of addresses.entries()) {
      const choice = stop(await at('.plan-list button').nth(i).getAttribute('data-value'));
      await hit(choice);
      const ref = button('ref');
      if (!address) {
        assert.equal(await at(ref).count(),0);
        continue;
      }
      const [chapter,p] = address;
      assert.ok((await at(ref).getAttribute('data-value')).endsWith('|'+book+'|ch1-'+chapter+'.xhtml|'+p));
      await hit(ref);
      await hit(button('read'));
      if (app) {
        await page.locator('#readerContent .target').waitFor();
        await page.waitForFunction(book=>history.state.reader?.atlas===book,book);
        assert.equal(await page.evaluate(()=>history.state.reader.place.file),'OPS/ch1-'+chapter+'.xhtml');
        await page.click('#backToAtlas');
        await at(button('read')).waitFor();
        assert.ok(await focused(button('read')));
      } else {
        await at('main p small').filter({hasText:'§'+p}).first().waitFor();
        assert.ok((await at('main h1').innerText()).includes('§'+p));
        await back();
      }
      await back();
      assert.equal(await at(choice).getAttribute('aria-pressed'),'true');
      assert.ok(await focused(ref));
    }
    if(app)await require('./atlas_menu.cjs')(host);
    await at('#filter').selectOption(book === 'k' ? inputs.find(item=>item[1]===id)[2] : 'k');
    assert.equal(await at('[data-plan-book="'+book+'"]').count(),0);
    if (app && book!=='k') await checkArt(id,false);
    if(app)await require('./atlas_menu.cjs')(host);
    await at('#filter').selectOption(book);
    await back();
    await back();
    assert.equal(await at('#filter').inputValue(),book);
    assert.ok(await focused(place(name)));
    assert.match(await at('.earth h2').innerText(),/0,32°/);
    assert.equal(await coords(),initial);
    if (id === 'troy') {
      await hit(button('earth-zoom',2));
      assert.equal(await at(place('Ида (Фригия)')).count(),1);
    }
  }
  await hit('.earth-scales '+button('earth-frame',0));
  if(app)await require('./atlas_menu.cjs')(host);
  await at('#filter').selectOption('');
};

if (require.main===module) (async()=>{
  const fs=require('node:fs');
  const files=['K','G','M','T'].map(k=>'books/'+fs.readdirSync('books').find(n=>n.startsWith(k)&&n.endsWith('.epub')));
  const browser=await require('playwright').chromium.launch();
  async function check(width,colorScheme) {
    const page=await browser.newPage({viewport:{width,height:690},colorScheme,offline:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.setDefaultTimeout(7500);
    await page.goto(require('node:url').pathToFileURL('index.html').href);
    await page.waitForFunction(()=>window.mnemTab);
    await page.evaluate(()=>document.documentElement.style.fontSize='20px');
    await openMenu(page,'library');
    await page.setInputFiles('#importEPUB',files);
    await page.waitForFunction(()=>document.querySelector('#bookList').innerText.split('Точные ссылки').length===5);
    await page.click('.brand');
    await page.click('.primary-nav [data-tab=great]');
    await page.click('#treeAtlas');
    for(const keyboard of [false,true]) await module.exports(page,keyboard,true,true);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(width,colorScheme,'8–10 ✓');
  }
  try {
    for(const width of [320,375,430]) await Promise.all(['light','dark'].map(theme=>check(width,theme)));
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
