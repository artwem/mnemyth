'use strict';
const assert = require('node:assert/strict');
const episodes = require('../data/episodes.json');

// Executable contract for the episode bank. No second copy of the bank.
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
      for(const link of version.links||[]){
        assert(['cause','order','influence'].includes(link.kind));
        assert(['direct','inference','alternative','tradition'].includes(link.basis));
      }
      for(const r of version.relations||[]){
        assert(actors.has(r.subject)&&actors.has(r.object));
        assert(version.facts.includes(r.source)&&Number.isInteger(r.p)&&r.p>0);
      }
      // Участники разных сцен могут подтверждаться разными деталями одной версии.
      assert.equal(new Set(version.people).size,version.people.length);
      for(const id of version.people){
        assert(actors.has(id)&&version.facts.some(k=>byKey.get(k)?.people.includes(id)),version.id+' '+id);
      }
      for (const key of version.facts) {
        const fact = byKey.get(key);
        assert(fact && !sources.has(key),key);
        sources.add(key);
        assert.equal(fact.book,version.book);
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

  const createEpisodes=require('../src/episodes.js');
  const stories=require('../data/stories.json');
  const model=createEpisodes(episodes,{facts,questions},stories);
  const all=model.select('',[],false);
  assert.equal(all.byId.size,episodes.length);
  for(const episode of all.byId.values()){
    for(const v of episode.versions){
      for(const f of v.items)assert.deepEqual(all.fact.get(f.key),[episode],f.key);
      for(const id of v.people)assert(all.person.get(id).includes(episode),id);
    }
    for(const q of episode.tasks)assert.deepEqual(all.question.get(q.key),[episode],q.key);
    if(!episode.difference)continue;
    for(const v of episode.versions){
      const read=v.items.flatMap(f=>f.chapters);
      const only=model.select('',read,true).byId.get(episode.id);
      assert.deepEqual(only.versions.map(a=>a.id),[v.id]);
      assert(!only.difference);
      assert(only.tasks.every(q=>q.chapters.every(c=>read.includes(c))));
    }
  }
  const [intro]=byKey.get('h2d').chapters;
  const [dream]=byKey.get('h3a').chapters;
  const [blood]=byKey.get('m10a').chapters;
  const opening=model.select('h',[intro],true);
  assert(!opening.transitions.has('uranus-blood-h'));
  assert(!opening.fact.has('h3a'));
  const breakfast=model.select('h',[intro,dream],true);
  assert.deepEqual(breakfast.transitions.get('uranus-blood-h').map(t=>t.to.version.id),['hera-siege-h']);
  assert.deepEqual(breakfast.transitions.get('hera-siege-h').filter(t=>t.from.version.id==='hera-siege-h').map(t=>t.to.version.id),['hera-rescuer-h']);
  assert(!breakfast.fact.has('h31c'));
  assert(!model.select('h',[intro,blood],true).byId.get('uranus-blood').difference);
  assert(model.select('',[intro,blood],true).byId.get('uranus-blood').difference);
  const [rain]=byKey.get('h5a').chapters;
  const [argos]=byKey.get('k30a').chapters;
  const danae=model.select('h',[rain],true);
  assert.deepEqual(danae.transitions.get('danae-rain-h').map(t=>t.to.version.id),['danae-box-h']);
  assert(!danae.fact.has('old:h:dictys'));
  assert(!danae.byId.get('danae-box').difference);
  const bothBoxes=model.select('',[rain,argos],true);
  assert.match(bothBoxes.byId.get('danae-box').difference,/смех.*плач/);
  assert.deepEqual(bothBoxes.transitions.get('danae-box-k').map(t=>t.to.version.id),['polydectes-demand-k']);
  const [chest]=byKey.get('old:h:dictys').chapters;
  const island=model.select('h',[chest],true);
  assert(!island.transitions.has('danae-box-h'));
  assert(!island.byId.get('polydectes-demand').difference);
  assert(!island.fact.has('h7a'));
  assert.equal(island.fact.get('h6h')[0].versions[0].items.find(f=>f.key==='h6h').ref.p,66);
  const journey=model.select('',[rain,chest,argos],true);
  assert(journey.byId.get('polydectes-demand').difference);
  const perseus=journey.timelines.find(t=>t.title==='Персей');
  assert.deepEqual(perseus.branches.find(b=>b[0].version.book==='h').map(n=>n.version.id),[
    'danae-rain-h','danae-box-h','dictys-catch-h','polydectes-visits-h',
    'polydectes-demand-h','danae-gorgons-h','dictys-decision-h','dictys-farewell-h'
  ]);
  const [grove]=byKey.get('h7a').chapters;
  const dodona=model.select('h',[chest,grove],true);
  assert.deepEqual(dodona.transitions.get('dictys-farewell-h').map(t=>t.to.version.id),[
    'dictys-farewell-h','dodona-siblings-h'
  ]);
  assert(!dodona.fact.has('old:h:graeae'));
  assert(!dodona.byId.get('graeae-eye').difference);
  assert.match(model.select('',[argos,grove],true).byId.get('graeae-eye').difference,/нимф.*Додоне/);
  const [graeaeChapter]=byKey.get('old:h:graeae').chapters;
  const caveVisit=model.select('h',[grove,graeaeChapter],true);
  assert.deepEqual(caveVisit.transitions.get('graeae-scent-h').map(t=>[t.from.version.id,t.to.version.id]),[
    ['dodona-oaks-h','graeae-scent-h'],['graeae-scent-h','graeae-bargain-h']
  ]);
  assert(!caveVisit.fact.has('h9a'));
  assert(!model.select('h',[graeaeChapter],true).transitions.has('dodona-oaks-h'));
  assert(!model.select('k',[argos,graeaeChapter],true).fact.has('h8c'));
  const skippedIsland=model.select('h',[rain,grove],true);
  assert(!skippedIsland.transitions.get('danae-box-h').some(t=>t.to.version.id==='dodona-siblings-h'));
  for(const [key,required] of Object.entries({hx1:grove,hx7:rain,'hx4-v2':chest,hx2:grove,'hx3-v2':grove,hx8:grove,hx6:graeaeChapter})){
    const task=tasks.get(key);
    assert(task.chapters.includes(required));
    assert(availableStory(task,'h',task.chapters,true),key);
    for(const skipped of task.chapters)
      assert(!availableStory(task,'h',task.chapters.filter(c=>c!==skipped),true),key);
  }
  const chapter=byKey.get('o1').chapters[0];
  const [firstPart]=byKey.get('k39t').chapters;
  const [continuation]=byKey.get('k39za').chapters;
  assert.equal(continuation,'k:ch1-14.xhtml:');
  const firstOnly=model.select('k',[firstPart],true);
  assert(firstOnly.fact.has('k39t')&&!firstOnly.fact.has('k39za'));
  assert(!firstOnly.transitions.get('cerberus-terms-k').some(e=>e.to.version.id==='antaeus-earth-k'));
  const continued=model.select('k',[firstPart,continuation],true);
  assert(continued.transitions.get('cerberus-terms-k').some(e=>e.to.version.id==='antaeus-earth-k'));
  assert.equal(continued.byId.get('atlas-burden').versions[0].relations[0].ref.p,19);
  assert.equal(continued.byId.get('atlas-burden').versions[0].items[0].ref.p,17);
  for(const key of ['xZ01','xZ02','xZ03','xZ04','xZ05','xZ06','xZ07-v2','xZ15']){
    const {chapters}=tasks.get(key);
    assert.equal(chapters.length,2,key);
    assert.equal(model.select('',chapters,true).question.get(key).length,1,key);
    for(const c of chapters)assert(!model.select('',[c],true).question.has(key),key);
    assert(!model.select('k',chapters,true).question.has(key),key);
  }
  const view=model.select('k',[chapter],true);
  const [stone]=byKey.get('old:m:rhea').chapters;
  const [crete]=byKey.get('m15a').chapters;
  const [decree]=byKey.get('m16a').chapters;
  const beforeCrete=model.select('',[stone,decree,...byKey.get('k6a').chapters],true);
  assert(!beforeCrete.transitions.has('rhea-stone-m'));
  assert(!beforeCrete.byId.get('zeus-cave').difference);
  const afterCrete=model.select('',[stone,crete,decree],true);
  assert.deepEqual(afterCrete.transitions.get('zeus-cave-m').map(t=>[t.from.version.id,t.to.version.id]),[
    ['rhea-stone-m','zeus-cave-m'],['zeus-cave-m','cronus-decree-m']
  ]);
  assert.equal(all.fact.get('k106b')[0].versions[0].items[0].ref.p,77);
  assert.equal(all.fact.get('m10b')[0].versions[0].items[0].ref.p,109);
  const [leto]=byKey.get('old:m:leto').chapters;
  const [twins]=byKey.get('old:m:artemis').chapters;
  const [python]=byKey.get('m50g').chapters;
  const [latona]=byKey.get('k11c').chapters;
  const floating=model.select('',[leto,twins,latona],true);
  assert(!floating.byId.get('delos-pillars').difference);
  assert(!floating.fact.has('m50g'));
  const anchored=model.select('',[leto,python,latona],true);
  assert(anchored.byId.get('delos-pillars').difference);
  assert(!anchored.transitions.has('leto-wave-m'));
  const delos=model.select('m',[leto,twins,python],true);
  assert.deepEqual(delos.transitions.get('delos-birth-m').map(t=>t.to.version.id),
    ['delos-birth-m','python-hunt-m']);
  assert(!delos.byId.get('delos-pillars').difference);
  assert.deepEqual(all.question.get('mx58').map(e=>e.id),['sea-smith']);
  assert.deepEqual(all.fact.get('old:m:prometheus').map(e=>e.id),['stolen-fire']);
  for(const key of ['mx157','mx166','mx172','mx200','mx217','mx231','mx243','mx253','mx262','mx271','mx285']){
    const task=tasks.get(key);
    assert(availableStory(task,'m',task.chapters,true),key);
    for(const skipped of task.chapters){
      assert(!availableStory(task,'m',task.chapters.filter(c=>c!==skipped),true),key);
    }
  }
  const [meadow]=byKey.get('m72b').chapters;
  const [seeds]=byKey.get('old:m:persephone').chapters;
  const [kunYear]=byKey.get('k17e').chapters;
  const missingKore=model.select('',[meadow,kunYear],true);
  assert(!missingKore.byId.get('persephone-year').difference);
  assert(!missingKore.fact.has('old:m:persephone'));
  const reunion=model.select('',[meadow,seeds,kunYear],true);
  assert.deepEqual(reunion.byId.get('persephone-year').versions.map(v=>v.book),['k','m']);
  assert(!reunion.byId.get('persephone-year').difference);
  const [orpheus]=byKey.get('h43f').chapters;
  assert(model.select('',[kunYear,seeds,orpheus],true).byId.get('persephone-year').difference);
  assert.deepEqual(reunion.transitions.get('pomegranate-m').map(t=>t.to.version.id),
    ['pomegranate-m','persephone-year-m']);
  const [boast]=byKey.get('m92d').chapters;
  const [dawn]=byKey.get('m94a').chapters;
  const withoutPalace=model.select('m',[boast,dawn],true);
  assert(!withoutPalace.transitions.has('sun-gates-m'));
  assert.deepEqual(withoutPalace.transitions.get('phaethon-boast-m').map(t=>t.from.version.id),
    ['phaethon-envy-m']);
  const [sisters]=byKey.get('m141e').chapters;
  const birds=model.select('m',[sisters],true).byId.get('sisters-birds');
  assert(!birds.difference);
  assert.deepEqual(birds.versions[0].people,['procne','philomela','tereus']);
  const [kunBirds]=byKey.get('k43c').chapters;
  assert(model.select('',[kunBirds,sisters],true).byId.get('sisters-birds').difference);
  const [visit]=byKey.get('m147a').chapters;
  const [grey]=byKey.get('m149a').chapters;
  const withoutRequest=model.select('m',[visit,grey],true);
  assert(!withoutRequest.transitions.has('dawn-request-m'));
  assert(!withoutRequest.transitions.has('dawn-gates-m'));
  const chapterOf=key=>byKey.get(key).chapters[0];
  const islandFight=model.select('h',[graeaeChapter,chapterOf('h9a')],true);
  assert(islandFight.transitions.get('graeae-bargain-h').some(t=>t.to.version.id==='misia-delay-h'));
  assert(!islandFight.fact.has('old:h:andromeda'));
  const apples=chapterOf('h28g'), dog=chapterOf('h29g');
  const labours=model.select('h',[apples,dog],true);
  assert.deepEqual(labours.transitions.get('atlas-burden-h').map(t=>t.to.version.id),
    ['atlas-burden-h','taenarum-descent-h']);
  assert(!labours.byId.get('last-labour').difference);
  const release=labours.byId.get('cerberus-release').versions[0];
  assert.equal(release.items.find(f=>f.key==='h29g').ref.p,152);
  assert.equal(release.relations[0].ref.p,159);
  assert.equal(labours.byId.get('taenarum-descent').versions[0].relations[0].ref.p,124);
  assert.equal(labours.question.get('hx39h')[0].id,'atlas-burden');
  const noApples=model.select('h',[chapterOf('h27h'),dog],true);
  assert(!noApples.transitions.get('extra-labours-h').some(t=>t.to.version.id==='taenarum-descent-h'));
  assert.deepEqual(all.question.get('hx41d').map(e=>e.id),['chimera-flight']);
  const singer=model.select('h',[orpheus],true);
  assert(!singer.fact.has('h44e'));
  assert(!singer.byId.get('persephone-year').difference);
  const mysia=model.select('h',[chapterOf('h51c'),chapterOf('h52b')],true);
  assert(mysia.person.get('polyphemusLap').includes(mysia.byId.get('mysia-oar')));
  assert(!mysia.person.has('polyphemus'));
  assert.deepEqual(mysia.byId.get('mysia-oar').versions[0].facts,['h52a','h52b']);
  assert.deepEqual(mysia.byId.get('hylas-search').versions[0].facts,['h52c','old:h:hylas']);
  assert(mysia.transitions.get('mysia-oar-h').some(t=>t.to.version.id==='hylas-search-h'));
  const heroes=[...facts].filter(f=>f.book==='h');
  assert.equal(heroes.length,436);
  // В предисловии Фрай поясняет выбор имён вне сюжета.
  assert.deepEqual(heroes.filter(f=>!all.fact.has(f.key)).map(f=>f.key),['h1a']);
  const arrow=model.select('h',[chapterOf('h58a')],true).byId.get('medea-ointment').versions[0];
  assert.equal(arrow.items[0].ref.p,72);
  assert.equal(arrow.relations[0].ref.p,74);
  const missingHunt=model.select('h',[chapterOf('h67c'),chapterOf('h69a')],true);
  assert(!missingHunt.byId.has('meleager-end'));
  assert(!missingHunt.transitions.get('aspens-h')?.some(t=>t.to.version.id==='atalanta-terms-h'));
  const road=[chapterOf('h71g'),chapterOf('h72a')];
  assert(!model.select('h',road.slice(0,1),true).byId.has('delphi-road'));
  assert(model.select('h',road,true).byId.has('delphi-road'));
  const thread=chapterOf('d6');
  const knossos=model.select('h',[thread],true);
  assert(!knossos.byId.get('labyrinth-thread').difference);
  assert(!knossos.fact.has('b7'));
  assert(knossos.question.has('x26'));
  assert(!knossos.question.has('x27'));
  assert(model.select('',[thread,chapterOf('k46i')],true).byId.get('labyrinth-thread').difference);
  for(const key of ['hx39k','hx40d','hx41f','hx42a','xH1d','xH1e-v2','xH1q','xH2g','xH5g','xH5h']){
    const task=tasks.get(key);
    assert(availableStory(task,'h',task.chapters,true),key);
    for(const skipped of task.chapters)
      assert(!availableStory(task,'h',task.chapters.filter(c=>c!==skipped),true),key);
  }
  const troy=[...facts].filter(f=>f.book==='t');
  assert.equal(troy.length,324);
  // Введение объясняет, как читать трилогию, и остаётся вне сюжетов.
  assert.deepEqual(troy.filter(f=>!all.fact.has(f.key)).map(f=>f.key),['t1a']);
  const games=chapterOf('t25g');
  const recognition=model.select('t',[games],true).byId.get('paris-altar');
  assert(!recognition.difference);
  assert.equal(recognition.versions[0].items.at(-1).ref.p,71);
  assert.equal(recognition.versions[0].relations[0].ref.p,72);
  const bothGames=model.select('',[chapterOf('k79a'),games],true);
  assert.match(bothGames.byId.get('paris-altar').difference,/Кассандра.*Агелай/);
  const appeal=[chapterOf('t46d'),chapterOf('t47a')];
  for(const part of appeal)
    assert(!model.select('t',[part],true).byId.has('thetis-appeal'));
  const promise=model.select('t',appeal,true);
  assert(promise.transitions.get('thetis-appeal-t').some(t=>t.to.version.id==='nestor-dream-t'));
  assert(!promise.byId.has('paris-lot'));
  const noVoices=model.select('t',[chapterOf('t71a'),chapterOf('t73a')],true);
  assert(!noVoices.transitions.get('inside-horse-t')?.some(t=>t.to.version.id==='sinon-fire-t'));
  assert(!noVoices.question.has('xT2n'));
  const voices=model.select('t',[chapterOf('t72a')],true);
  assert.equal(voices.question.get('xT2n')[0].id,'helen-voices');
  for(const key of ['tx3','tx41a','xT2j','xT2k']){
    const task=tasks.get(key);
    assert(availableStory(task,'t',task.chapters,true),key);
    for(const skipped of task.chapters)
      assert(!availableStory(task,'t',task.chapters.filter(c=>c!==skipped),true),key);
  }
  const verdict=model.select('m',[chapterOf('m156e')],true).byId.get('tiresias-verdict');
  assert.deepEqual(verdict.versions[0].items.map(f=>f.key),['old:m:tiresias','m156d','m156e']);
  assert(verdict.tasks.some(q=>q.key==='q-m156e'));
  const acisChapter=chapterOf('m166b');
  const acis=model.select('m',[acisChapter],true);
  assert(acis.person.get('polyphemus').includes(acis.byId.get('galatea-acis')));
  assert(!acis.person.has('polyphemusLap'));
  assert(!acis.byId.get('galatea-acis').difference);
  assert(model.select('',[acisChapter,chapterOf('k51b')],true).byId.get('galatea-acis').difference);
  const gapAtSea=model.select('m',[chapterOf('m171e'),chapterOf('m173a')],true);
  assert.deepEqual(gapAtSea.transitions.get('arion-prizes-m').map(e=>e.from.version.id),['arion-music-m']);
  assert(!gapAtSea.transitions.has('arion-ride-m'));
  const cave=view.byId.get('escape-polyphemus');
  assert.equal(view.byId.size,7);
  assert.equal(cave.versions.length,1);
  const [v]=cave.versions;
  assert.deepEqual(v.items.map(f=>f.key),['old:k:polyphemus','o1','o2','k122name']);
  for(const item of v.items)assert.deepEqual(view.fact.get(item.key),[cave]);
  for(const id of ['polyphemus','odysseus','poseidon'])assert(view.person.get(id).includes(cave));
  assert(!view.person.has('polyphemusLap'));
  assert(!view.fact.get('o3').includes(cave));
  assert.deepEqual(view.timelines[0].branches[0].map(n=>n.episode.id),[
    'escape-polyphemus','winds','return-aeolus','circe-house','siren-song','cattle-sun','fig-tree'
  ]);
  assert(!view.transitions.get('fig-tree-k').some(t=>t.to.version.id==='phaeacian-ship-k'));
  assert.equal(view.transitions.get('winds-k')[1].kind,'cause');
  assert.equal(view.cycle.get('odyssey').length,7);
  assert.deepEqual(cave.tasks.map(q=>q.key),['old:k:polyphemus','q-o1','q-o2','x24','q-k122name']);
  for(const q of cave.tasks)assert.deepEqual(view.question.get(q.key),[cave]);
  assert.deepEqual(v.links.map(l=>l.kind),['cause','order','influence']);
  assert.deepEqual(v.links[2].refs.map(r=>r.p),[28,31]);
  assert.equal(v.relations[0].subject,'polyphemus');
  assert.equal(v.relations[0].object,'poseidon');
  assert(!model.select('t',[chapter],true).byId.size);
  assert(!model.select('',[],true).person.size);
  const unknown=createEpisodes(episodes,{facts:facts.map(f=>f.key==='o1'?{...f,chapters:[]}:f),questions});
  assert(!unknown.select('',[chapter],true).fact.has('o1'));
  const invalid=structuredClone(episodes);
  invalid[1].versions[0].links=[{kind:'cause',source:'k110a',target:'old:t:odysseus:armor'}];
  assert.throws(()=>createEpisodes(invalid,{facts,questions}),/вне версии/);

  function search(episode,{bookScope,learning},query=''){
    const visible=model.select(bookScope,learning.done,learning.safe).byId.get(episode.id);
    const rows=visible?[
      ...visible.versions.flatMap(v=>v.items.map(f=>({key:f.key,text:f.title+' '+f.fact}))),
      ...visible.tasks.map(q=>({key:q.key,text:q.question}))
    ]:[];
    const norm=s=>s.toLowerCase().replaceAll('ё','е');
    const hits=rows.filter(r=>norm(query).trim().split(/\s+/).every(w=>norm(r.text).includes(w)));
    return {hits,total:hits.length};
  }

  const armor = episodes.find(e=>e.id==='achilles-armor');
  const [kun] = byKey.get('k110a').chapters;
  const [fry] = byKey.get('old:t:odysseus:armor').chapters;
  const branches=model.select('',[kun,fry],true).timelines[0].branches;
  assert.deepEqual(branches.map(branch=>branch.map(n=>n.version.id)),[
    ['achilles-armor-k','ajax-night-k','ajax-burial-k'],
    ['achilles-armor-t','ajax-night-t','ajax-burial-t']
  ]);
  assert.equal(model.select('',[kun],true).timelines[0].branches.length,1);
  const gap=createEpisodes(episodes,{facts:facts.map(f=>f.key==='o3'?{...f,chapters:[]}:f),questions},stories).select('',[chapter],true);
  assert(!gap.transitions.has('escape-polyphemus-k'));
  assert.deepEqual(gap.transitions.get('return-aeolus-k').map(t=>t.to.version.id),['circe-house-k']);
  assert.equal(gap.timelines[0].branches[0][1].period,'');
  assert.equal(gap.timelines[0].branches[0][1].gap,true);
  const find = (done,bookScope='',safe=true,query='') =>
    search(armor,{bookScope,learning:{done,safe}},query);
  assert.deepEqual(find([]),{hits:[],total:0});
  assert.equal(find([fry],'',true,'жребий').total,0);
  assert.equal(find([kun],'',true,'вердикт').total,0);
  assert.equal(find([kun,fry],'k').total,2);
  assert.equal(find([kun,fry],'t').total,6);
  assert.equal(find([kun,fry]).total,9);
  assert.equal(find([], '',false).total,9);
  for (const done of [[kun],[fry],[kun,fry],[kun]]) {
    const index=model.select('',done,true);
    const episode=index.byId.get(armor.id);
    assert.equal(index.question.has('xZ14'),done.length===2);
    assert.equal(Boolean(episode.difference),done.length===2);
    assert.equal(availableStory(tasks.get('xZ14'),'',done,true),done.length===2);
    assert.equal(find(done).hits.some(r=>r.key==='xZ14'),done.length===2);
  }
  assert.deepEqual(search(cave,{bookScope:'k',learning:{safe:true,done:[chapter]}},'три барана').hits.map(r=>r.key),['o1']);
};
