'use strict';
const assert = require('node:assert/strict');
const episodes = require('../data/episodes.json');

// Executable contract for the first two episodes. No second copy of the bank.
module.exports = function checkEpisodes({facts,questions}, people, availableStory, chapterKey) {
  const ids = new Set();
  const byKey = new Map(facts.map(f => [f.key,f]));
  const tasks = new Map(questions.map(q => [q.key,q]));
  const actors = new Map(people.map(p => [p.id,p]));
  for (const episode of episodes) {
    const sources = new Set();
    for (const record of [episode,...episode.versions]) {
      assert(record.id && !ids.has(record.id));
      ids.add(record.id);
    }
    for (const version of episode.versions) {
      for (const key of version.facts) {
        const fact = byKey.get(key);
        assert(fact && !sources.has(key),key);
        sources.add(key);
        assert.equal(fact.book,version.book);
        for (const id of version.people) assert(actors.has(id) && fact.people.includes(id),id);
        const {b,f,anchor} = fact.ref;
        assert.equal(b,version.book);
        assert.deepEqual([...fact.chapters],[chapterKey(b,f,anchor)]);
      }
    }
    for (const {key,sources:keys} of episode.questions) {
      const q = tasks.get(key);
      assert(q && keys.length && keys.every(k=>sources.has(k)),key);
      const refs = keys.map(k=>byKey.get(k).ref);
      assert.deepEqual([...(q.refs || [q.ref])],refs);
      assert.deepEqual([...q.chapters],[...new Set(keys.flatMap(k=>byKey.get(k).chapters))]);
    }
  }

  function search(episode, {bookScope,learning}, query='') {
    const visible = item => item.chapters?.length &&
      availableStory(item,bookScope,learning.done,learning.safe);
    const rows = [];
    const allowed = new Set();
    for (const version of episode.versions) {
      const items = version.facts.map(key=>byKey.get(key));
      if (!items.every(visible)) continue;
      for (const item of items) {
        allowed.add(item.key);
        rows.push({kind:'fact',key:item.key,version:version.id,text:item.title+' '+item.fact});
      }
    }
    for (const {key,sources} of episode.questions) {
      const q = tasks.get(key);
      if (sources.every(k=>allowed.has(k)) && visible(q))
        rows.push({kind:'question',key,text:q.question});
    }
    const norm = s=>s.toLowerCase().replaceAll('ё','е');
    const hits = rows.filter(r=>norm(query).trim().split(/\s+/).every(w=>norm(r.text).includes(w)));
    return {hits,total:hits.length};
  }

  const armor = episodes.find(e=>e.id==='achilles-armor');
  const [kun] = byKey.get('k110a').chapters;
  const [fry] = byKey.get('old:t:odysseus:armor').chapters;
  const find = (done,bookScope='',safe=true,query='') =>
    search(armor,{bookScope,learning:{done,safe}},query);
  assert.deepEqual(find([]),{hits:[],total:0});
  assert.equal(find([fry],'',true,'жребий').total,0);
  assert.equal(find([kun],'',true,'вердикт').total,0);
  assert.equal(find([kun,fry],'k').total,2);
  assert.equal(find([kun,fry],'t').total,2);
  assert.equal(find([kun,fry]).total,5);
  assert.equal(find([], '',false).total,5);
  for (const done of [[kun],[fry],[kun,fry],[kun]]) {
    assert.equal(find(done).hits.some(r=>r.key==='xZ14'),done.length===2);
  }
  const cave = episodes.find(e=>e.id==='escape-polyphemus');
  const learning = {safe:true,done:byKey.get('o1').chapters};
  assert.deepEqual(search(cave,{bookScope:'k',learning},'барана').hits.map(r=>r.key),['o1']);
};
