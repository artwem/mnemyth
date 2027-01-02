const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const DATA = require('../tools/reference.cjs')();
const context = vm.createContext({ DATA, B:{ m:'Мифы', h:'Герои', t:'Троя', k:'Кун' } });
vm.runInContext(`
const norm=s=>s.toLowerCase().replace(/ё/g,'е');
const names=ids=>ids.map(id=>D[id].name).join(' и ');
${read('src/reference.js')}
${read('scope.js')}
${read('src/kinship.js')}
${read('quiz.js')}
${read('learning.js')}
`, context);
vm.runInContext(['pilot','origins','continuation','cycles','data/hints-reference','data/hints-mask','data/hints-m','data/hints-h','data/hints-k','data/hints-t','data/training'].map(f=>read(f+'.js')).join('\n'),context);
const reviewedKeys=new Set(vm.runInContext('catalog.questions.map(q=>q.key)',context));
const names = vm.runInContext('referenceNames',context);
const passage=(book,chapter,p,text)=>[...names.matches(text,undefined,{book,file:'OPS/ch'+chapter+'.xhtml',p})]
  .flatMap(hit=>[...hit.ids]);
assert.deepEqual(passage('m','1-23',11,'Ариадна'),[]);
assert.deepEqual(passage('m','1-23',1,'Идмон'),['idmonDyer']);
assert.deepEqual(passage('h','1-13',210,'Кеик и Алкиона'),['ceyx','alcyoneC']);
assert.deepEqual(passage('h','1-21',157,'Идмон'),['idmon']);
assert.deepEqual(passage('k','1-36',66,'Эвридика'),['eurydiceT']);
assert.deepEqual(passage('k','1-15',72,'Эвридика'),['eurydice']);
assert.deepEqual(passage('k','1-13',41,'Периклимен'),['periclymenus']);
assert.deepEqual(passage('k','1-36',24,'Периклимен'),['periclymenusT']);
assert.deepEqual(passage('t','1-22',71,'Климены'),['clymeneN']);
assert.deepEqual(passage('h','1-13',2,'к западу от Ливии'),[]);
assert.deepEqual(passage('h','1-37',45,'внук Ливии'),['libya']);
assert.deepEqual(passage('t','1-13',169,'Феба'),['apollo']);
assert.deepEqual(passage('t','1-9',33,'Аргос'),['argosDog']);
assert.deepEqual(passage('t','1-3',17,'Аргос'),[]);
assert.deepEqual(passage('t','1-22',57,'Иолай Ификла'),['protesilaus','iphiclusP']);
assert.deepEqual(passage('t','1-22',10,'Ификла'),['iphicles']);
assert.deepEqual(passage('k','1-13',27,'Иолаем'),['iolaus']);
assert.deepEqual(passage('k','1-12',67,'Эола'),['aeolusWind']);
assert.deepEqual(passage('m','1-21',2,'Эол'),['aeolus']);
assert.deepEqual([...names.lookup('Феба')],['phoebe']);
assert.equal(DATA.index.find(x=>x.rid==='t-id79-57').match,'protesilaus');
assert.equal(DATA.index.find(x=>x.rid==='k-id31-67').match,'aeolusWind');
const text = 'Полифем, Немейский лев, зевса, Зевса и Незевса';
const matches = [...names.matches(text)];
assert.deepEqual(matches.map(m=>m.word),['Полифем','Немейский лев','Зевса']);
assert.deepEqual([...matches[0].ids],['polyphemusLap','polyphemus']);
assert.deepEqual([...names.matches(text,id=>id==='zeus')].map(m=>m.index),[text.indexOf('Зевса')]);
const note = names.linkNote({id:'zeus', note:'Зевса и Одиссей'},()=>true,s=>s);
assert.match(note,/data-note-name="Одиссей"/);
assert.doesNotMatch(note,/data-note-name="Зевса"/);
const kinship=vm.runInContext('kinship',context);
context.window=context;
vm.runInContext(read('src/kin-search.js'),context);
const answers=(book,query)=>Array.from(context.kinSearch(query,{book}),r=>r.key);
const myth=kinship.graph('m'),kun=kinship.graph('k'),troy=kinship.graph('t');
for(const [graph,child] of [[myth,'erechtheus'],[kun,'erichthoniusA']]){
  assert.deepEqual([...graph.get(child).parents],['hephaestus','gaia']);
  for(const parent of ['hephaestus','gaia'])assert(graph.get(parent).kids.includes(child));
  assert(graph.get(child).related.some(([id,label])=>id==='athena'&&label==='воспитательница'));
  assert(graph.get('athena').related.some(([id])=>id===child));
}
assert.deepEqual([...kun.get('erechtheus').parents],[]);
assert(!kun.get('athena').related.some(([id])=>id==='erechtheus'));
assert(!kun.get('erechtheus').related.length);
assert.deepEqual(answers('m','родители Эрехтея'),['hephaestus','gaia']);
assert.deepEqual(answers('m','воспитательница Эрехтея'),['athena']);
assert.deepEqual(answers('k','воспитательница Эрехтея'),[]);
assert.deepEqual(answers('k','воспитанник Афины'),['erichthoniusA']);
assert.deepEqual(answers('m','друг Фаетона'),['cycnusP']);
assert.deepEqual(answers('m','друг Кикна'),['phaethon']);
assert.deepEqual(answers('m','любовник Фаэтона'),['cycnusP']);
assert.deepEqual(answers('m','возлюбленный Кикна'),['phaethon']);
assert.deepEqual(answers('t','возлюбленный Кикна'),[]);
assert.deepEqual(answers('m','отец Фаэтона'),['apollo']);
assert(!myth.get('helios').kids.includes('phaethon'));
assert.deepEqual(answers('t','мать Сизифа'),['meropeP']);
assert(troy.get('poseidon').kids.includes('nauplius'));
assert(!kun.get('poseidon').kids.includes('nauplius'));
assert(kun.get('odysseus').related.some(([id])=>id==='mentor'));
assert.deepEqual(answers('t','возлюбленный Кикна друга Фаэтона'),['phaethon']);
assert.deepEqual(answers('m','отец Акида'),['pan']);
assert.deepEqual(answers('m','мать Дафны'),['gaia']);
assert.deepEqual(answers('k','мать Эсака'),['alexiroe']);
assert.deepEqual(answers('t','мать Эсака'),['arisbe']);
assert.deepEqual(answers('m','жена Пенфея'),['agave']);
assert.deepEqual(answers('h','мать Пенфея'),['agave']);
assert.deepEqual(answers('k','жена Пилада'),['electraA']);
assert.deepEqual(passage('t','1-22',57,'Подарка'),['podarcesP']);
assert.deepEqual(passage('k','1-17',54,'Клеопатре'),['cleopatraB']);
assert.deepEqual(passage('k','1-15',65,'Клеопатры'),['cleopatraM']);
for(const [,rid] of read('src/kin-search.js').matchAll(/\b([mhkt]-(?:id\d+|note\d+|ch1-\d+)-\d+)/g))
  assert(DATA.sourceLocations[rid],rid);
const route=(book,a,b)=>kinship.path(kinship.graph(book),a,b);
for(const book of ['t','h','k']){
  const cousins=route(book,'ajax','achilles');
  assert.equal(cousins.up,2);
  assert.equal(cousins.down,2);
  assert.deepEqual([...cousins.ids],['ajax','telamon','aeacus','peleus','achilles']);
}
assert.equal(route('h','ajax','glauce'),null);
assert.equal(route('t','ajax','periboeaT'),null);
assert.equal(route('t','ajax','glauce').up,1);
assert.equal(route('h','periboeaT','ajax').down,1);
const cyclic=new Map([['a',{parents:['b']}],['b',{parents:['a']}],
  ['c',{parents:[]}],['child',{parents:['b','c']}]]);
assert.equal(kinship.path(cyclic,'a','c'),null);
assert.equal(kinship.path(cyclic,'a','b').ids.length,2);
assert.equal(kinship.path(cyclic,'a','a'),null);

const tree=DATA.tree,treeBank=kinship.questions();
assert.equal(treeBank.length,2);
for(const q of treeBank){
  assert.equal(q.hints.length,2);
  assert.ok(q.mask.startsWith(q.choices[0][0]));
}
assert.equal(new Set(treeBank.map(q=>q.key)).size,2);
for(const q of treeBank){
  assert(!reviewedKeys.has(q.key));
  assert.equal(new Set(q.choices).size,4);
  assert(!context.availableStory(q,q.book,[],true));
  assert(context.availableStory(q,q.book,q.chapters,true));
  assert(!context.availableStory(q,'k',q.chapters,false));
}
assert.deepEqual(Array.from(kinship.generations([{id:'a',parents:['b']},{id:'b',parents:['a']}])),[]);
const dynasty=kinship.generations(DATA.people.filter(p=>p.group==='aeacus'));
const level=id=>dynasty.findIndex(row=>row.some(o=>o.id===id));
assert(level('aeacus')>=0&&level('aeacus')<level('telamon')&&level('telamon')<level('ajax'));
function missingParent(book,done,safe){
  const version=tree.versions.find(x=>x.book===book);
  if(!version)return null;
  const r=DATA.sourceLocations[version.rid];
  assert.equal(r.b,book);
  if(safe&&!done.includes(context.chapterKey(r.b,r.f,r.anchor)))return null;
  const people=context.peopleForBook(book);
  const child=people.find(p=>p.id===tree.child);
  assert(child.refs.some(x=>x.rid===version.rid));
  assert(child.parents.includes(tree.knownParent));
  const missing=child.parents.filter(id=>id!==tree.knownParent);
  assert.equal(missing.length,1);
  assert.equal(missing[0],version.answer);
  assert(people.find(p=>p.id===version.answer).kids.includes(tree.child));
  return missing[0];
}
assert.equal(missingParent('',[],false),null);
assert.equal(missingParent('h',[],true),null);
assert.equal(missingParent('t',[],true),null);
for(const v of tree.versions){
  const r=DATA.sourceLocations[v.rid];
  const key=context.chapterKey(r.b,r.f,r.anchor);
  const answer=missingParent(v.book,[key],true);
  assert.equal(answer,v.answer);
  const q=treeBank.find(q=>q.book===v.book);
  assert.equal(q.chapters[0],key);
  assert(!context.availableStory(q,v.book,[],true));
  assert(context.availableStory(q,v.book,[key],true));
  assert.equal(new Set(q.choices).size,4);
  assert(!q.choices.includes(v.book==='h'?'Главка':'Перибея'));
  assert.equal(q.choices[0],kinship.graph(v.book).get(answer).name.split(' (')[0]);
}
assert.notEqual(missingParent('h',[],false),missingParent('t',[],false));
assert.deepEqual(passage('m','1-18',16,'ЯСОНА'),['iasion']);
assert.deepEqual(passage('m','1-20',12,'Ясона'),['jason']);
assert.deepEqual(passage('k','1-11',3,'Сила и Власть'),['kratos','bia']);
assert.deepEqual(passage('k','1-5',14,'Сила и Власть'),[]);
assert.deepEqual(passage('k','1-19',45,'дочь свою'),['batea']);
assert.deepEqual(passage('k','1-19',44,'дочь свою'),[]);
assert.deepEqual([...kun.get('batea').parents],['teucerK']);
assert(kun.get('dardanus').partners.includes('batea'));
assert.deepEqual([...kun.get('calypso').parents],[]);
assert.deepEqual([...kun.get('belus').parents],['epaphus']);
assert(!kun.has('heliades'));
assert.deepEqual([...kinship.graph('m').get('iasion').parents],['zeus','electraP']);
assert.deepEqual([...kinship.graph('m').get('calypso').parents],['oceanus','tethys']);
assert(!kinship.graph('h').get('erechtheus').parents.length);
const original=JSON.stringify(DATA);
for(const book of ['', 'm', 'h', 't', 'k']){
  context.bookScope=book;
  const people=context.L=context.peopleForBook(book);
  const D=context.D=Object.fromEntries(people.map(person=>[person.id,person]));
  const visited=new Set(), active=new Set();
  function checkAncestors(id){
    if(visited.has(id))return;
    assert(!active.has(id),book+' ancestry cycle at '+id);
    active.add(id);
    D[id].parents.forEach(checkAncestors);
    active.delete(id);
    visited.add(id);
  }
  for(const person of people){
    checkAncestors(person.id);
    if(!book){
      for(const field of ['parents','partners']){
        for(const id of person[field]){
          const linked=['m','h','t','k'].some(b=>kinship.graph(b).get(person.id)?.[field].includes(id));
          if(!linked){
            assert.deepEqual([person.id,field,id],['heliades','parents','clymene']);
            assert(person.otherEdition&&D[id].otherEdition);
          }
        }
      }
      if(!person.refs.length&&!person.otherEdition){
        for(const key of ['parents','kids','alt','altKids','partners','related'])assert.equal(person[key].length,0,person.id);
      }
    }
    for(const key of ['parents','kids','partners','altKids']){
      assert.equal(new Set(person[key]).size,person[key].length,person.id+' '+key);
      assert(!person[key].includes(person.id),person.id+' '+key);
    }
  }
  assert.equal(!!D.eos?.partners.includes('ares'),!book||book==='m');
  if(book==='m'){
    assert(D.midas.parents.includes('gordias'));
    assert(D.memphis.parents.includes('nilus'));
    assert(D.adonis.parents.includes('theias'));
  }
  if(book==='h')assert(D.meropeP.partners.includes('sisyphus'));
  if(book==='t'){
    assert(D.sisyphus.parents.includes('meropeP'));
    assert(D.adonis.parents.includes('cinyras'));
    assert(D.diomedes.parents.includes('deipyle'));
  }
  if(book==='k'){
    assert(D.polynices.partners.includes('deipyle'));
    assert(D.tydeus.partners.includes('argia'));
    assert(!D.diomedes.parents.includes('deipyle'));
  }
  if(!book){
    assert(!D.protesilaus.parents.includes('iphiclusP'));
    assert(D.protesilaus.related.some(([id,label])=>id==='iphiclusP'&&label==='брат'));
    for(const o of people){
      for(const field of ['partnerBooks','relatedBooks']){
        for(const [id,editions] of Object.entries(o[field]||{})){
          assert(o.id<id&&D[id]&&/^[mhtk]*$/.test(editions),o.id+' '+id);
          const ends=field==='partnerBooks'?o.partners:o.related.map(row=>row[0]);
          assert(ends.includes(id),o.id+' '+id);
        }
      }
      for(const [b,parents] of Object.entries(o.parentsByBook||{})){
        assert(o.refs.some(r=>r.b===b)&&parents.every(id=>D[id].refs.some(r=>r.b===b)),o.id);
      }
    }
  }
  if(book==='k'){
    for(const child of ['orthrus','cerberus','hydra','chimera','nemean','crommyonian','sphinx'])
      assert.deepEqual(new Set(D[child].parents),new Set(['typhon','echidna']));
    assert.deepEqual([...D.busiris.parents],['poseidon','lysianassa']);
    assert(!D.theseus.parents.includes('aegeus'));
    assert(D.aegeus.partners.includes('aethra'));
    assert(!D.cassandra.parents.includes('hecuba'));
    assert.deepEqual([...D.creusaA.parents],['erechtheus']);
  }
  if(book==='m'){
    assert(!D.pentheus.parents.includes('agave')&&D.pentheus.partners.includes('agave'));
    assert.deepEqual(new Set(D.hydra.parents),new Set(['tartarus','gaia']));
    assert(D.phaethon.alt.some(a=>a.parents.includes('helios')));
  }
  if(book==='h'){
    assert(D.pentheus.parents.includes('agave')&&!D.pentheus.partners.includes('agave'));
    for(const child of ['antigone','ismene','eteocles','polynices'])assert(D.eurygeneia.altKids.includes(child));
    assert(D.sphinx.alt.some(a=>a.parents.includes('chimera')));
  }
  if(book==='t'){
    assert(D.helen.alt.some(a=>a.parents.includes('nemesis')));
    assert(D.corythus.alt.some(a=>a.parents.includes('helen')));
    assert(D.minotaur.parents.includes('cretanBull'));
  }
  const misplaced={
    m:['ariadne','oenone','idmon','clite','omphale'],
    h:['hypermnestra','peneus','pelopia','eurypylus','alcyone'],
    t:['phoebe','iolaus','argosShip'],k:['aeolus']
  };
  for(const id of misplaced[book]||[])assert(!D[id],book+' '+id);
  assert.match(D.cerberus.note,({m:/Цербер/,h:/шарф/,t:/на плече/,k:/без оружия/})[book]||/шарф/);
  if(!book||book==='h'){
    for(const [id,detail] of Object.entries({orthrus:/оглянуться/,hydra:/Иолай/,chimera:/свинец/,
      sphinx:/Люди добрые/,nemean:/когтями/,ladon:/исчезли/}))assert.match(D[id].note,detail);
  }
  if(book==='m')assert.match(D.hydra.note,/десять/);
  if(book==='k')assert.match(D.chimera.note,/стрелами/);
  if(book==='t'){
    assert.match(D.hydra.note,/Парис/);
    assert.match(D.argosDog.note,/завыл/);
    assert(!D.iphiclusP.kids.includes('protesilaus'));
    assert(D.protesilaus.related.some(([id,label])=>id==='iphiclusP'&&label==='брат'));
    assert.match(D.protesilaus.note,/Иолаем/);
  }
  for(const person of people){
    if(book){
      assert(person.note.trim(),book+' '+person.id);
      assert(!('bookNotes' in person||'noteRef' in person));
      for(const match of names.matches(person.note)){
        assert(names.lookup(match.word,book).some(id=>D[id]),book+' '+person.id+' '+match.word);
      }
      assert.ok(person.refs.length>0,person.id);
      for(const row of [...person.refs,...person.nameForms])assert.equal(row.b,book,person.id);
    }
    for(const id of person.parents)assert.ok(D[id].kids.includes(person.id));
    for(const id of person.kids)assert.ok(D[id].parents.includes(person.id));
    for(const id of person.partners)assert.ok(D[id].partners.includes(person.id));
    const related=person.related.map(([id])=>id);
    assert.equal(new Set(related).size,related.length,person.id+' related');
    for(const id of related)assert(id!==person.id&&D[id].related.some(([target])=>target===person.id),person.id+' '+id);
    for(const a of person.alt)for(const id of a.parents)assert.ok(D[id].altKids.includes(person.id));
    for(const id of person.altKids)assert.ok(D[id].alt.some(a=>a.parents.includes(person.id)));
  }
  assert(D.rhea.partners.includes('cronus')&&D.cronus.partners.includes('rhea'));
  assert(!D.ceyx?.partners.includes('alcyone'));
  if(book==='t'){
    assert(!D.meropeP.partners.includes('sisyphus'));
    assert(D.achilles.partners.includes('patroclus'));
  }
  if(book==='m'){
    assert(!D.agave.partners.includes('echion'));
    assert.ok(!D.hector);
    assert.ok(!D.ajax);
    assert.ok(D.medusa.parents.includes('phorcys'));
    assert.ok(D.hesioneO && !D.hesione);
  }
  if(book==='h'){
    assert.match(D.libya.note,/Кадм/);
    assert.match(D.hero.note,/Леандра/);
    assert(D.leander.partners.includes('hero'));
    assert(D.agave.partners.includes('echion'));
    assert(D.laonome.partners.includes('polyphemusLap'));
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
    for(const id of ['sisyphus','athamas'])assert(D.aeolusWind.kids.includes(id));
    assert.deepEqual([...D.harmonia.parents],['ares','aphrodite']);
    assert.deepEqual([...D.prometheus.parents],['iapetus','themis']);
    assert.deepEqual([...D.hesperides.parents],['atlas']);
    assert.deepEqual([...D.bellerophon.parents],['glaucusS']);
    assert.deepEqual([...D.periphetes.parents],['hephaestus']);
    assert.deepEqual([...D.antiopeT.parents],['asopus']);
    assert.equal(D.charon.parents.length,0);
    assert.match(D.atropos.role,/свиток/);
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
  if(!book){
    const empty={byId:new Map()};
    for(const [a,b] of [['aglaia','zeus'],['zeus','aglaia']]){
      const {blood}=kinship.connections(a,b,empty);
      assert.equal(kinship.explain(blood[0]),'Зевс — отец, Аглая — дочь.');
      assert.deepEqual([...blood[0].context],['eurynome']);
      assert.deepEqual([...blood[0].books],['m']);
    }
    const episode={versions:[{book:'m',people:['zeus','aglaia'],relations:[]}]};
    const pair=kinship.connections('zeus','aglaia',{byId:new Map([['example',episode]])});
    assert.equal(pair.shared.length,1);
    assert(!pair.other.some(path=>path.steps.some(edge=>edge.kind==='event')));
    assert(pair.other.some(path=>path.ids.join('/')==='zeus/hephaestus/aglaia'));
    assert.equal(kinship.connections('glauce','periboeaT',empty).blood.length,0);
    const cousins=kinship.connections('achilles','ajax',empty).blood;
    assert.deepEqual([...cousins].map(row=>row.ids[row.up]),['aeacus','endeis']);
  }
  const pool=context.quizPool();
  const legacy=context.legacyBank();
  assert.deepEqual(new Set(legacy.map(q=>q.level)),new Set([1,2,3]));
  if(!book){
    assert.equal(pool.length,257);
    assert(!pool.some(q=>q.category==='family'&&q.id==='callirhoeT'));
  }
  const counts={'':[202,55],m:[31,45],h:[134,38],t:[95,41],k:[13,50]};
  assert.deepEqual(['family','roman'].map(c=>legacy.filter(q=>q.category===c).length),counts[book]);
  assert.equal(new Set(legacy.map(q=>q.question)).size,legacy.length);
  const family=id=>legacy.find(q=>q.id===id&&q.category==='family');
  assert(!family('ajax'));
  if(book==='m'){
    assert.equal(family('sirens').answer,'Мельпомена и Терпсихора');
    assert.equal(family('hydra').answer,'Тартар и Гея');
    assert.equal(family('cerberus').answer,'Тифон и Ехидна');
  }
  if(!book||book==='h'){
    assert.equal(family('sirens').answer,'Ахелой и Мельпомена');
    assert.equal(family('hydra').answer,'Тифон и Ехидна');
    assert(!context.referenceCandidates(family('hydra'),pool,DATA.people.find(o=>o.id==='hydra')).has('Гея и Тартар'));
  }
  if(!book||book==='t'){
    assert.equal(family('patroclus').answer,'Менетий и Полимела');
    assert.equal(family('patroclus').key,'family:patroclus:Менетий (отец Патрокла) и Полимела (мать Патрокла)');
  }
  const bank=new Map(legacy.map(q=>[q.key,q]));
  const labels=new Map(pool.filter(q=>q.category==='family').map(q=>[q.answer,D[q.id].parents]));
  const allDone=DATA.people.flatMap(o=>o.refs.map(r=>context.chapterKey(r.b,r.f,r.anchor)));
  for(const q of legacy){
    assert(!context.availableStory(q,book,allDone,true));
    assert(!/undefined/.test(q.question+q.why),q.key);
    if(q.category==='family'){
      const card=DATA.people.find(o=>o.id===q.id);
      const versions=[card.parents,...card.alt.map(a=>a.parents),...Object.values(card.parentsByBook||{})];
      const choices=q.choices.map(value=>value.split(' и ').sort().join('|'));
      assert.equal(new Set(choices).size,4,q.key);
      const raw=D[q.id].parents.map(id=>D[id].name).join(' и ');
      const saved={key:q.key,order:[raw],picked:[raw]};
      const restored=context.familyRoundLabels(saved,bank);
      assert.equal(restored.order[0],q.answer);
      assert.equal(restored.picked[0],q.answer);
      assert.equal(saved.order[0],raw);
      const candidates=context.referenceCandidates(q,pool,card);
      assert(q.choices.slice(1).every(v=>candidates.has(v)));
      for(const value of candidates.keys()){
        const pair=labels.get(value);
        assert(!pair.includes(q.id));
        assert(!versions.some(ids=>ids.length===2&&ids.every(id=>pair.includes(id))),q.key);
      }
      assert(!q.choices.some(v=>/\((мать|отец|жена) /.test(v)),q.key);
    }
    assert.equal(q.hints?.length,2,q.key);
    assert.ok(q.hints.every(h=>h.trim()&&!h.includes('undefined')),q.key);
    assert.equal(Boolean(q.mask),q.category==='roman',q.key);
    if(q.category==='roman'&&book==='k'){
      if(q.id==='atropos')assert.match(q.hints[1],/свитке/);
      if(q.id==='lachesis')assert.match(q.hints[1],/жребий/);
    }
    assert.ok(!reviewedKeys.has(q.key),q.key);
    assert.ok(['family','roman'].includes(q.category));
    assert.equal(new Set(q.choices).size,4,q.key);
    assert.ok(q.choices.includes(q.answer));
    for(const choice of q.choices.slice(1)){
      assert.ok(!q.exclude?.includes(choice),q.key);
      if(q.category==='family')assert.ok(!choice.split(' и ').includes(D[q.id].name),q.key);
    }
  }
  assert.equal(new Set(legacy.map(q=>q.key)).size,pool.length);
  for(const item of pool){
    assert.ok(D[item.id] && item.answer && item.question && item.fact,item.id);
    const alternatives=new Set(pool.filter(x=>x.id!==item.id && x.category===item.category &&
      x.book===item.book && x.answer!==item.answer && !item.exclude?.includes(x.answer)).map(x=>x.answer));
    assert.ok(alternatives.size>=3,item.question);
  }
  console.log(book||'all',people.length,'records,',pool.length,'questions');
}
assert.equal(JSON.stringify(DATA),original);
