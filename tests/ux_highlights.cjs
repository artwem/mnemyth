'use strict';
const assert=require('node:assert/strict');
const people=new Map(require('../data/people.json').map(p=>[p.id,p]));
global.DATA={sourceLocations:Object.fromEntries(require('../data/locations.json').map(r=>[r.rid,r]))};
global.window=global;
require('../src/highlights.js');

const keys='zeus athena achilles hera heracles odysseus perseus theseus prometheus gaia cronus rhea jason medea atalanta hector paris patroclus agamemnon'.split(' ');
for(const id of keys){
  const all=profileHighlights(id,'',false);
  assert(all.length>=3&&all.length<=4,id);
  assert.equal(new Set(all.map(row=>row.id)).size,all.length);
  for(const row of all){
    assert(row.label&&row.id!==id&&row.refs.length);
    for(const ref of row.refs){
      for(const participant of [id,row.id])
        assert(people.get(participant).refs.some(r=>r.rid.startsWith(ref.b+'-')),participant+' '+ref.rid);
      assert(ref.p>0&&ref.sectionP>0);
    }
  }
  for(const book of ['','k','m','h','t']){
    assert.deepEqual(profileHighlights(id,book,true),[]);
    const expected=all.map(row=>({...row,refs:row.refs.filter(r=>!book||r.b===book)})).filter(row=>row.refs.length);
    assert.deepEqual(profileHighlights(id,book,false),expected);
  }
}
assert.deepEqual(profileHighlights('achilles','h',false).map(row=>row.id),['peleus']);
assert.deepEqual(profileHighlights('zeus','m',false).map(row=>row.refs[0].p),[125,147,40]);
assert.deepEqual(profileHighlights('cronus','m',false).map(row=>row.refs[0].p),[127,3,3]);
assert.deepEqual(profileHighlights('ajax','',false),[]);
console.log('Profile highlights OK',keys.length);
