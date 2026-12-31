'use strict';
const assert = require('node:assert/strict');

// Scenarios 8–10. Start on map-earth with all four verified editions.
module.exports = async function plans(page, keyboard) {
  const at = selector => page.locator(selector);
  const button = (action,value) => '[data-act="'+action+'"]'+
    (value == null ? '' : '[data-value="'+value+'"]');
  const hit = async selector => {
    const node = at(selector);
    if (keyboard) await node.press('Enter');
    else await node.click();
  };
  const back = () => hit(button('back'));
  const place = name => (keyboard ? '.earth-list ' : '.earth-map ')+button('place',name);
  const stop = value => (keyboard ? '.plan-list ' : '.plan-drawing ')+button('plan-stop',value);
  const mode = value => hit(button('plan-mode',value));
  const focused = selector => at(selector).evaluate(node => node === document.activeElement);
  const inputs = [
    ['Дельфы','delphi','m',[[10,51],[13,56]]],
    ['Дельфы','delphi','k',[[33,43]]],
    ['Кносс','knossos','h',[[29,315],[29,315],[29,278]]],
    ['Кносс','knossos','k',[[14,217],[15,47]]],
    ['Троя','troy','t',Array(5).fill([11,47])],
    ['Троя','troy','k',[[20,10]]]
  ];
  for (const [name,id,book,refs] of inputs) {
    await at('#filter').selectOption(book);
    await hit('.earth-scales '+button('earth-frame',1));
    if (!keyboard && id === 'delphi') {
      await hit(button('earth-group','Парнас'));
      await hit('.earth-choice '+button('place',name));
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
      const count = await at('.plan-list button').count();
      assert.ok(count >= 2);
      assert.equal(await at('.plan-drawing button').count(),count);
      for (let i=0;i<count;i++) {
        await hit(stop(i));
        assert.equal(await at('.local-plan [data-act="plan-stop"][aria-pressed=true]').count(),2);
      }
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    }
    await hit(button('info'));
    if (id === 'delphi') assert.equal(await at('.plan-list').getByText(/Омфал № 7/).count(),0);
    await mode('story');
    assert.equal(await at('.plan-list button').count(),refs.length);
    for (const [i,[chapter,p]] of refs.entries()) {
      const choice = stop(book+i);
      await hit(choice);
      const ref = button('ref');
      assert.ok((await at(ref).getAttribute('data-value')).endsWith('|'+book+'|ch1-'+chapter+'.xhtml|'+p));
      await hit(ref);
      await hit(button('read'));
      await at('main p small').filter({hasText:'§'+p}).first().waitFor();
      assert.ok((await at('main h1').innerText()).includes('§'+p));
      await back();
      await back();
      assert.equal(await at(choice).getAttribute('aria-pressed'),'true');
      assert.ok(await focused(ref));
    }
    await at('#filter').selectOption(book === 'k' ? inputs.find(item=>item[1]===id)[2] : 'k');
    assert.equal(await at('[data-plan-book="'+book+'"]').count(),0);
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
  await at('#filter').selectOption('');
};
