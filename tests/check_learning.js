const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const data = require('../tools/reference.cjs')();
const ctx=vm.createContext({B:{m:'Мифы',h:'Герои',k:'Кун',t:'Троя'}});
vm.runInContext(['learning','pilot','origins','continuation','cycles','data/hints-reference','data/hints-mask','data/hints-m','data/hints-h','data/hints-k','data/hints-t','data/training'].map(f=>fs.readFileSync(f+'.js','utf8')).join('\n')+';this.result=catalog;this.sample=pilot;',ctx);
const {facts,questions}=ctx.result;
require('./episodes.cjs')(ctx.result,data.people,ctx.availableStory,ctx.chapterKey);
for(const [id,attributes] of Object.entries(data.directory.attributes)){
  for(const a of attributes.filter(a=>a.fact)){
    const f=facts.find(item=>item.key===a.fact);
    assert(f.people.includes(id));
    for(const field of ['b','f','anchor','p'])assert.equal(data.sourceLocations[a.rid][field],f.ref[field]);
  }
}
assert.equal(ctx.sample.facts.length,50);
assert.equal(ctx.sample.questions.length,80);
assert.equal(facts.length,2104);
const compared=new Set();
for(const [kun,fry,subject] of ctx.result.parallels){
  assert.equal(facts.find(f=>f.key===kun)?.book,'k',kun);
  assert.ok(['m','h','t'].includes(facts.find(f=>f.key===fry)?.book),fry);
  assert.ok(subject.trim());
  for(const key of [kun,fry]){
    assert.ok(!compared.has(key),'Повтор сравнения '+key);
    compared.add(key);
  }
}
assert.equal(new Set(facts.map(f=>f.title)).size,facts.length,'Повтор заголовка факта');
assert.equal(questions.length,2726);
const prompts=new Map(questions.map(q=>[q.key,q]));
// У заменённых вопросов своя история, даже если факт остался прежним.
for(const source of ['m1a','m7b','m13c','m14a','m19b','m19c','m35b','m35c','m40d','m41c','m43e','m44e',
  'm47a','m48a','m49d','m50c','m52c','m53d','m55b','m59c','m60b','m61a','m69g','m71g',
  'm74a','m79d','m80a','m81a','m85d','m89f','m90a','m92a','m95b','m96d','m99d','m100d','m102c','m104a','m105d',
  'm107c','m107d','m108a','m109b','m110c','m111d','m116h','m118f','m122c','m124c','m125a','m127a','m130a','m132a',
  'm143d','m147a','m148e','m150a','m154f','m156c','m158d','m159a','m160d','m163a','m164g',
  'm169f','m172b','m174d','m174g','m178c','m179a','m179b','m179e','m180l',
  'h6b','h6j','h15b','h21c','h23b','h27f','h29c',
  'h35c','h36c','h41b','h44d','h48a','h52b','h58a','h60b','h63e',
  's4','s9','d1','b1','h68f','h71d','h72a','h74c','h85c','h89a','h90a','h94b','h95a',
  't1a','t11a','t11b','t16c','t28a','t29a','t29e','t32f','t43c',
  't49b','t55c','t71a','t73e','t80a',
  'k6b','k12b','k13b','k20b','k25d','k32d','k32f','k34a','k35c',
  'k39p','k41b','k45a','k46d','k49b','k60b','k65a','k66b','k67b','k70b','k72c','k86a',
  'k93a','k96b','k99d','k106c','k110a','k112c','k113b',
  'k124b','k125d','k132a','k132b','k135a','k143a','k143h','k145b','k146b']){
  assert(!prompts.has('q-'+source));
  assert.equal(prompts.get('q-'+source+'-v2').source,source);
}
for(const key of ['mx9','mx24','mx63','mx67','reverse:m43d','mx79','mx88','mx97','mx122','mx202','mx127','mx145','mx258','mx277','mx194'])assert(!prompts.has(key));
for(const key of ['mx9-v2','mx24-v2','mx63-v2','mx67-v2','reverse:m31e','mx83','mx79-v2','mx88-v2','mx97-v2','mx122-v2','mx202-v2','mx127-v2','mx145-v2','mx258-v2','mx277-v2','mx194-v2']){
  const q=prompts.get(key);
  assert(ctx.availableStory(q,'m',q.chapters,true),key);
  for(const chapter of q.chapters){
    assert(!ctx.availableStory(q,'m',q.chapters.filter(c=>c!==chapter),true),key);
  }
}
assert(!prompts.has('xK6m'));
assert.deepEqual([...prompts.get('xK6m-v2').chapters],['k:ch1-19.xhtml:id84','k:ch1-19.xhtml:id85']);
assert(!prompts.has('kx41b'));
assert.deepEqual([...prompts.get('kx41b-v2').chapters],['k:ch1-11.xhtml:id29','k:ch1-12.xhtml:id30']);
assert(!prompts.has('hx3'));
assert(!prompts.has('hx4'));
for(const key of ['hx42c','xH1e','xH1n','x25']){
  assert(!prompts.has(key));
  const q=prompts.get(key+'-v2');
  assert(ctx.availableStory(q,'h',q.chapters,true));
  for(const chapter of q.chapters) assert(!ctx.availableStory(q,'h',q.chapters.filter(c=>c!==chapter),true));
}
for(const key of ['q-k22b','q-k22b-v2','xK3f'])assert(!prompts.has(key));
assert.equal(prompts.get('q-k22b-v3').source,'k22b');
assert.equal(questions.filter(q=>q.book==='all').length,52);
for(const [key,sources] of Object.entries({
  'xK3f-v2':['k90d','k93a'],mxCharis:['m45b'],xMK1:['m69d','k25a'],xMK2:['old:m:persephone','k17d']
})){
  const q=prompts.get(key);
  const expected=sources.map(id=>facts.find(f=>f.key===id).ref);
  assert.deepEqual([...q.refs],expected);
  assert.equal(q.book,new Set(expected.map(r=>r.b)).size===1?expected[0].b:'all');
  assert(ctx.availableStory(q,'',q.chapters,true));
  for(const chapter of q.chapters)assert(!ctx.availableStory(q,'',q.chapters.filter(c=>c!==chapter),true));
  if(q.book==='all')for(const book of ['m','k'])assert(!ctx.availableStory(q,book,q.chapters,false));
}
const authored=vm.runInContext('storyHints',ctx);
for(const [key,entry] of Object.entries(authored)){
  assert.ok(prompts.has(key),key);
  assert.equal(typeof entry==='string',prompts.get(key).kind==='hint',key);
}
for(const q of questions){
  const interactive=['order','match','list'].includes(q.kind);
  assert.equal(q.hints?.length,interactive?1:2,q.key);
  assert.equal(new Set(q.hints).size,q.hints.length,q.key);
  assert.ok(q.hints.every(h=>h.trim()&&!/undefined|Первая буква ответа/.test(h)),q.key);
  if(q.kind==='hint')assert.ok(q.question.includes('?'),q.key);
  if(q.mask)assert.ok(!interactive&&q.mask.includes('_'),q.key);
  for(const answer of q.answers||[q.choices[0]]){
    const word=' '+answer.toLowerCase()+' ';
    assert.ok(q.hints.every(h=>!(' '+h.toLowerCase().replace(/[^а-яё0-9]+/g,' ')+' ').includes(word)),q.key);
  }
}
const reverse=questions.filter(q=>q.kind==='reverse');
const lists=questions.filter(q=>q.kind==='list');
assert.equal(reverse.length,8);
assert.equal(lists.length,4);
for(const q of [...reverse,...lists]){
  const original=questions.find(x=>!x.kind&&x.source===q.source);
  assert(original,q.key);
  assert.equal(original.ref,q.ref);
  assert.equal(original.book,q.book);
  assert.equal(original.episode,q.episode);
  assert.match(q.question,/Фрая|Куна/);
  assert(!ctx.availableStory(q,q.book==='k'?'m':'k',q.chapters,false));
  assert(!ctx.availableStory(q,q.book,[],true));
}
for(const q of lists){
  assert.equal(q.answers.length,3);
  assert(q.answers.every(x=>q.choices.includes(x)));
  assert(ctx.checkSelection(q,[...q.answers].reverse()));
  assert(!ctx.checkSelection(q,q.answers.slice(1)));
  assert(!ctx.checkSelection(q,[q.answers[0],q.answers[0],q.answers[2]]));
  assert(!ctx.checkSelection(q,[...q.answers.slice(1),q.choices.at(-1)]));
}
for(const kind of ['order','match']){
  const q=questions.find(q=>q.kind===kind);
  assert(ctx.checkSelection(q,q.choices));
  assert(!ctx.checkSelection(q,[...q.choices].reverse()));
}
assert.match(reverse.find(q=>q.source==='m71g').question,/стервятниками/);
assert.match(reverse.find(q=>q.source==='k26d').question,/орёл/);
for(const id of ['chaos','uranus','gaia','aphrodite','cronus','rhea','metis','cyclopes','hecatoncheires','hades','poseidon','hera','ares','leto','artemis','apollo','maia','hermes','prometheus','epimetheus','pandora','deucalion','pyrrha','demeter','persephone','psyche','eros2','io','argusPan','phaethon','helios','europa','cadmus','harmonia','semele','zeus','pentheus','actaeon','asclepius','ixion','tantalus','thanatos','sisyphus','niobe','marsyas','arachne','selene','hyacinthus','tiresias','echo','narcissus','pygmalion','leander','hero','midas','athena','atlas']){
  const key='old:m:'+id;
  assert.ok(facts.some(f=>f.key===key)&&questions.some(q=>q.key===key&&q.source===key));
}
assert.deepEqual([...questions.find(q=>q.key==='mx38').chapters],['m:ch1-8.xhtml:id21','m:ch1-8.xhtml:id26']);
assert.deepEqual([...questions.find(q=>q.key==='mx41').chapters],['m:ch1-9.xhtml:id27','m:ch1-9.xhtml:id29']);
assert.deepEqual([...questions.find(q=>q.key==='mx47').chapters],['m:ch1-8.xhtml:id21','m:ch1-9.xhtml:id31']);
assert.deepEqual([...questions.find(q=>q.key==='mx48').chapters],['m:ch1-9.xhtml:id30','m:ch1-9.xhtml:id31']);
assert.deepEqual([...questions.find(q=>q.key==='mx49').chapters],['m:ch1-9.xhtml:id31','m:ch1-9.xhtml:id32']);
assert.deepEqual([...questions.find(q=>q.key==='mx51').chapters],['m:ch1-9.xhtml:id33','m:ch1-5.xhtml:id13','m:ch1-6.xhtml:id19']);
assert.deepEqual([...questions.find(q=>q.key==='mx55').chapters],['m:ch1-9.xhtml:id34','m:ch1-9.xhtml:id35','m:ch1-9.xhtml:id36']);
assert.deepEqual([...questions.find(q=>q.key==='mx56').chapters],['m:ch1-9.xhtml:id33','m:ch1-9.xhtml:id35']);
assert.deepEqual([...questions.find(q=>q.key==='mx57').chapters],['m:ch1-9.xhtml:id34','m:ch1-9.xhtml:id36']);
for(const [key,ids] of Object.entries({ 'old:m:hera':[37], 'old:m:ares':[39], mx61:[36,39], mx62:[38,39], mx64:[40], mx65:[37,39,40], mx66:[28,40], mx68:[40,41], mx69:[40,41] })){
  assert.deepEqual([...questions.find(q=>q.key===key).chapters],ids.map(id=>'m:ch1-9.xhtml:id'+id));
}
for(const [key,ids] of Object.entries({
  'old:m:leto':[46], 'old:m:artemis':[47], 'old:m:apollo':[50],
  mx74:[42,43,44], mx76:[42,45], mx78:[46,47], 'mx79-v2':[47,48],
  mx81:[44,48,49], mx82:[46,50], mx84:[46,50]
})){
  assert.deepEqual([...questions.find(q=>q.key===key).chapters],ids.map(id=>'m:ch1-'+(id<45?9:10)+'.xhtml:id'+id));
}
assert.deepEqual([...questions.find(q=>q.key==='mx83').chapters],['m:ch1-5.xhtml:id14','m:ch1-6.xhtml:id19','m:ch1-10.xhtml:id50']);
for(const [key,ids] of Object.entries({
  'old:m:maia':[51], 'old:m:hermes':[54], 'old:m:prometheus':[64],
  mx87:[34,51], 'mx88-v2':[51,47], mx90:[52,53], mx91:[53,54], mx92:[52,54], mx93:[51,54],
  mx94:[51,55], 'mx97-v2':[56,51,55], mx98:[58,59,60,61], mx99:[60,61],
  mx100:[58,61], mx102:[58,62], mx103:[61,62], mx104:[63,64],
  mx105:[52,64], mx106:[26,58,63,64]
})){
  const file=id=>id===26?8:id===34?9:id<=56?10:12;
  assert.deepEqual([...questions.find(q=>q.key===key).chapters],ids.map(id=>'m:ch1-'+file(id)+'.xhtml:id'+id),key);
}
for(const [key,ids] of Object.entries({
  'old:m:epimetheus':[67], 'old:m:pandora':[68], 'old:m:deucalion':[69],
  'old:m:pyrrha':[69], 'old:m:demeter':[72], 'old:m:persephone':[73],
  mx107:[59,61,66], mx109:[66,68], mx110:[67,68], mx112:[54,69],
  mx114:[68,69], mx115:[61,69], mx119:[66,71], mx120:[72,73],
  'mx122-v2':[70,73], mx123:[70,73], 'mx127-v2':[77]
})){
  const file=id=>id===54?10:id<=64?12:id<=71?13:id<=74?14:15;
  assert.deepEqual([...questions.find(q=>q.key===key).chapters],ids.map(id=>'m:ch1-'+file(id)+'.xhtml:id'+id),key);
}
for(const [key,ids] of Object.entries({
  'old:m:psyche':[83], 'old:m:eros2':[83], 'old:m:io':[89], 'old:m:argusPan':[89],
  mx129:[78,79], mx130:[79,80], mx131:[80,81], mx132:[81,82],
  mx134:[81,82,83], mx136:[78,83], mx138:[84,85], mx139:[85,86],
  mx140:[73,86], mx144:[71,89], 'mx145-v2':[89], mx146:[43,90], mx148:[83,90]
})){
  const file=id=>id===43?9:id===71?13:id===73?14:id<=86?15:16;
  assert.deepEqual([...questions.find(q=>q.key===key).chapters],ids.map(id=>'m:ch1-'+file(id)+'.xhtml:id'+id),key);
}
for(const [key,ids] of Object.entries({
  'old:m:phaethon':[93], 'old:m:helios':[96], 'old:m:europa':[98], 'old:m:cadmus':[103],
  mx149:[89,92], mx150:[92,93], mx151:[93,94,96], mx152:[93,94,96],
  mx153:[94,95,96], mx154:[92,95], mx155:[73,95], mx157:[70,98], mx158:[96,98],
  mx159:[98,99,100], mx160:[99,100,101], mx161:[100,101], mx162:[101,102],
  mx163:[102,103], mx164:[98,102,103]
})){
  const file=id=>id===70?13:id===73?14:id===89?16:id<=96?17:18;
  assert.deepEqual([...questions.find(q=>q.key===key).chapters],ids.map(id=>'m:ch1-'+file(id)+'.xhtml:id'+id),key);
}
for(const [key,ids] of Object.entries({
  'old:m:harmonia':[104], 'old:m:semele':[109], 'old:m:zeus':[109],
  'old:m:pentheus':[110], 'old:m:actaeon':[113], 'old:m:asclepius':[116],
  mx166:[99,104,105], mx168:[102,105], mx169:[103,104,105], mx170:[107,108],
  mx171:[93,109], mx172:[108,110], mx173:[109,110], mx174:[89,110],
  mx175:[109,110,111], mx176:[56,111], mx177:[107,108,113], mx181:[109,110,116],
  mx182:[113,116], mx185:[21,116]
})){
  const file=id=>id===21?8:id===56?10:id===89?16:id===93?17:id<=105?18:19;
  assert.deepEqual([...questions.find(q=>q.key===key).chapters],ids.map(id=>'m:ch1-'+file(id)+'.xhtml:id'+id),key);
}
assert.equal(facts.find(f=>f.key==='old:m:pentheus').ref.p,91);
assert.ok(data.people.find(p=>p.id==='erysichthon').refs.some(r=>r.rid==='m-id114-108'));
for(const [key,ids] of Object.entries({
  'old:m:ixion':[118], 'old:m:tantalus':[120], 'old:m:thanatos':[125], 'old:m:sisyphus':[128],
  mx187:[118,119], mx188:[118,119], mx189:[69,120], mx192:[118,122],
  mx195:[122,123,124], mx196:[107,124], mx197:[124,125], mx198:[116,126],
  mx200:[124,125,126], mx201:[125,126], 'mx202-v2':[70,127], mx204:[126,127,128], mx205:[120,128]
})){
  const file=id=>id<=70?13:id<=116?19:id<=120?20:21;
  assert.deepEqual([...questions.find(q=>q.key===key).chapters],ids.map(id=>'m:ch1-'+file(id)+'.xhtml:id'+id),key);
}
for(const [key,ids] of Object.entries({
  'old:m:niobe':[130], 'old:m:marsyas':[131], 'old:m:arachne':[136],
  'mx194-v2':[120,130], mx207:[130,131], mx208:[131,132], mx209:[132,133], mx210:[132,133],
  mx211:[129,133,137], mx212:[135,136], mx215:[98,136], mx217:[131,136,137],
  mx219:[139,140], mx221:[120,141], mx222:[140,142]
})){
  const file=id=>id===98?18:id===120?20:id<=133?22:id<=137?23:24;
  assert.deepEqual([...questions.find(q=>q.key===key).chapters],ids.map(id=>'m:ch1-'+file(id)+'.xhtml:id'+id),key);
}
for(const [key,ids] of Object.entries({
  'old:m:selene':[145], 'old:m:hyacinthus':[152],
  mx224:[143,144], mx225:[143,144], mx227:[142,144], mx228:[143,145],
  mx229:[143,147], mx230:[146,147,148], mx231:[146,148,149], mx232:[145,148,149],
  mx233:[149,150], mx234:[144,149,150], mx236:[144,152], mx237:[152,153],
  mx239:[152,153,154], mx240:[146,154]
})){
  assert.deepEqual([...questions.find(q=>q.key===key).chapters],ids.map(id=>'m:ch1-24.xhtml:id'+id),key);
}
for(const [key,ids] of Object.entries({
  'old:m:tiresias':[156], 'old:m:echo':[159], 'old:m:narcissus':[161],
  mx242:[113,156], mx244:[156,157], mx246:[158,159], mx247:[158,159],
  mx248:[158,160], mx250:[160,161], mx251:[159,161], mx252:[160,161,162],
  mx253:[156,162], mx254:[152,162], mx257:[164,166], 'mx258-v2':[166,167],
  mx259:[167,168], mx261:[164,168]
})){
  const file=id=>id===113?19:id===152?24:id<165?25:26;
  assert.deepEqual([...questions.find(q=>q.key===key).chapters],ids.map(id=>'m:ch1-'+file(id)+'.xhtml:id'+id),key);
}
for(const [key,ids] of Object.entries({
  'old:m:pygmalion':[169], 'old:m:leander':[170], 'old:m:hero':[170], 'old:m:midas':[177],
  mx262:[166,167,169], mx265:[169,170], mx267:[170,172], mx268:[171,172],
  mx269:[171,172], mx270:[171,173], mx271:[172,173], mx272:[171,172],
  mx276:[174,177], 'mx277-v2':[175,177], mx278:[177,178], mx279:[169,178],
  mx280:[178,179], mx281:[131,179], mx282:[168,179]
})){
  const file=id=>id===131?22:id<169?26:id<171?27:id<174?28:id<176?29:30;
  const q=questions.find(q=>q.key===key);
  assert.deepEqual([...q.chapters],ids.map(id=>'m:ch1-'+file(id)+'.xhtml:id'+id),key);
  for(const chapter of q.chapters)assert.ok(!ctx.availableStory(q,'m',q.chapters.filter(c=>c!==chapter),true),key);
}
for(const [id,source,p] of [['athena','m43d',133],['atlas','m26a',38]]){
  const q=questions.find(x=>x.key==='old:m:'+id);
  assert.equal(q.ref.p,p);
  assert.deepEqual([...q.chapters],[...facts.find(x=>x.key===source).chapters]);
  assert.ok(questions.some(x=>x.key==='q-'+source));
}
assert.deepEqual([...questions.find(q=>q.key==='mx285').chapters],['m:ch1-14.xhtml:id72','m:ch1-31.xhtml:id180']);
for(const [book,ids] of Object.entries({
  h:'orpheus stheneboea chimera bellerophon omphale nessus deianira alcmene iphicles nemean hydra iolaus ceryn eurystheus augeas heracles stymphalian hippolyta geryon orthrus antaeus cerberus danae acrisius dictys polydectes graeae perseus pegasus andromeda cassiopeia phineusEgypt',
  t:'odysseus palamedes telemachus lycomedes deidamia calchas iphigenia clytemnestra cassandra tyndareus helen thetis peleus eris hecuba agelaus oenone aphrodite paris dardanus ganymede ilus laomedon hesione priam telamon',
  k:'syrinx'
})){
  for(const id of ids.split(' ')){
    const key='old:'+book+':'+id;
    assert.ok(facts.some(f=>f.key===key&&f.people.includes(id)),key);
    const promptKey=key==='old:k:syrinx'?key+'-v2':key;
    if(promptKey!==key)assert(!prompts.has(key));
    assert.ok(questions.some(q=>q.key===promptKey&&q.source===key&&q.book===book),key);
  }
}
for(const [key,expected] of Object.entries({
  hk39a:['h:ch1-10.xhtml:id14', 'k:ch1-8.xhtml:id17'],
  hk39b:['h:ch1-11.xhtml:id19', 'k:ch1-9.xhtml:id19'],
  ht39a:['h:ch1-12.xhtml:id25', 't:ch1-6.xhtml:id14'],
  tk39a:['t:ch1-6.xhtml:id14', 'k:ch1-7.xhtml:id16'],
  ht40a:['h:ch1-13.xhtml:id30', 't:ch1-7.xhtml:id24'],
  ht40b:['h:ch1-13.xhtml:id33', 't:ch1-7.xhtml:id21'],
  tk40a:['t:ch1-7.xhtml:id23', 'k:ch1-11.xhtml:id26'],
  hk40a:['h:ch1-13.xhtml:id31', 'k:ch1-11.xhtml:id26'],
  hk41a:['k:ch1-12.xhtml:id30', 'h:ch1-8.xhtml:id10'],
  hk41b:['k:ch1-12.xhtml:id30', 'h:ch1-8.xhtml:id9'],
  hk41c:['k:ch1-12.xhtml:id30', 'h:ch1-8.xhtml:id10'],
  ht41a:['h:ch1-15.xhtml:id36', 't:ch1-5.xhtml:id13'],
  ht41b:['h:ch1-15.xhtml:id35', 't:ch1-6.xhtml:id20', 't:ch1-8.xhtml:id28'],
  hk41d:['h:ch1-15.xhtml:id38', 'k:ch1-12.xhtml:id30'],
  tk41a:['k:ch1-11.xhtml:id28', 't:ch1-5.xhtml:id13'],
  hk42a:['k:ch1-12.xhtml:id32', 'h:ch1-15.xhtml:id37'],
  hk42b:['k:ch1-12.xhtml:id32', 'h:ch1-15.xhtml:id38'],
  hk42c:['k:ch1-12.xhtml:id32', 'h:ch1-15.xhtml:id39'],
  hk42d:['h:ch1-17.xhtml:id43', 'k:ch1-8.xhtml:id17'],
  hk42e:['h:ch1-17.xhtml:id43', 'k:ch1-11.xhtml:id28'],
  hk42f:['k:ch1-12.xhtml:id31', 'h:ch1-17.xhtml:id43'],
  ht42a:['h:ch1-12.xhtml:id25', 't:ch1-10.xhtml:id32'],
  htk42a:['k:ch1-12.xhtml:id34', 'h:ch1-13.xhtml:id33', 't:ch1-6.xhtml:id19'],
  ht1:['h:ch1-8.xhtml:id10','t:ch1-4.xhtml:id9'],
  ht2:['h:ch1-8.xhtml:id10','t:ch1-3.xhtml:id7'],
  'ht3-v2':['h:ch1-8.xhtml:id11','t:ch1-4.xhtml:id11'],
  tk1:['t:ch1-3.xhtml:id6','k:ch1-5.xhtml:id6'],
  hk1:['h:ch1-8.xhtml:id11','k:ch1-6.xhtml:id14']
})){
  const q=questions.find(x=>x.key===key);
  assert.equal(q.book,'all');
  assert.deepEqual([...q.chapters],expected);
}
// Все прежние ключи нужны и после импорта старой резервной копии.
const migrated = [
  "old:h:aeetes",
  "old:h:aegeus",
  "old:h:althaea",
  "old:h:ariadne",
  "old:h:atalanta",
  "old:h:chiron",
  "old:h:daedalus",
  "old:h:harpies",
  "old:h:helle",
  "old:h:hippomenes",
  "old:h:hylas",
  "old:h:icarus",
  "old:h:jason",
  "old:h:jocasta",
  "old:h:laius",
  "old:h:medea",
  "old:h:meleager",
  "old:h:minotaur",
  "old:h:oedipus",
  "old:h:oeneus",
  "old:h:pasiphae",
  "old:h:pelias",
  "old:h:phaedra",
  "old:h:phineus",
  "old:h:phrixus",
  "old:h:procrustes",
  "old:h:sciron",
  "old:h:sinis",
  "old:h:talos",
  "old:h:theseus",
  "old:k:aeetes",
  "old:k:aeolusWind",
  "old:k:alcmaeon",
  "old:k:antinous",
  "old:k:argosDog",
  "old:k:calypso",
  "old:k:cyparissus",
  "old:k:demodocus",
  "old:k:eriphyle",
  "old:k:eumaeus",
  "old:k:eurycleia",
  "old:k:eurylochus",
  "old:k:nausicaa",
  "old:k:oeagrus",
  "old:k:penthesilea",
  "old:k:philomela",
  "old:k:polyphemus",
  "old:k:procris",
  "old:k:pylades",
  "old:t:achilles",
  "old:t:aeneas",
  "old:t:agamemnon",
  "old:t:ajax",
  "old:t:andromache",
  "old:t:anticlus",
  "old:t:antiochus",
  "old:t:apollo",
  "old:t:ascanius",
  "old:t:astyanax",
  "old:t:briseis",
  "old:t:chryseis",
  "old:t:chryses",
  "old:t:creusaT",
  "old:t:diomedes",
  "old:t:dolon",
  "old:t:epeius",
  "old:t:euphorbus",
  "old:t:glaucusT",
  "old:t:hector",
  "old:t:helenus",
  "old:t:hephaestus",
  "old:t:laocoon",
  "old:t:memnon",
  "old:t:menelaus",
  "old:t:neoptolemus",
  "old:t:odysseus:armor",
  "old:t:pandarus",
  "old:t:patroclus",
  "old:t:penelope",
  "old:t:penthesilea",
  "old:t:philoctetes",
  "old:t:phoenixA",
  "old:t:protesilaus",
  "old:t:rhesus",
  "old:t:sarpedonT",
  "old:t:scamander",
  "old:t:sinon",
  "old:t:telephus",
  "old:t:teucer"
];
for(const key of migrated){
  const [,book,id]=key.split(':');
  assert.ok(facts.some(f=>f.key===key&&f.people.includes(id)&&f.book===book),key);
  const promptKey=key==='old:t:sinon'?key+'-v2':key;
  if(promptKey!==key)assert(!prompts.has(key));
  assert.ok(questions.some(q=>q.key===promptKey&&q.source===key&&q.book===book),key);
}
const namesakes=questions.find(q=>q.key==='mx30');
assert.deepEqual([...namesakes.chapters],['m:ch1-8.xhtml:id23','m:ch1-8.xhtml:id24']);
assert.ok(['thaliaM','thaliaC'].every(id=>namesakes.people.includes(id)));
for(const q of questions){
  assert.ok(facts.some(f=>f.key===q.source));
  for(const ref of q.refs||[q.ref])assert.ok(facts.some(f=>f.ref===ref));
  for(const k of q.chapters)assert.ok(!ctx.availableStory(q,'',q.chapters.filter(c=>c!==k),true));
}
for(const [list,field] of [[facts,'fact'],[questions,'question']]){
  assert.equal(new Set(list.map(q=>q.key)).size,list.length);
  assert.equal(new Set(list.map(q=>q[field])).size,list.length);
  for(const x of list){
    for(const id of x.people)assert.ok(data.people.some(p=>p.id===id&&(x.book==='all'||p.fryBooks.includes(x.book))),id+' '+x.key);
    assert.ok(x[field]&&x.ref&&x.chapters.length&&x.topic,x.key);
    assert.ok(!ctx.availableStory(x,'',[],true));
    assert.ok(ctx.availableStory(x,x.book,x.chapters,true));
    for(const chapter of x.chapters){
      assert(!ctx.availableStory(x,'',x.chapters.filter(c=>c!==chapter),true),x.key);
    }
    if(x.book==='all'){
      for(const book of ['m','h','t','k'])assert(!ctx.availableStory(x,book,x.chapters,false),x.key);
      assert.ok(ctx.availableStory(x,'',x.chapters,true));
    }
    if(x.choices){
      assert.ok(x.why&&x.level>=1&&x.level<=4);
      assert.equal(new Set(x.choices).size,x.choices.length);
      if(!['order','match','list'].includes(x.kind))assert.equal(x.choices.length,4);
      assert.ok(x.choices.length>=3&&x.choices.every(Boolean));
    }
  }
}
// Вопрос по двум главам не должен выдавать ответ на вопрос из второй.
const combined={key:'ab',episodes:['a','b']},same={key:'b',episode:'b'},other={key:'c',episode:'c'};
const trio=[combined,same,other];
const trioReviews={ab:{due:1},b:{due:2},c:{due:3}};
assert.deepEqual(Array.from(ctx.dailyQueue(trio,trioReviews,2,4),q=>q.key),['ab','c']);
assert.deepEqual(Array.from(ctx.dailyQueue(trio,trioReviews,3,4),q=>q.key),['ab','c','b']);
assert.equal(new Set(ctx.dailyQueue(questions,{},Infinity).map(q=>q.key)).size,questions.length);
for(const q of questions.filter(q=>q.refs)){
  assert.ok(q.episodes.includes(q.episode),q.key);
}
let r=ctx.recordReview(null,true,false,0);
assert.equal(r.due,86400000);
assert.equal(ctx.recordReview(r,true,false,5000).stage,1);
for(let i=0;i<4;i++)r=ctx.recordReview(r,true,false,r.due);
assert.equal(ctx.learningStatus(r),'Освоен');
assert.equal(ctx.learningStatus(ctx.recordReview(r,false,false)),'Повторить');
assert.equal(ctx.recordReview(null,true,true).stage,0);
const day=86400000;
let clock=100,review=null;
for(const [i,days] of [1,3,7,14,30,60,120,120].entries()){
  const hard=ctx.recordReview(review,true,false,clock,true);
  assert.equal(hard.due,clock+days*day/2);
  const assisted=ctx.recordReview(review,true,true,clock);
  assert.equal(assisted.stage,review?.stage||0);
  assert.equal(ctx.recordReview(assisted,true,false,clock+1).due,assisted.due);
  review=ctx.recordReview(review,true,false,clock);
  assert.equal(review.stage,Math.min(7,i+1));
  assert.equal(review.due,clock+days*day);
  const early=ctx.recordReview(review,true,false,clock+1,true);
  assert.equal(early.stage,review.stage);
  assert.equal(early.due,review.due);
  clock=review.due;
}
const sampleReviews={},sampleItems=[];
for(const group of ['due','wrong','fresh','link']){
  for(let i=0;i<8;i++){
    const key=group+i;
    sampleItems.push({key,episode:key,kind:group});
    if(['wrong','due'].includes(group))sampleReviews[key]={due:10,failed:group==='wrong'};
  }
}
const originalReviews=structuredClone(sampleReviews);
const short=ctx.dailyQueue(sampleItems,sampleReviews,undefined,20);
assert.deepEqual(Array.from(short,q=>q.kind).sort(),['due','due','fresh','link','wrong']);
const plan=ctx.dailyQueue(sampleItems,sampleReviews,10,20);
assert.deepEqual(Array.from(plan,q=>q.kind).sort(),['due','due','due','due','fresh','fresh','fresh','link','wrong','wrong']);
assert.equal(new Set(plan.map(q=>q.key)).size,10);
assert.equal(ctx.dailyQueue([],{}).length,0);
assert.equal(ctx.dailyQueue([...sampleItems.slice(0,3),sampleItems[0]],{}).length,3);
assert.equal(ctx.dailyQueue(sampleItems.filter(q=>q.kind==='fresh'),{},5).length,5);
for(const limit of [5,10,20,Infinity]){
  const queue=ctx.dailyQueue([...sampleItems,...sampleItems],sampleReviews,limit,20);
  assert.equal(queue.length,Math.min(limit,sampleItems.length));
  assert.equal(new Set(queue.map(q=>q.key)).size,queue.length);
}
assert.deepEqual(sampleReviews,originalReviews);
const mixed=Array.from({length:10},(_,i)=>({key:String(i),episode:i,kind:i%2?'order':'match'}));
const alternating=ctx.dailyQueue(mixed,{},10);
assert(alternating.every((q,i)=>!i||q.kind!==alternating[i-1].kind));
// После исчерпания плановых и новых можно заняться ещё раз в тот же день.
const again=Object.fromEntries(short.map(q=>[q.key,ctx.recordReview(null,true,false,100)]));
const repeated=ctx.dailyQueue(short,again,5,101);
assert.equal(repeated.length,5);
for(const q of repeated){
  const early=ctx.recordReview(again[q.key],true,false,101);
  assert.equal(early.stage,1);
  assert.equal(early.due,100+day);
  assert.deepEqual(Array.from(early.history,h=>h[0]),[100,101]);
}
assert(ctx.dailyQueue([...short,...mixed],again,5,101).every(q=>!again[q.key]));
const failed=ctx.recordReview(review,false,false,clock);
assert.equal(ctx.correction(failed,true,clock+1).stage,failed.stage);
assert.equal(ctx.correction(failed,false,clock+1).stage,failed.stage);
assert.throws(()=>ctx.backupChanges({version:2}));
const position={b:'k',file:'chapter.xhtml',anchor:'',p:1};
const backup={version:2,favorites:[],positions:{k:position},bookmarks:[{...position,label:'Начало'}],
  learning:null,font:19,links:true,theme:null,bookScope:'k'};
for(const version of [1,2]){
  const copy={...backup,version};
  assert.doesNotThrow(()=>ctx.backupChanges(copy));
  for(const field of [{chapter:42},{chapter:null},{file:' '},{anchor:7},{p:1.5},{b:['k']}]){
    assert.throws(()=>ctx.backupChanges({...copy,positions:{k:{...position,...field}}}));
    assert.throws(()=>ctx.backupChanges({...copy,bookmarks:[{...backup.bookmarks[0],...field}]}));
  }
}
assert.throws(()=>ctx.backupChanges({...backup,bookScope:['k']}));
const hundred=questions.slice(0,100);
const answers=Object.fromEntries(hundred.slice(0,10).map(q=>[q.key,ctx.recordReview(null,true,false,100)]));
const totals=()=>ctx.knowledge(hundred,answers);
assert.equal(totals().coverage,10);
assert.equal(totals().accuracy,100);
assert.equal(totals().independent,10);
assert.equal(totals().mastered,0);
assert.equal(ctx.knowledge([],answers).coverage,null);
assert.equal(ctx.knowledge(hundred,{}).accuracy,null);
assert.equal(ctx.knowledge(hundred,{}).coverage,0);
const [one,two,three]=hundred.map(q=>q.key);
answers[one]=ctx.recordReview(answers[one],true,false,101);
answers[two]=ctx.recordReview(null,true,true,100);
answers[three]=ctx.correction(ctx.recordReview(null,false,false,100),true,101);
assert.equal(totals().coverage,10);
assert.equal(totals().accuracy,90);
assert.equal(totals().independent,8);
assert.equal(totals().latest,10);
assert.equal(totals().weak.length,2);
assert.equal(ctx.knowledge(hundred.slice(10),answers).answered,0);
const oldPair={...answers[one],confusion:['zeus','ares']};
const nextPair=ctx.recordReview(oldPair,false,true,102);
ctx.rememberConfusion(nextPair,['zeus','apollo']);
ctx.rememberConfusion(nextPair,['zeus','apollo']);
ctx.rememberConfusion(nextPair,['zeus','zeus']);
const savedPair=ctx.correction(nextPair,true,103);
assert.deepEqual([...ctx.confusionPairs(savedPair)],[['zeus','apollo'],['zeus','ares']]);
assert.deepEqual(savedPair.confusion,['zeus','apollo']);
assert.equal(oldPair.confusions,undefined);
assert.equal(ctx.frequentConfusions(hundred,{[one]:oldPair}).length,0);
assert.deepEqual([...ctx.frequentConfusions(hundred,{[one]:savedPair})],[['zeus','apollo']]);
assert.equal(ctx.frequentConfusions(hundred,{[one]:oldPair,[two]:{confusion:['ares','zeus']}}).length,1);
assert.equal(ctx.frequentConfusions(hundred.slice(1),{[one]:oldPair,[two]:oldPair}).length,0);
const recent=ctx.recentResults(hundred,answers,7*day+99);
assert.equal(recent.independent,9);
assert.equal(recent.helped,2);
assert.equal(recent.forgotten,1);
assert.equal(recent.attempts,10);
assert.equal(recent.days.size,1);
assert.equal(ctx.recentResults(hundred,answers,7*day+100).attempts,1);
assert.equal(ctx.recentResults(hundred,answers,7*day+101).days.size,0);
assert.equal(ctx.recentResults(hundred,answers,99).days.size,0);
const withReview=r=>({...backup,version:3,lastBook:'',collections:[],learning:{done:[],stars:[],seen:[],safe:false,reviews:{one:r}}});
assert.doesNotThrow(()=>ctx.backupChanges(withReview(oldPair)));
assert.doesNotThrow(()=>ctx.backupChanges(withReview(savedPair)));
assert.throws(()=>ctx.backupChanges(withReview({...savedPair,confusions:[['zeus']]})));
assert.throws(()=>ctx.backupChanges(withReview({...savedPair,repeatedConfusions:[['zeus']]})));
vm.runInContext(fs.readFileSync('src/stories.js','utf8'),ctx);
const testState={
  seen:['old','favorite','often','recent','legacy'],stars:['favorite'],
  factViews:{old:{at:day,count:1},favorite:{at:day,count:1},often:{at:day,count:5},recent:{at:19*day,count:1}},
  reviews:{wrong:ctx.recordReview(null,false,false,day),passed:{stage:5,history:[[day,true,false]]}}
};
const stats=ctx.storyProgress([{key:'wrong',source:'error'},{key:'passed',source:'master'}],testState);
assert.equal(stats.info('new').status,'Новый');
assert.equal(stats.info('old').status,'Просмотрен');
assert.equal(stats.info('error').status,'Проверен');
assert.equal(stats.info('master').status,'Освоен');
const ranked=stats.forgotten(['new','old','often','favorite','error','recent','legacy'].map(key=>({key})),20*day);
assert.deepEqual(Array.from(ranked,f=>f.key),['error','favorite','old','often','legacy']);
const copyWithViews=withReview(oldPair);
copyWithViews.learning.factViews=testState.factViews;
assert.deepEqual(ctx.backupChanges(copyWithViews).learning.factViews,testState.factViews);
copyWithViews.learning.factViews={bad:{at:day,count:-1}};
assert.throws(()=>ctx.backupChanges(copyWithViews));
ctx.DATA=data;
vm.runInContext(fs.readFileSync('src/chapters.js','utf8'),ctx);
const contents=Object.fromEntries(Object.keys(ctx.B).map(b=>[b,ctx.chapterList(b).map(c=>ctx.chapterKey(b,c.file,c.anchor))]));
const keys=new Set(Object.values(contents).flat());
assert.equal(keys.size,534);
for(const q of [...facts,...questions])for(const key of q.chapters)assert(keys.has(key),key);
if(process.argv.includes('--json'))console.log(JSON.stringify({...ctx.result,contents}));
else console.log(facts.length,'facts,',questions.length,'questions, filters and intervals OK');
