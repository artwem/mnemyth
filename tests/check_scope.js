const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('index.html');
const DATA = JSON.parse(html.match(/<script id="data"[^>]*>(.*?)<\/script>/s)[1]);
const context = vm.createContext({ DATA, B:{ m:'Мифы', h:'Герои', t:'Троя', k:'Кун' } });
vm.runInContext(`
const norm=s=>s.toLowerCase().replace(/ё/g,'е');
const names=ids=>ids.map(id=>D[id].name).join(' и ');
${html.slice(html.indexOf('const namePattern='), html.indexOf('function linkedNote'))}
${read('scope.js')}
${read('quiz-stories.js')}
${read('quiz.js')}
${read('learning.js')}
`, context);
const entries=context.quizEntries();
assert.equal(new Set(entries.map(q=>q.question)).size,entries.length);
assert.equal(entries.length,150);
const original=JSON.stringify(DATA);
for(const book of ['', 'm', 'h', 't', 'k']){
  context.bookScope=book;
  const people=context.L=context.peopleForBook(book);
  const D=context.D=Object.fromEntries(people.map(person=>[person.id,person]));
  for(const person of people){
    if(book){
      assert.ok(person.refs.length>0,person.id);
      for(const row of [...person.refs,...person.nameForms])assert.equal(row.b,book,person.id);
    }
    for(const id of person.parents)assert.ok(D[id].kids.includes(person.id));
    for(const id of person.kids)assert.ok(D[id].parents.includes(person.id));
    for(const id of person.partners)assert.ok(D[id].partners.includes(person.id));
    for(const [id] of person.related)assert.ok(D[id]);
    for(const a of person.alt)for(const id of a.parents)assert.ok(D[id].altKids.includes(person.id));
    for(const id of person.altKids)assert.ok(D[id].alt.some(a=>a.parents.includes(person.id)));
  }
  if(book==='m'){
    assert.ok(!D.hector);
    assert.ok(!D.ajax);
    assert.ok(D.medusa.parents.includes('phorcys'));
    assert.ok(D.hesioneO && !D.hesione);
  }
  if(book==='h'){
    assert.ok(D.ajax.parents.includes('periboeaT'));
    assert.ok(!D.ajax.parents.includes('glauce'));
    assert.ok(D.medusa.parents.includes('poseidon'));
  }
  if(book==='t'){
    assert.ok(D.ajax.parents.includes('glauce'));
    assert.ok(!D.ajax.parents.includes('periboeaT'));
    assert.ok(D.moirai.parents.includes('erebus'));
  }
  if(book==='k'){
    assert.deepEqual(Array.from(D.orpheus.parents),['oeagrus','calliope']);
    assert.ok(D.oeagrus.kids.includes('orpheus')&&!D.apollo.kids.includes('orpheus'));
    assert.ok(D.chaos.kids.includes('eros1'));
    assert.ok(D.celeus.kids.includes('demophonEleusis'));
    assert.ok(D.hecuba.nameForms.some(row=>row.name==='Гекаба'));
    assert.ok(D.atalanta.refs.every(r=>r.anchor==='id47'));
    assert.ok(D.atlas.refs.every(r=>r.anchor==='id30'));
    assert.ok(D.poseidon.kids.includes('polyphemus'));
    assert.ok(D.polyphemus.refs.some(r=>r.anchor==='id122'));
    assert.ok(D.polyphemusLap.refs.every(r=>r.anchor==='id62'));
  }
  const pool=context.quizPool(entries);
  const legacy=context.legacyBank();
  for(const id of ['chaos','uranus','gaia','aphrodite','cronus','rhea','metis','cyclopes','hecatoncheires','hades','poseidon','hera','ares','leto','artemis','apollo','maia','hermes','prometheus','epimetheus','pandora','deucalion','pyrrha','demeter','persephone','psyche','eros2','io','argusPan','phaethon','helios','europa','cadmus','harmonia','semele','zeus','pentheus','actaeon','asclepius','ixion','tantalus','thanatos','sisyphus','niobe','marsyas','arachne','selene','hyacinthus','tiresias','echo','narcissus','pygmalion','leander','hero','midas'])assert.ok(!legacy.some(q=>q.key==='old:m:'+id));
  assert.equal(new Set(legacy.map(q=>q.key)).size,pool.length);
  for(const q of legacy)assert.equal(new Set(q.choices).size,4,q.key);
  for(const item of entries.filter(x=>x.book===book)){
    const group=vm.runInContext('storyPeers',context)[book].split('\n').map(line=>line.split(' ')).find(ids=>ids.includes(item.id));
    assert.ok(group?.filter(id=>D[id]).length>=4,item.id);
  }
  const stories=pool.filter(x=>x.category==='story');
  assert.equal(stories.length,entries.filter(x=>!book||x.book===book).length);
  for(const item of pool){
    assert.ok(D[item.id] && item.answer && item.question && item.fact,item.id);
    if(item.category==='story')assert.ok(D[item.id].fryBooks.includes(item.book),item.id);
    const alternatives=new Set(pool.filter(x=>x.id!==item.id && x.category===item.category &&
      x.book===item.book && x.answer!==item.answer && !item.exclude?.includes(x.answer)).map(x=>x.answer));
    if(item.category==='story'){
      const peers=vm.runInContext('storyPeers',context)[item.book].split('\n').map(line=>line.split(' ')).find(ids=>ids.includes(item.id));
      for(const id of peers)if(D[id]&&D[id].name!==item.answer)alternatives.add(D[id].name);
    }
    assert.ok(alternatives.size>=3,item.question);
  }
  console.log(book||'all',people.length,'records,',stories.length,'stories,',pool.length,'questions');
}
assert.equal(JSON.stringify(DATA),original);
