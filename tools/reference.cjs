'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const directory = path.join(__dirname,'..','data');
const read = name => JSON.parse(fs.readFileSync(path.join(directory,name+'.json'),'utf8'));

function buildReference() {
  const people = read('people'), groups = read('groups');
  const byId = new Map(people.map(person => [person.id,person]));
  assert.equal(byId.size,people.length,'Повтор идентификатора персонажа');
  const locations = read('locations');
  const sourceLocations = Object.fromEntries(locations.map(({rid,...place}) => [rid,place]));
  assert.equal(Object.keys(sourceLocations).length,locations.length,'Повтор координат rid');
  function expand(ref) {
    assert(Object.hasOwn(sourceLocations,ref.rid),'Нет источника '+ref.rid);
    const location = sourceLocations[ref.rid];
    for (const key of Object.keys(ref)) assert(!Object.hasOwn(location,key),'Дублирование координат '+ref.rid);
    return {...location,...ref};
  }
  for (const person of people) {
    assert(Object.hasOwn(groups,person.group),person.id);
    person.refs = person.refs.map(expand);
    person.fryBooks = [...new Set(person.refs.map(ref=>ref.b))];
    person.kids = [];
    person.altKids = [];
  }
  for (const person of people) {
    for (const id of person.parents) byId.get(id).kids.push(person.id);
    for (const id of new Set(person.alt.flatMap(a=>a.parents))) byId.get(id).altKids.push(person.id);
  }
  const episodes=read('episodes');
  const stories=read('stories');
  for(const cycle of stories.cycles){
    for(const branch of cycle.branches){
      const ids=new Set(),books=new Set();
      branch.forEach((step,i)=>{
        const e=episodes.find(e=>e.versions.some(v=>v.id===step.version));
        assert(e?.cycles.includes(cycle.id)&&!ids.has(e.id)&&step.period,step.version);
        ids.add(e.id);
        books.add(e.versions.find(v=>v.id===step.version).book);
        if(i)assert(['cause','order','influence'].includes(step.kind)&&step.reason,step.version);
      });
      assert.equal(books.size,1,'Смешаны версии '+cycle.id);
    }
  }
  const directoryData=read('directory');
  for(const [id,attributes] of Object.entries(directoryData.attributes)){
    for(const a of attributes){
      assert(a.label.trim()&&a.value.trim()&&byId.has(id)&&sourceLocations[a.rid],id);
      if(a.fact)assert(episodes.some(e=>e.versions.some(v=>v.people.includes(id)&&v.facts.includes(a.fact))),id);
      else assert(byId.get(id).refs.some(r=>r.rid===a.rid),id);
    }
  }
  const facts=new Set(episodes.flatMap(e=>e.versions.flatMap(v=>v.facts)));
  for(const set of stories.sets){
    assert(set.title&&set.keys.length&&new Set(set.keys).size===set.keys.length&&set.keys.every(key=>facts.has(key)),set.title);
  }
  for(const item of [...directoryData.places,...directoryData.objects]){
    assert(item.name&&item.label&&item.value&&item.facts.length&&item.facts.every(k=>facts.has(k)),item.name);
  }
  const tree=read('tree-example');
  for(const v of tree.versions){
    assert(sourceLocations[v.rid]?.b===v.book&&byId.get(tree.child).refs.some(r=>r.rid===v.rid));
    const ids=[tree.child,tree.knownParent,v.answer,...tree.distractors];
    assert(new Set(ids).size===ids.length&&ids.every(id=>byId.get(id)?.fryBooks.includes(v.book)));
  }
  const names = read('names');
  for (const [word,ids] of names) {
    assert(word && ids.length && ids.every(id=>byId.has(id)) && new Set(ids).size===ids.length,word);
  }
  const readerForms = Object.fromEntries(names);
  assert.equal(Object.keys(readerForms).length,names.length,'Повтор формы имени');
  const index = read('index').map(expand);
  for (const entry of index) {
    assert(byId.get(entry.match)?.refs.some(ref=>ref.rid===entry.rid),entry.rid);
  }
  const stats = {
    checked:people.filter(p=>p.fryCheck==='parents').length,
    previous:people.filter(p=>p.fryCheck==='previous').length,
    located:people.filter(p=>p.refs.length).length,
    indexed:new Set(index.map(r=>r.match)).size,
    nameLocated:people.filter(p=>p.nameForms?.length).length,
    nameReviewed:people.filter(p=>p.nameCheck==='reviewed').length,
    index:index.length, matched:index.filter(r=>r.match).length, locations:locations.length
  };
  return {people,groups,index,stats,sourceLocations,readerForms,episodes,stories,tree,directory:directoryData};
}

// A classic script works directly on file:// as well as in the offline PWA.
function generate(check) {
  const data = buildReference();
  const file = path.join(directory,'reference.js');
  const output = 'const DATA = ' + JSON.stringify(data) + ';\n';
  if (check) {
    if (fs.readFileSync(file,'utf8').replaceAll('\r\n','\n') !== output)
      throw Error('Обновите справочник командой node tools/reference.cjs');
  } else fs.writeFileSync(file,output);
  return data;
}

module.exports = () => generate(true);
if (require.main === module) {
  const {people,stats} = generate(process.argv.includes('--check'));
  console.log({people:people.length,refs:people.reduce((n,p)=>n+p.refs.length,0),...stats});
}
