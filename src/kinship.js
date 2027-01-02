'use strict';

const kinship=(()=>{
  // Walk only towards parents. A shared child does not prove common ancestry.
  function ancestors(start,people){
    const paths=new Map([[start,[start]]]);
    for(const [id,path] of paths){
      for(const parent of people.get(id).parents){
        if(!people.has(parent)||paths.has(parent))continue;
        paths.set(parent,[...path,parent]);
      }
    }
    return paths;
  }
  function paths(people,a,b){
    if(!people.has(a)||!people.has(b)||a===b)return [];
    const left=ancestors(a,people),right=ancestors(b,people);
    const routes=[];
    for(const [ancestor,up] of left){
      const other=right.get(ancestor);
      if(!other)continue;
      const ids=up.concat(other.slice(0,-1).reverse());
      routes.push({ids,up:up.length-1,down:other.length-1});
    }
    const shortest=Math.min(...routes.map(r=>r.ids.length));
    return routes.filter(r=>r.ids.length===shortest);
  }
  function path(people,a,b){
    return paths(people,a,b)[0]||null;
  }
  const versions=new Map();
  function graph(book){
    if(!versions.has(book))versions.set(book,new Map(peopleForBook(book).map(p=>[p.id,p])));
    return versions.get(book);
  }
  // A person's name is not a reliable way to choose a Russian kinship term.
  // Leave groups and unclassified entries neutral.
  const female=new Set(`chimera sphinx gaia nyx nemesis tethys phoebe theia rhea themis mnemosyne aphrodite metis styx clymene selene eos leto
    asteria amphitrite hestia demeter hera maia semele athena artemis persephone hebe eileithyia harmonia
    hemera eris apate philotes clotho lachesis atropos alecto tisiphone megaera ceto eurybia doris thetis
    galatea symaethis pleione alcyone celeano electraP meropeP sterope taygete perseis circe pasiphae hecate
    nike bia iris electraO medusa stheno euryale callirhoe echidna scylla charybdis peitho eurynome aglaia
    euphrosyne thaliaC calliope clio euterpe thaliaM melpomene terpsichore erato polyhymnia urania eunomia
    dike eirene psyche hedone pandora pyrrha orseis creusaA endeis psamathe aegina metope philyra nepheleIx io
    memphis libya telephassa hypermnestra danae cassiopeia andromeda gorgophone alcmene nicippe megara
    deianira iole hippolyta otrera penthesilea antiopeA cyrene creusaN enarete eurymede stheneboea philonoe
    laodamiaB tyro alcimede clymeneM chloris alcestis nephele helle idyia medea chalciope oreithyia atalanta
    althaea periboeaO deipyle argia europa ino autonoe agave jocasta antigone ismene antiopeT ariadne phaedra
    naucrate praxithea aethra dia scyllaN dioneT niobe hippodamia axioche aerope pelopia leda helen
    clytemnestra hermione iphigenia electraA chrysothemis idaea batea cleopatraT hesione hecuba cassandra
    polyxena creusaT andromache oenone theano deidamia chione anticlea penelope periboeaN laodamiaP liriope
    daphne galateaP coronis hygieia panacea epione thalassa harmoniaN salamisN glauce polymela eriope
    callirhoeT theophane chryseis cressida tecmesa antigoneP polydoraP admeta laonome molione auge astyocha
    arete historis creusaC meliaIo myceneIo chariclo clymeneA themisto arisbe nausicaa eriphyle procris procne
    philomela periboeaT eurydiceT hippodamiaP clymeneN mestra alcyoneC myrrha cenchreis herse
    eidothea metaneira telmessian aeolusWife arachne hesioneO clite dione symaethis lavriona briseis`.split(/\s+/));
  const male=new Set(`busiris asacus endymion silenus cercyon tartarus erebus eros1 uranus pontus hypnos thanatos nereus oceanus coeus crius hyperion iapetus cronus
    helios atlas prometheus epimetheus menoetius hades poseidon zeus apollo hermes dionysus ares hephaestus
    triton phobos deimos eros2 aether charon moros morpheus geras brontes steropes arges briareus cottus gyes
    thaumas phorcys acis faunus aeetes persesSun phaethon astraeus pallasT persesT kratos zelus boreas
    zephyrus notus eurus eosphorus chrysaor geryon typhon argusPan pan priapus deucalion hellen aeolus dorus
    xuthus ion achaeus asopus aeacus peleus telamon phocus chiron ixion phlegyas centaurus pholus silenus
    inachus epaphus belus agenor danaus aegyptus lynceusD abas acrisius proetus perseus cepheus persesP
    alcaeus electryon sthenelusP amphitryon heracles iphicles iolaus eurystheus creonT hyllus eurytus
    alexiares anicetus augeas diomedesT hypseus peneus aristaeus actaeon sisyphus glaucusS bellerophon iobates
    hippolochus glaucusT sarpedonT orpheus linus cretheus salmoneus aeson phylacus jason pelias neleus nestor
    antiochus periclymenus acastus pheres admetus eumelus athamas phrixus absyrtus argusA mermerus pheresJ
    medus zetes calais tiphys poeas philoctetes schoeneus hippomenes megareus parthenopaeus oeneus thestius
    meleager tydeus diomedes adrastus cadmus phoenix cilix polydorus melicertes learchus echion pentheus
    labdacus laius menoeceus oedipus eteocles polynices thersander haemon tiresias amphion zethus minos
    rhadamanthus sarpedonC androgeus deucalionC idomeneus glaucusM minotaur daedalus icarus erichthoniusA
    pandionA erechtheus cecrops pandionB aegeus pittheus theseus hippolytus acamas demophon pirithous nisus
    tantalus pelops oenomaus atreus thyestes chrysippus catreus aegisthus agamemnon menelaus tyndareus oebalus
    castor pollux orestes scamander simoeis teucerK dardanus ilusOld idaeus erichthoniusT tros ilus assaracus
    ganymede capys anchises aeneas laomedon priam dymas hector paris helenus deiphobus polites troilus
    polydorusT ascanius eetion astyanax antenor acamasT agenorT pandarus tithonus memnon emathion achilles
    patroclus menoetiusH actorH lycomedes neoptolemus molossus ajax teucer ajaxL oileus laertes arcesius
    autolycus odysseus icarius telemachus calchas sinon epeius protesilaus iphiclusP palamedes nauplius
    narcissus cephissus pygmalion asclepius machaon podalirius cephalus cychreus hymenaeus idmon chryses
    laocoon eurysaces phoenixA polyphemus polyphemusLap alcinous antaeus orion telephus amphiaraus alcmaeon
    triptolemus idmonDyer periclymenusT strophius theias oeax keosKing lamus migdalion midas gordias
    nilus phobetor phantasus pylades adonis cinyras proteus cyparissus erysichthon ceyx celeus dictys polydectes
    phineusEgypt perdix cecropsI aeolusWind merops althaemenes amphilochus aegialeus promachusT
    hippomedon polydorusH menestheus euryalusT euryalusP laodamasT laodamasP simoeis arestorShip argosShip
    cyzicus polybus lyrnessusKing`.split(/\s+/));
  for(const person of DATA.people){
    if(person.gender==='m')male.add(person.id);
    if(person.gender==='f')female.add(person.id);
  }
  const term=(id,m,f,neutral)=>male.has(id)?m:female.has(id)?f:neutral;
  function siblings(o){
    if(o.k==='g')return [];
    const found=new Map();
    // A named brother need not have either parent recorded.
    for(const [id,label] of o.related)if(label==='брат'||label==='сестра')found.set(id,[]);
    // Both links to the common parent must exist in the same edition.
    for(const book of bookScope?[bookScope]:Object.keys(B)){
      const people=graph(book),person=people.get(o.id);
      if(!person)continue;
      for(const parent of person.parents){
        if(!o.parents.includes(parent))continue;
        for(const id of people.get(parent).kids){
          const other=D[id];
          if(!other||id===o.id||other.k==='g'||!other.parents.includes(parent)||
            o.parents.includes(id)||o.kids.includes(id))continue;
          const common=person.parents.filter(p=>o.parents.includes(p)&&other.parents.includes(p)&&people.get(id).parents.includes(p));
          if(!found.has(id)||found.get(id).length<common.length)found.set(id,common);
        }
      }
    }
    return [...found].map(([id,common])=>{
      const role=term(id,'брат','сестра','брат или сестра');
      const via=common.length===1?term(common[0],' по отцу',' по матери',''):'';
      return {id,label:role+via,rank:(D[id].role===o.role?4:0)+common.length};
    }).sort((a,b)=>b.rank-a.rank);
  }
  function explain(route){
    const {ids,up,down}=route,a=ids[0],b=ids.at(-1),parent=ids[up];
    const name=id=>D[id].name;
    if(!up||!down){
      const child=up?a:b,depth=up+down;
      const older=depth===1?term(parent,'отец','мать','родитель'):
        depth===2?term(parent,'дедушка','бабушка','предок'):'предок';
      const younger=depth===1?(D[child].k==='g'?'дети':term(child,'сын','дочь','ребёнок')):
        depth===2?term(child,'внук','внучка','потомок'):'потомок';
      return name(parent)+' — '+older+', '+name(child)+' — '+younger+'.';
    }
    const ancestor='Общий предок — '+name(parent)+'.';
    if(up===down&&up<=3){
      const title=male.has(a)&&male.has(b)?'братья':female.has(a)&&female.has(b)?'сёстры':
        (female.has(a)&&male.has(b)||male.has(a)&&female.has(b))?'брат и сестра':'братья или сёстры';
      const label=(up===2?'двоюродные ':up===3?'троюродные ':'')+title;
      const via=route.half?term(parent,' по отцу',' по матери',''):'';
      return label[0].toUpperCase()+label.slice(1)+via+'. '+(up===1?
        (route.common.length===2?'Общие родители — '+route.common.map(name).join(' и ')+'.':
          'Общий родитель — '+name(parent)+'.'):ancestor);
    }
    if(Math.min(up,down)===1&&Math.max(up,down)===2){
      const elder=up===1?a:b,younger=up===1?b:a;
      if((male.has(elder)||female.has(elder))&&(male.has(younger)||female.has(younger)))
        return name(elder)+' — '+term(elder,'дядя','тётя')+', '+name(younger)+' — '+term(younger,'племянник','племянница')+'. '+ancestor;
    }
    return ancestor;
  }

  // Distinguish an explicit link from merely appearing in the same episode.
  function otherPaths(people,a,b,relations){
    const edges=new Map([...people.keys()].map(id=>[id,[]]));
    function add(from,to,kind,label,ref){
      if(from===to||!edges.has(from)||!edges.has(to))return;
      const edge={from,to,kind,label,ref};
      for(const id of [from,to])edges.get(id).push(edge);
    }
    for(const o of people.values()){
      for(const id of o.partners)if(o.id<id||!people.get(id).partners.includes(o.id))
        add(o.id,id,'pair','Супруги или возлюбленные');
      for(const [id,label] of o.related){
        if(label==='воспитанник'&&people.get(id).related.some(([to,role])=>to===o.id&&role==='воспитательница'))continue;
        if(label==='друг'&&id<o.id&&people.get(id).related.some(([to,role])=>to===o.id&&role===label))continue;
        if(label.startsWith('связанный персонаж: ')&&people.get(id).related.some(([to])=>to===o.id))continue;
        add(o.id,id,'related',label.replace('связанный персонаж: ',''));
      }
      for(const id of o.parents)add(id,o.id,'family','Родитель и ребёнок');
    }
    for(const r of relations)add(r.subject,r.object,'event',r.text,r.ref);
    const queue=[{ids:[a],steps:[]}],seen=new Set(),found=[];
    let shortest=Infinity;
    for(const {ids,steps} of queue){
      if(ids.length>shortest)break;
      const last=ids.at(-1);
      for(const edge of edges.get(last)){
        const next=edge.from===last?edge.to:edge.from;
        if(ids.includes(next))continue;
        const route={ids:[...ids,next],steps:[...steps,edge]};
        const mixed=route.steps.some(s=>s.kind!=='family');
        const key=next+':'+mixed;
        if(next===b){
          if(mixed){
            shortest=ids.length;
            found.push(route);
          }
        }else if(!seen.has(key)){
          seen.add(key);queue.push(route);
        }
      }
    }
    return found;
  }
  function connections(a,b,index){
    const blood=new Map(),other=new Map(),shared=[],relations=new Map();
    for(const e of index.byId.values())for(const v of e.versions){
      if(!relations.has(v.book))relations.set(v.book,[]);
      relations.get(v.book).push(...v.relations);
      if(v.people.includes(a)&&v.people.includes(b))shared.push({e,v});
    }
    function collect(map,route,book){
      const key=JSON.stringify(route);
      if(!map.has(key))map.set(key,{...route,books:[]});
      map.get(key).books.push(book);
    }
    for(const book of bookScope?[bookScope]:Object.keys(B)){
      const people=graph(book);
      if(!people.has(a)||!people.has(b))continue;
      const routes=paths(people,a,b);
      for(const route of routes){
        const {up,down,ids}=route;
        const pa=people.get(a).parents,pb=people.get(b).parents;
        route.common=pa.filter(id=>pb.includes(id));
        route.half=route.common.length===1&&pa.length===2&&pb.length===2;
        route.context=[];
        if(ids.length===2){
          const child=up?a:b;
          route.context=people.get(child).parents.filter(id=>id!==ids[up]);
        }else if(up===1&&down===1){
          route.context=route.common.length>1?route.common.slice(1):
            [pa.find(id=>id!==ids[1]),pb.find(id=>id!==ids[1])];
        }
        collect(blood,route,book);
        if(up===1&&down===1)break;
      }
      for(const found of otherPaths(people,a,b,relations.get(book)||[])){
        // Avoid long detours when a shorter family connection exists.
        if(!routes.length||found.ids.length<=Math.max(3,routes[0].ids.length))collect(other,found,book);
      }
    }
    return {blood:[...blood.values()],other:[...other.values()].sort((a,b)=>a.ids.length-b.ids.length),shared};
  }
  // Generations relative to the selected group. Leave cycles unnumbered.
  function generations(members){
    const waiting=new Set(members.map(o=>o.id)),rows=[];
    while(waiting.size){
      const next=members.filter(o=>waiting.has(o.id)&&!o.parents.some(id=>waiting.has(id)));
      if(!next.length)break;
      rows.push(next);
      for(const o of next)waiting.delete(o.id);
    }
    return rows;
  }
  function questions(){
    const {key,child,knownParent,distractors,versions,question}=DATA.tree;
    return versions.map(({book,rid,answer})=>{
      const ref=DATA.sourceLocations[rid],people=graph(book);
      const name=id=>people.get(id).name.split(' (')[0];
      const choices=[answer,...distractors].map(name);
      return {key:key+':'+book,kind:'tree',book,ref,
        mask:nameMask(choices[0]),
        hints:book==='h'?['Вспомни семью саламинского царя.','У Тевкра другая мать. Различи двух женщин в доме Теламона.']:
          ['Вспомни статью о саламинском царевиче.','Её имя отличается одной буквой от имени Главк, которое тоже встречается в статье.'],
        chapters:[chapterKey(book,ref.f,ref.anchor)],people:[child,knownParent,answer],
        episode:key,level:2,topic:'Восстановить древо',question:'«'+B[book]+'». '+question,
        child:name(child),known:name(knownParent),choices,
        why:'«'+B[book]+'» · '+name(knownParent)+' и '+name(answer)+' → '+name(child)+'. '+
          (book==='h'?'У Теламона два сына от разных жён. Гесиона родила Тевкра.':'Именно эту пару Фрай называет в статье об Аяксе. Тевкр — его брат по отцу.')};
    });
  }
  return {path,graph,connections,explain,generations,questions,term,siblings};
})();
