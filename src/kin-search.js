'use strict';

// A card's presence in a book is not evidence for every edge of its family
// tree. These passages support specific relationships in both directions.
window.kinSearch=(()=>{
  // An explicit paragraph after @ belongs to the same section as the rid.
  const parents=[
    // Child, father, mother, sources. A missing side has no claim here.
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
    ['воспитательница','воспитанник','athena','erechtheus','m-id175-73'],
    ['воспитательница','воспитанник','athena','erichthoniusA','k-id41-122@124'],
    ['друг','друг','mentor','odysseus','k-id116-12'],
    ['влюблённый друг','возлюбленный','cycnusP','phaethon','m-id96-115'],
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
    'феникса наставника ахилла':'phoenixA','аякса великого':'ajax','аякса теламонида':'ajax',
    'афины':'athena','троя':'tros','ахиллеса':'achilles'
  }));
  const synonyms=new Map(Object.entries({
    папа:'отец',мама:'мать',супруг:'муж',супруга:'жена',любовник:'возлюбленный',любовница:'возлюбленная'
  }));
  // Only for the names in the evidence table, after unambiguous resolution.
  function genitive(person){
    if(person.id==='ajax')return 'Аякса Великого';
    if(person.id==='phoenixA')return 'Феникса (наставника Ахилла)';
    const name=person.name.split(' (')[0];
    if(name.endsWith('о'))return name;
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
    return [...hits.values()].sort((a,b)=>b.refs.length-a.refs.length);
  };
})();
