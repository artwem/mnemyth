'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
require('../data/atlas.js');
require('../src/atlas/model.js');
global.window = global;
require('../src/atlas/earth.js');
require('../src/atlas/cosmos.js');
require('../src/atlas/plans.js');
const samples = vm.runInNewContext(fs.readFileSync(require.resolve('../assets/atlas/samples.js'),'utf8')+';atlasSamples');
const helpers = {
  art:({id,view}) => samples.find(i => i.id === id && (!view || i.view === view)),
  btn:(label,act,value,attrs) => `<button ${attrs}>${label}</button>`,
  esc:value => value || ''
};
const {earth} = AtlasEarth(helpers);
const {cosmos} = AtlasCosmos(helpers);
const {plan} = AtlasPlans(helpers);
const all = Object.keys(Atlas.books);
const snapshot = JSON.stringify(AtlasData);

for (const books of [all,...all.map(b => [b])]) {
  const state = {books,info:true,frame:0,zoom:0};
  const empty = Atlas.select(books,()=>false);
  assert.deepEqual(empty.search(),[]);
  assert.deepEqual(empty.routes,[]);
  assert.deepEqual(empty.graphic('map-earth').markers,[]);
  assert.deepEqual(empty.graphic('map-cosmos').places,[]);
  assert.doesNotMatch(earth(state,empty)+earth({...state,zoom:1,frame:1},empty),
    /Итака|Делос|Крит|Колхида|Дельфы|Парнас|Олимп/);
  assert.doesNotMatch(cosmos(state,empty)+cosmos({...state,deep:true},empty),
    /Тартар|Аида|Олимп|Океан|Орфей|Ахилл/);
  assert.doesNotMatch(plan({...state,plan:'local-delphi'},empty),/Орест|Аполлон|Дельфы/);
  for (const id of Object.keys(AtlasData.graphics).filter(id=>!id.startsWith('map-'))) {
    assert.equal(empty.graphic(id),null);
  }

  const allowed = row => /^ch1-([1-9]|10)\.xhtml$/.test(row.file);
  const partial = Atlas.select(books,allowed);
  const visible = row => books.includes(row.book) && allowed(row);
  assert.deepEqual(partial.search(),AtlasData.entries.filter(e=>e.mentions.some(visible)).map(e=>e.name));
  for (const {name,mentions} of AtlasData.entries) {
    const c = partial.card(name);
    for (const row of mentions) assert.equal(partial.resolve(Atlas.key(name,row)),visible(row)?row:null);
    for (const item of [...c.links,...c.facts,...c.routes.flatMap(route=>route.stops)]) {
      assert(item.refs.every(partial.resolve));
    }
  }
  for (const m of partial.graphic('map-earth').markers) {
    assert(!m.note);
    assert(m.places.every(name=>partial.card(name,m.sense).mentions.length));
    for (const zoom of [2,3]) earth({...state,zoom,name:m.places[0],frame:1},partial);
  }
  assert.doesNotMatch(cosmos({...state,deep:true},partial),/Орфей|Суд · Сарпедон/);
}

const delphi = Atlas.select(['m'],row=>row.file==='ch1-10.xhtml');
assert.equal(delphi.card('Дельфы').plan,undefined);
assert.equal(delphi.graphic('local-delphi'),null);
assert.equal(Atlas.select(['h'],row=>row.p!==325).graphic('local-knossos'),null);
assert(Atlas.select(['h'],()=>true).graphic('local-knossos'));
const onlyDelphi = Atlas.select(['m'],row=>row.file==='ch1-10.xhtml' && row.p===51);
const pair = earth({books:['m'],zoom:1,frame:1,earthPreview:'pair'},onlyDelphi);
assert.match(pair,/Дельфы/);
assert.doesNotMatch(pair,/Парнас/);
assert.equal(Atlas.select(['m'],row=>row.p<161).graphic('p19'),null);
assert.equal(Atlas.select(['m'],row=>row.p!==160).graphic('p19'),null);
assert(Atlas.select(['m'],row=>row.p<=161).graphic('p19'));
assert.equal(JSON.stringify(AtlasData),snapshot);
console.log('Atlas scope OK');
