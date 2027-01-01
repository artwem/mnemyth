'use strict';

// A card's presence in a book is not evidence for every edge of its family
// tree. These passages support specific relationships in both directions.
window.kinSearch=(()=>{
  // An explicit paragraph after @ belongs to the same section as the rid.
  // Child, father, mother, sources. A missing side has no claim here.
  const parents=[
    ['acis','pan','symaethis','m-id166-2'],
    ['daphne','ladonRiver','gaia','m-id168-10'],
    ['silenus','hermes',null,'m-id74-44'],
    ['telephassa','nilus','nepheleN','m-id98-2'],
    ['nilus','oceanus','tethys','h-id106-20'],
    ['endymion','zeus',null,'m-id145-89'],
    ['coronis','phlegyas',null,'m-id116-135'],
    ['asacus','priam','alexiroe','k-id53-125'],
    ['asacus','priam','arisbe','t-id80-53'],
    ['eumaeus','ctesius',null,'k-id125-101'],
    ['anticlea','autolycus','amphithea','t-id79-1'],
    ['busiris','poseidon','lysianassa','k-ch1-14-10'],
    ['belus','epaphus',null,'k-id29-74'],
    ['menoeceusSon','creonT',null,'k-id143-25'],
    ['labdacus','polydorus','nycteis','h-id117-57'],
    ['hippothoon','poseidon','alope','k-id46-16'],
    ['macaria','heracles','deianira','k-id40-114'],
    ['anaxibia','atreus','aerope','t-id19-173'],
    ['argosShip','danaus',null,'h-note153-1'],
    ['pentheus','echion',null,'m-id105-105'],
    ['pentheus','echion','agave','h-id117-75'],
    ['briseis','lyrnessusKing',null,'t-id80-8'],
    ['narcissus','cephissus','liriope','m-id157-4'],
    ['narcissus','cephissus','lavriona','k-id15-20'],
    ['clite','merops',null,'k-id61-40'],
    ['althaemenes','catreus',null,'t-id28-173'],
    ['amphilochus','amphiaraus',null,'k-id143-14'],
    ['aegialeus','adrastus',null,'k-id145-68'],
    ['parthenopaeus','hippomenes','atalanta','h-id118-13'],
    ['parthenopaeus',null,'atalanta','k-id143-13'],
    ['promachusT','parthenopaeus',null,'k-id145-68'],
    ['polydorusH','hippomedon',null,'k-id145-68'],
    ['euryalusT','menestheus',null,'k-id145-68'],
    ['laodamasT','eteocles',null,'k-id145-73'],
    ['laodamasP','alcinous',null,'k-id121-10'],
    ['acis',null,'symaethis','k-id51-104'],
    ['argosShip','arestorShip',null,'k-id59-26'],
    ['hedone','eros2','psyche','m-id86-271'],
    ['emathion','tithonus','eos','m-id149-126'],
    ['pelops','tantalus','dioneT','m-id120-15 h-id117-74'],
    ['niobe','tantalus','dioneT','m-id120-15'],
    ['teucerK','scamander',null,'t-id78-31'],
    ['callirhoeT','scamander',null,'t-id78-31'],
    ['midas','gordias',null,'m-id175-82'],
    ['memphis','nilus',null,'m-id96-116'],
    ['phobetor','erebus','nyx','m-id8-75'],
    ['phantasus','erebus','nyx','m-id8-75'],
    ['arachne','idmonDyer',null,'m-id135-1 k-id13-56'],
    ['pylades','strophius',null,'k-id136-17'],
    ['mestra','erysichthon',null,'m-id114-131'],
    ['palamedes','nauplius','clymeneN','t-id79-71'],
    ['oeax','nauplius','clymeneN','t-id79-71'],
    ['clymeneN','catreus',null,'t-id79-71'],
    ['catreus','minosII',null,'t-id79-15'],
    ['periclymenusT','poseidon',null,'k-id143-24'],
    ['periclymenus','neleus',null,'k-id39-41'],
    ['cephalus','hermes','herse','k-id42-131'],
    ['herse','cecropsI',null,'k-id42-131'],
    ['eidothea','proteus',null,'k-id113-26'],
    ['cyparissus','keosKing',null,'k-id48-67'],
    ['demophonEleusis','celeus','metaneira','k-id17-17'],
    ['myrrha','theias','cenchreis','m-id154-169'],
    ['myrrha','cinyras',null,'t-id79-61'],
    ['adonis','theias','myrrha','m-id154-174'],
    ['adonis','cinyras','myrrha','t-id79-61'],
    ['migdalion','cinyras',null,'t-id79-61'],
    ['lamus','heracles','omphale','h-id30-182'],
    ['procris','erechtheus','praxithea','m-id143-36'],
    ['glaucusS','sisyphus','meropeP','h-id117-29'],
    ['chiron',null,'philyra','k-id57-12'],
    ['nilus',null,'tethys','h-id107-27'],
    ['deipyle','adrastus',null,'k-id143-5'],
    ['argia','adrastus',null,'k-id143-5'],
    ['diomedes','tydeus','deipyle','t-id79-53'],
    ['eurymede','nisus',null,'h-id118-55'],
    ['erechtheus','hephaestus','gaia','m-id90-32'],
    ['erichthoniusA','hephaestus',null,'k-id41-122@121'],
    ['erichthoniusA',null,'gaia','k-id41-122@124'],
    ['phaethon','apollo',null,'m-id93-73'],
    ['phaethon',null,'clymene','m-id92-3@2'],
    ['nauplius','poseidon',null,'t-id43-133'],
    ['sisyphus',null,'meropeP','t-id78-41'],
    ['achilles','peleus','thetis','k-id82-41 h-id49-108 t-id79-48'],
    ['achilles',null,'thetis','m-id38-51'],
    ['phoenixA','amyntor',null,'t-id79-81'],
    ['peleus','aeacus',null,'k-id77-8 h-id117-72 t-id79-23'],
    ['peleus',null,'endeis','t-id79-23'],
    ['telamon','aeacus',null,'h-id117-99'],
    ['aeacus','zeus','aegina','k-id77-8'],
    ['medusa','phorcys','ceto','m-id24-33'],
    ['medusa','poseidon',null,'h-id115-87'],
    ['tros','dardanus',null,'h-id117-104'],
    ['tros','erichthoniusT',null,'t-id80-44'],
    ['zeus',null,'rhea','k-id6-11 m-id15-149@147 h-id106-21'],
    ['zeus','cronus','rhea','t-id78-13'],
    ['ares','zeus','hera','k-id15-1 h-id103-8 t-id78-3'],
    ['apollo','zeus',null,'k-id11-3@13'],
    ['apollo','zeus','leto','h-id103-7 t-id78-2'],
    ['dionysus','zeus',null,'m-id110-86'],
    ['amphion','zeus','antiopeT','m-id130-2 h-id102-5'],
    ['dionysus','zeus','semele','t-id78-12'],
    ['artemis','zeus','leto','h-id103-9 t-id78-4'],
    ['athena','zeus','metis','h-id103-10 t-id78-5'],
    ['hermes','zeus','maia','h-id103-11 t-id78-8'],
    ['hephaestus','zeus','hera','h-id102-4 t-id78-10'],
    ['thetis','nereus','doris','m-id38-51 t-id78-43'],
    ['patroclus','menoetiusH','polymela','t-id79-72'],
    ['odysseus','laertes','anticlea','t-id79-70'],
    ['telemachus','odysseus','penelope','t-id79-70'],
    ...DATA.tree.versions.map(v=>[DATA.tree.child,DATA.tree.knownParent,v.answer,v.rid]),
    ...['hector','paris','cassandra','helenus','polyxena'].map(id=>[id,'priam','hecuba','t-id80-11']),
    ...['demeter','hades','hera','hestia','poseidon'].map(id=>[id,'cronus','rhea','t-id78-21'])
  ];
  // Type comes from the passage, never from partners alone.
  const pairs=[
    ['брат','брат','protesilaus','iphiclusP','t-id79-57'],
    ['брат','брат','podarcesP','iphiclusP','t-id79-57'],
    ['брат','брат','podarcesP','protesilaus','t-id79-57'],
    ['муж','жена','cadmus','harmonia','t-id79-14'],
    ['муж','жена','pentheus','agave','m-id105-105'],
    ['муж','жена','oedipus','eurygeneia','h-id75-160'],
    ['муж','жена','pylades','electraA','k-id138-57'],
    ['муж','жена','iolaus','megara','k-ch1-14-23'],
    ['муж','жена','asclepius','epione','m-id116-145'],
    ['муж','жена','tartarus','gaia','k-id6-16'],
    ['муж','жена','autolycus','amphithea','t-id79-1'],
    ['жених','невеста','haemon','antigone','h-id75-162'],
    ['возлюбленный','возлюбленная','hermes','aphrodite','m-id74-36'],
    ['возлюбленный','возлюбленная','cephalus','eos','t-note63-1'],
    ['возлюбленный','возлюбленная','cephissus','liriope','m-id157-4'],
    ['муж','жена','tantalus','dioneT','m-id120-15'],
    ['муж','жена','polybus','meropeO','h-id118-39 k-id140-9'],
    ['муж','жена','cyzicus','clite','h-id118-33 k-id61-40'],
    ['муж','жена','scamander','idaea','t-id78-31'],
    ['брат','брат','scamander','simoeis','k-id103-31'],
    ['возлюбленный','возлюбленная','ares','eos','m-id146-95'],
    ['возлюбленный','возлюбленная','poseidon','mestra','m-id114-132'],
    ['муж','жена','theias','cenchreis','m-id154-169'],
    ['муж','жена','gordias','telmessian','m-id175-79'],
    ['муж','жена','creonT','eurydiceT','h-id117-55 k-id144-66'],
    ['муж','жена','pirithous','hippodamiaP','h-id96-13 k-id46-54'],
    ['муж','жена','ceyx','alcyoneC','h-id32-210'],
    ['муж','жена','celeus','metaneira','k-id17-16'],
    ['муж','жена','aeolusWind','aeolusWife','k-id122-32'],
    ['муж','жена','sisyphus','meropeP','h-id117-93'],
    ['муж','жена','chiron','chariclo','k-id57-12'],
    ['муж','жена','prometheus','hesioneO','k-id26-17'],
    ['муж','жена','polynices','deipyle','k-id143-5'],
    ['муж','жена','tydeus','argia','k-id143-5'],
    ['отчим','пасынок','dictys','perseus','h-id117-33'],
    ['дядя','племянник','daedalus','perdix','h-id90-257'],
    ['воспитатель','воспитанник','strophius','orestes','k-id136-17'],
    ['брат','брат','dictys','polydectes','h-id117-33 k-id30-64'],
    ['брат','брат','phineusEgypt','cepheus','h-id117-110'],
    ['брат','брат','phineusEgypt','aegyptus','h-id117-110'],
    ['брат','брат','cepheus','aegyptus','h-id117-110'],
    ['воспитательница','воспитанник','athena','erechtheus','m-id175-73'],
    ['воспитательница','воспитанник','athena','erichthoniusA','k-id41-122@124'],
    ['друг','друг','mentor','odysseus','k-id116-12'],
    ['влюблённый друг','возлюбленный','cycnusP','phaethon','m-id96-115'],
    ['возлюбленный','возлюбленный','cycnusP','phaethon','t-note123-1'],
    ['муж','жена','peleus','thetis','k-id77-10@13 h-id49-108 t-id78-43'],
    ['муж','жена','odysseus','penelope','k-id130-40 t-id79-70'],
    ['муж','жена','zeus','hera','k-id9-49 m-id56-126@125 h-id102-4 t-id78-7'],
    ['муж','жена','hephaestus','aphrodite','t-id78-10'],
    ['муж','жена','priam','hecuba','t-id80-11'],
    ['возлюбленный','возлюбленный','patroclus','achilles','t-id79-72'],
    ['возлюбленный','возлюбленная','ares','aphrodite','t-id78-3'],
    ['брат близнец','сестра близнец','apollo','artemis','h-id103-7 t-id78-2'],
    ['брат','брат','peleus','telamon','k-id77-8 h-id117-72 t-id79-23'],
    ['брат','брат','ares','hephaestus','h-id103-8 t-id78-3']
  ];
  window.pairNote=(a,b)=>a==='cycnusP'&&b==='phaethon'||a==='phaethon'&&b==='cycnusP'
    ?'В «Мифе» Кикн — друг, влюблённый в Фаэтона. В примечании 123 к «Трое» Фрай называет его любовником Фаэтона.'
    :'';
  window.pairEvidence=(a,b,book)=>{
    const result=[];
    for(const [left,right,x,y,refs] of pairs){
      if(!(a===x&&b===y||a===y&&b===x))continue;
      for(const ref of refs.split(' ').map(source)){
        if(book&&ref.b!==book)continue;
        const graph=kinship.graph(ref.b);
        if(graph.has(a)&&graph.has(b))result.push({left:a===x?left:right,right:b===y?right:left,ref});
      }
    }
    return result;
  };
  window.partnerRole=(subject,target,book)=>{
    for(const [left,right,a,b,refs] of pairs){
      if(left!=='муж'&&left!=='возлюбленный'&&right!=='возлюбленный')continue;
      if(book&&!refs.split(' ').some(key=>source(key).b===book))continue;
      if(subject===a&&target===b)return right;
      if(subject===b&&target===a)return left;
    }
    return 'пара';
  };
  const aliases=new Map(Object.entries({
    'фиванского креонта':'creonT','креонта фиванского':'creonT',
    'периклимена из пилоса':'periclymenus','периклимена защитника фив':'periclymenusT',
    'меропы плеяды':'meropeP','меропы коринфской':'meropeO',
    'перибеи матери аякса':'periboeaT','аргоса корабельщика':'argosShip',
    'феникса наставника ахилла':'phoenixA','аякса великого':'ajax','аякса теламонида':'ajax',
    'кикна друга фаэтона':'cycnusP','акида':'acis','эсака':'asacus','эвмея':'eumaeus','дафны':'daphne','силена':'silenus','пенфея':'pentheus','агавы':'agave','пилада':'pylades','афины':'athena','троя':'tros','ахиллеса':'achilles'
  }));
  const synonyms=new Map(Object.entries({
    папа:'отец',мама:'мать',супруг:'муж',супруга:'жена',любовник:'возлюбленный',любовница:'возлюбленная'
  }));
  // Only for the names in the evidence table, after unambiguous resolution.
  function genitive(person){
    const special={daphne:'Дафны',asacus:'Эсака',polydorus:'Полидора',nycteis:'Никтеиды',eumaeus:'Эвмея',pan:'Пана',eos:'Эос',nyx:'Никты',keosKing:'царя Кеоса',lyrnessusKing:'царя Лирнесса',aeolusWife:'жены Эола',
      telmessian:'провидицы из Тельмеса',cecropsI:'Кекропа I',minosII:'Миноса II',
      glaucusS:'Главка Коринфского',creonT:'Креонта Фиванского',tithonus:'Тифона (Титона)'};
    if(special[person.id])return special[person.id];
    if(person.id==='ajax')return 'Аякса Великого';
    if(person.id==='phoenixA')return 'Феникса (наставника Ахилла)';
    const name=person.name.split(' (')[0];
    if(/[оы]$/.test(name))return name;
    if(name.endsWith('й'))return name.slice(0,-1)+'я';
    if(name.endsWith('я')||/[гкх]а$/.test(name))return name.slice(0,-1)+'и';
    if(name.endsWith('а'))return name.slice(0,-1)+'ы';
    return name+'а';
  }
  function source(id){
    const [rid,paragraph]=id.split('@');
    const ref=DATA.sourceLocations[rid];
    if(!paragraph)return ref;
    const p=Number(paragraph);
    return {...ref,p,sectionP:ref.sectionP+p-ref.p};
  }
  return (query,{book,safe,namesOnly})=>{
    if(safe||namesOnly)return [];
    const words=norm(query).replace(/[?,!().-]+/g,' ').replace(/\s+/g,' ').trim().replace(/^кто /,'');
    const match=/^(воспитательница|воспитанник|друг|брат близнец|сестра близнец|отец|папа|мать|мама|родители|сын|дочь|дети|брат|сестра|муж|жена|супруг|супруга|возлюбленный|возлюбленная|любовник|любовница) (.+)$/.exec(words);
    if(!match)return [];
    const [,term,name]=match,role=synonyms.get(term)||term;
    const ids=aliases.has(name)?[aliases.get(name)]:nameSearch.lookup(name);
    const candidates=book?ids?.filter(id=>kinship.graph(book).has(id)):ids;
    if(candidates?.length!==1)return [];
    const target=candidates[0],hits=new Map();
    function add(subject,key,label,sources,alternative=false){
      if(subject!==target||!key||!label)return;
      if(role!==label&&!label.startsWith(role+' ')&&
        !(role==='родители'&&['отец','мать'].includes(label))&&
        !(role==='дети'&&['сын','дочь'].includes(label)))return;
      for(const id of sources.split(' ')){
        const ref=source(id);
        if(book&&ref.b!==book)continue;
        const graph=kinship.graph(ref.b),from=graph.get(subject),to=graph.get(key);
        if(!from||!to)continue;
        if(['отец','мать'].includes(label)&&!alternative&&!from.parents.includes(key))continue;
        if(['сын','дочь'].includes(label)&&!to.parents.includes(subject))continue;
        const detail=(alternative?'Вариант · ':'')+label.replace(' ','-')+' '+genitive(from);
        const hit=hits.get(key)||{type:'person',key,title:to.name,detail,refs:[],books:'',score:20000,
          answer:!alternative&&!['сын','дочь','дети','родители','брат','сестра'].includes(role)};
        if(!hit.books.includes(ref.b)){
          hit.books+=ref.b;
          hit.refs.push(ref);
          hits.set(key,hit);
        }
      }
    }
    for(const [child,father,mother,refs] of parents){
      add(child,father,'отец',refs);
      add(child,mother,'мать',refs);
      if(target===father||target===mother)add(target,child,kinship.term(child,'сын','дочь'),refs);
    }
    for(const [left,right,a,b,refs] of pairs){
      if(left==='влюблённый друг'){
        add(a,b,'друг',refs);
        add(b,a,'друг',refs);
        add(b,a,'возлюбленный',refs);
      }
      add(b,a,left,refs);
      add(a,b,right,refs);
    }
    if(target==='cercyon'&&(!book||book==='h')){
      for(const option of kinship.graph('h').get(target).alt)
        for(const parent of option.parents)add(target,parent,'отец','h-id117-50',true);
    }
    if(target==='aphrodite'){
      add(target,'dione','мать','k-id91-15',true);
      add(target,'zeus','отец','k-id91-15@18',true);
    }
    return [...hits.values()].sort((a,b)=>b.refs.length-a.refs.length);
  };
})();
