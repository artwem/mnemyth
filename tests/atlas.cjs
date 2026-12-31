'use strict';
const assert = require('node:assert/strict');
require('../data/atlas.js');
require('../src/atlas/model.js');

const all = Atlas.select(), myth = Atlas.select(['m']), kun = Atlas.select(['k']);
const names = all.search();
assert.equal(new Set(names).size, 665);
assert.deepEqual(all.search(' Пи́фо '), ['Дельфы']);
assert.equal(Atlas.select([]).search().length, 0);
assert.throws(() => Atlas.select(['x']), RangeError);
assert.equal(all.card('constructor'), null);
assert.equal(all.graphic('constructor'), null);

const addresses = new Set(), scenes = new Set(), refs = new Set();
let total = 0, missing = 0, homonyms = 0, noScene = 0, direct = 0, context = 0;
for (const name of names) {
  const card = all.card(name);
  for (const row of [...card.mentions, ...card.homonyms]) {
    const ref = Atlas.key(name, row);
    refs.add(ref);
    assert.equal(all.resolve(ref), row);
    assert.equal(myth.resolve(ref), row.book === 'm' ? row : null);
    const address = Atlas.key('', row);
    addresses.add(address);
    total += row.count;
    if (row.role === 'омоним') {
      assert(card.homonyms.includes(row));
      assert.equal(row.binding, 'нет ключа');
      homonyms++;
    }
    if (row.binding === 'нет ключа') {
      assert.equal(row.episode, null);
      assert.equal(row.version, null);
      missing++;
      if (row.role === 'сцена') {
        scenes.add(address);
        noScene++;
      }
    } else {
      assert(row.episode && row.version);
      if (row.binding === 'эпизод') direct++;
      if (row.binding === 'контекст') context++;
    }
  }
}
assert.deepEqual([refs.size, addresses.size, total, direct, context, missing, homonyms, noScene, scenes.size],
  [5647, 3293, 6717, 2487, 1978, 1182, 438, 58, 44]);
assert.equal(all.card('Пафос').mentions.length, 0);
const both = myth.card('Ида (Крит)').mentions.find(r => r.file === 'ch2-122.xhtml');
assert(myth.resolve(Atlas.key('Ида (Фригия)', both)));
const shared = all.resolve('Фивы|h|ch1-13.xhtml|14');
for (const sense of ['Беотия','Египет']) assert(all.card('Фивы', sense).mentions.includes(shared));
assert(!all.card('Фивы','город Эстиона').mentions.includes(shared));
const judges = myth.card('царство Аида').mentions.filter(r => r.version === 'underworld-judges-m');
assert.deepEqual(judges.map(r => [r.file,r.p]), [['ch1-13.xhtml',77],['ch1-13.xhtml',78],['ch1-18.xhtml',15]]);

for (const [book, count] of Object.entries({m:280,h:339,t:198,k:299})) {
  const view = Atlas.select([book]);
  assert.equal(view.search().length, count);
  for (const name of names) {
    const c = view.card(name);
    for (const row of [...c.mentions,...c.homonyms,...c.links,...c.facts,...c.routes]) {
      assert.equal(row.book, book);
      for (const ref of row.refs || []) assert(view.resolve(ref));
    }
  }
  for (const route of view.routes) for (const stop of route.stops) {
    assert.equal(stop.book, book);
    for (const ref of stop.refs) assert(view.resolve(ref));
  }
  for (const layer of view.graphic('map-cosmos').places) {
    assert.deepEqual(layer.books,[book]);
    assert(view.card(layer.place,layer.sense).mentions.length);
  }
  for (const id of ['local-delphi','local-troy','local-knossos']) {
    for (const anchor of view.graphic(id).anchors) {
      assert.equal(view.resolve(Atlas.key(anchor.place,anchor)).version,anchor.version);
    }
  }
}
assert.deepEqual(myth.card('Дельфы').links.map(l => l.kind).sort(),
  ['contains','journey','location','object','rename']);
assert(!kun.card('Дельфы').links.some(l => l.kind === 'object'));
assert.deepEqual(kun.routes.find(r => r.id === 'telemachus-k').stops.filter(s => s.place === 'Итака')
  .map(s => s.kind), ['visit','plan','visit']);
assert.equal(all.graphic('map-earth').markers.length, 21);
assert(!all.graphic('map-earth').markers.some(m => m.places.includes('Лабиринт')));
assert(!myth.graphic('map-cosmos').places.some(l => l.place === 'Океан'));
assert.equal(myth.graphic('p02').place, 'Олимп');
assert.equal(kun.graphic('p02'), null);
assert.equal(kun.card('Олимп').panorama, 'p02');
assert.equal(all.card('Дельфы').plan, 'local-delphi');
console.log('Atlas model OK');
