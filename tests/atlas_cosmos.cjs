'use strict';

const assert = require('node:assert/strict');

module.exports = async function(page, keyboard, books) {
  const panel = keyboard ? '.cosmos-list' : '.cosmos-map';
  const action = (act, value, parent = '') => page.locator(
    parent+' [data-act="'+act+'"]'+(value === undefined ? '' : '[data-value="'+value+'"]'));
  const hit = async button => {
    if (keyboard) {
      await button.focus();
      await page.keyboard.press('Enter');
    } else await button.click();
  };
  const back = () => hit(action('back'));
  const filter = id => page.selectOption('#filter',id);
  const place = name => action('place',name,panel);
  const selected = async button => {
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    assert(await button.evaluate(el => document.activeElement === el));
  };
  async function read(button,p,end = p) {
    if (!await button.isVisible()) await hit(button.locator("xpath=ancestor::details/summary"));
    await hit(button);
    await hit(action('read'));
    if (books) {
      await page.locator('main h1').filter({hasText:'§'+p}).waitFor();
      for (let i=p; i<=end; i++) {
        const node = page.locator('main p').filter({has:page.getByText('§'+i,{exact:true})});
        assert((await node.innerText()).length>6);
      }
      await back();
    } else {
      await page.locator('[role=status]').filter({hasText:'Для сверки добавьте точное издание'}).waitFor();
      assert((await page.locator('[role=status]').innerText()).includes('§'+p));
    }
    await back();
    assert(await button.evaluate(el=>el === document.activeElement));
  }
  async function stop(name,book,chapter,p) {
    const button = action('ref',name+'|'+book+'|ch1-'+chapter+'.xhtml|'+p,panel);
    await read(button,p);
    await selected(button);
  }

  await hit(action('map','cosmos'));
  assert.deepEqual(await action('place',undefined,'.cosmos-list').allTextContents(),
    ['Олимп','Земля','Океан','Царство Аида','Тартар']);
  const arcs = place('Океан');
  assert.equal(await arcs.count(),keyboard ? 1 : 2);
  for (let i=0; i<await arcs.count(); i++) {
    await hit(arcs.nth(i));
    await back();
    await selected(arcs.nth(i));
  }
  await hit(place('Земля'));
  await hit(action('locate','earth'));
  assert.equal(await action('map','earth').getAttribute('aria-pressed'),'true');
  await back();
  await back();
  await selected(place('Земля'));
  for (const name of ['царство Аида','Тартар']) {
    await hit(place(name));
    assert.equal(await action('locate','earth').count(),0);
    await back();
    await selected(place(name));
  }

  await filter('m');
  await hit(action('cosmos-depth','deep'));
  await stop('Стикс','m',13,76);
  await stop('царство Аида','m',13,77);
  await stop('царство Аида','m',18,15);
  await stop('Тартар','m',13,80);
  const sisyphus = async parent => {
    await hit(action('place','Тартар',parent));
    await read(action('panorama','p19'),159,161);
    await back();
  };
  await sisyphus('.cosmos-list');
  assert.equal(await action('ref','Тартар|m|ch1-13.xhtml|80',panel).getAttribute('aria-pressed'),'true');
  await hit(action('cosmos-depth','overview'));
  await sisyphus(panel);
  await selected(place('Тартар'));

  await hit(action('cosmos-depth','deep'));
  await filter('h');
  await stop('Стикс','h',17,6);
  await hit(action('place','Тартар','.cosmos-list'));
  await read(action('ref','Тартар|h|ch1-37.xhtml|94').first(),94);
  await back();
  await filter('t');
  await stop('Стикс','t',7,92);
  assert.equal(await page.locator('.cosmos-deep [stroke="var(--accent)"]').count(),0);
  assert.equal(await action('ref',undefined,panel).count(),1);
  await hit(action('cosmos-depth','overview'));
  assert.equal(await arcs.count(),0);
  await hit(action('cosmos-depth','deep'));
  await filter('k');
  await hit(action('cosmos-path','k'));
  await stop('Ахерон','k',5,64);
  await hit(action('cosmos-path','ko'));
  await stop('Стикс','k',15,103);
  assert.equal(await action('ref','Ахерон|k|ch1-5.xhtml|64',panel).count(),0);
  await filter('');
  await hit(action('cosmos-path','m'));
  assert.equal(await action('ref',undefined,panel).count(),7);
  await hit(action('cosmos-depth','overview'));
};
