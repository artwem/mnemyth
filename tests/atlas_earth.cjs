'use strict';

const assert = require('node:assert/strict');

// Сценарии 1, 3, смена книги в p02 (6) и повтор без EPUB (7).
module.exports = async function(page, keyboard, books) {
  function locate(action, value, scope='') {
    return page.locator(scope+' [data-act="'+action+'"]'+(value===undefined?'':'[data-value="'+value+'"]'));
  }
  async function press(...args) {
    const button = locate(...args).first();
    if (keyboard) await button.press('Enter');
    else await button.click();
  }
  const back = () => press('back');
  const earth = keyboard ? '.earth-list' : '.earth-map';
  const cosmos = keyboard ? '.cosmos-list' : '.cosmos-map';
  const filter = page.locator('#filter');
  const checkZoom = async label => assert.ok((await page.locator('.earth h2').innerText()).endsWith(label+'°'));
  const checkFocus = async (name,scope) => {
    const button=locate('place',name,scope);
    assert.ok(await button.evaluate(el => el===document.activeElement && el.getBoundingClientRect().top>=0 &&
      el.getBoundingClientRect().bottom<=innerHeight && el.getAttribute('aria-pressed')==='true'), scope+' '+name);
  };
  await press('earth-frame',1,keyboard?'.earth-scales':'.earth-map');
  if(!keyboard) await press('earth-group','Парнас');
  for(const [zoom,label] of [[1,'8'],[2,'1,6'],[3,'0,32']]) {
    if(zoom>1) await press('earth-zoom',zoom);
    await checkZoom(label);
    const scope = !keyboard && zoom===1 ? '.earth-choice' : earth;
    for(const name of ['Парнас','Дельфы']) {
      await press('place',name,scope);
      assert.ok((await page.locator('main h1').innerText()).includes(name));
      await back();
      await checkFocus(name,scope);
      await checkZoom(label);
    }
  }
  const a = await locate('place','Парнас','.earth-map').boundingBox();
  const b = await locate('place','Дельфы','.earth-map').boundingBox();
  assert.ok(a.y+a.height<=b.y && a.x>b.x && [a,b].every(r=>r.width>=44&&r.height>=44));

  await filter.selectOption('m');
  await press('earth-frame',1,'.earth-scales');
  await press('place','Олимп',earth);
  await back();
  await checkFocus('Олимп',earth);
  await press('earth-zoom',2);
  await checkZoom('1,6');
  async function paragraph(book,chapter,p) {
    const ref='Олимп|'+book+'|ch1-'+chapter+'.xhtml|'+p;
    const target=locate('ref',ref).first();
    while(!await target.isVisible()) {
      const closed=target.locator('xpath=ancestor::details[not(@open)]/summary').first();
      if(keyboard) await closed.press('Enter');
      else await closed.click();
    }
    await press('ref',ref);
    await press('read');
    if(books) {
      await page.locator('main p small').filter({hasText:'§'+p}).first().waitFor();
      assert.ok((await page.locator('main h1').innerText()).includes('§'+p));
      assert.ok((await page.locator('main p').first().innerText()).length>12);
      await back();
    } else {
      await page.locator('[role=status]').filter({hasText:'Для сверки добавьте точное издание'}).waitFor();
      assert.ok((await page.locator('[role=status]').innerText()).includes('§'+p));
    }
    await back();
    assert.equal(await filter.inputValue(),book);
    assert.equal(await page.locator(':focus').getAttribute('data-value'),ref);
  }
  for(const [book,chapter,p] of [['m',12,121],['h',13,268],['t',12,73],['k',5,42]]) {
    await filter.selectOption(book);
    await press('place','Олимп',earth);
    await paragraph(book,chapter,p);
    await press('locate','cosmos');
    assert.equal(await locate('place','Олимп',cosmos).getAttribute('aria-pressed'),'true');
    await press('place','Олимп',cosmos);
    await paragraph(book,chapter,p);
    await back();
    await checkFocus('Олимп',cosmos);
    await press('map','earth');
    await checkZoom('1,6');
    assert.equal(await filter.inputValue(),book);
    await back();
    await back();
    await checkFocus('Олимп',earth);
  }
  await press('earth-frame',0,'.earth-scales');
  await press('map','cosmos');
  await press('place','Олимп',cosmos);
  await press('locate','earth');
  await checkZoom('8');
  await back();
  await back();
  await filter.selectOption('');
  await press('map','earth');
  await press('earth-frame',0,'.earth-scales');
};
