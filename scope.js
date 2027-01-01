// Rebuild both directions from the same scoped set. The full graph stays unchanged.
function peopleForBook(book){
  if(!book)return DATA.people;
  const source=DATA.people.filter(o=>o.refs.some(r=>r.b===book));
  const ids=new Set(source.map(o=>o.id));
  const inside=id=>ids.has(id);
  // Keep edition-specific relationships symmetric, even when both names occur elsewhere.
  const pairBooks={
    'agave:echion':'h', 'meropeP:sisyphus':'h', 'hesioneO:prometheus':'k',
    'achilles:patroclus':'t', 'amphion:hermes':'m', 'admetus:apollo':'hm',
    'abder:heracles':'h', 'heracles:hylas':'h', 'heracles:iolaus':'h',
    'heracles:hippolyta':'h', 'pelops:poseidon':'mt', 'aethra:poseidon':'t'
  };
  const variants={
    m:{erechtheus:['hephaestus','gaia']},
    k:{nauplius:[],orpheus:['oeagrus','calliope'],eros1:['chaos'],eros2:['aphrodite'],
      harmonia:['ares','aphrodite'],prometheus:['iapetus','themis'],hesperides:['atlas'],
      bellerophon:['glaucusS'],antiopeT:['asopus'],periphetes:['hephaestus'],
      charon:[],laertes:[],moirai:[],clotho:[],lachesis:[],atropos:[],
      hypnos:['nyx'],thanatos:['nyx'],eris:['nyx'],nemesis:['nyx'],
      sisyphus:['aeolusWind'],athamas:['aeolusWind']},
    h:{ajax:['telamon','periboeaT'],medusa:['poseidon'],tros:['dardanus']},
    t:{sisyphus:['meropeP'],protesilaus:[],...Object.fromEntries(['moirai','clotho','lachesis','atropos','moros'].map(id=>[id,['erebus','nyx']]))}
  };
  // A scene belongs to its edition, even if everyone in it appears elsewhere.
  function noteForBook(o,noteRef,bookNotes){
    const scene=bookNotes?.find(n=>n.b===book);
    if(scene)return scene.note;
    if(noteRef)return noteRef.b===book?o.note:'';
    // Shared notes without an edition keep the sentence-level name filter.
    return o.note.split(/(?<=[.!?])\s+/).filter(sentence=>{
      if(book==='k'&&/Фра[яйею]/.test(sentence))return false;
      if(/«(?:Миф|Геро|Тро)/.test(sentence)&&!sentence.includes('«'+B[book].slice(0,3)))return false;
      for(const {ids} of referenceNames.matches(sentence)){
        if(!ids.some(inside))return false;
      }
      return true;
    }).join(' ');
  }
  const scoped=source.map(({noteRef,bookNotes,...o})=>{
    const refs=o.refs.filter(r=>r.b===book);
    const parents=(variants[book]?.[o.id]||o.parents).filter(inside);
    const alt=o.alt.filter(a=>a.scope?.includes(book)&&a.parents.some(inside))
      .map(a=>({parents:a.parents.filter(inside),note:'Вариант происхождения в книге «'+B[book]+'».'}))
      .filter(a=>a.parents.length!==parents.length||a.parents.some(id=>!parents.includes(id)));
    const note=noteForBook(o,noteRef,bookNotes);
    const role=book==='k'?({
      oeagrus:'речной бог, отец Орфея',cephalus:'охотник, муж Прокриды',
      lachesis:'вынимает жребий',atropos:'ведёт свиток судьбы',periphetes:'великан с железной палицей'
    }[o.id]??o.role):o.role;
    const name=book==='t'?({argosDog:'Аргос (пёс)',protesilaus:'Протесилай (Иолай)'}[o.id]??o.name):o.name;
    return {...o,name,role,parents,alt,refs,note,kids:[],altKids:[],fryBooks:[book],books:[book],
      partners:o.partners.filter(id=>{
        const editions=pairBooks[[o.id,id].sort().join(':')];
        return inside(id)&&(!editions||editions.includes(book));
      }),related:o.related.filter(([id])=>inside(id)&&
        (book==='m'||[o.id,id].sort().join(':')!=='athena:erechtheus')),
      nameForms:o.nameForms.filter(a=>a.b===book),nameNote:'',fryNote:'',
      fryCheck:(book==='k'||o.fryCheck==='parents')&&parents.length&&refs.some(r=>/родство|статья/.test(r.type))?'parents':''};
  });
  const byId=new Map(scoped.map(o=>[o.id,o]));
  if(book==='t'){
    byId.get('protesilaus').related.push(['iphiclusP','брат']);
    byId.get('iphiclusP').related.push(['protesilaus','брат']);
  }
  for(const o of scoped){
    for(const id of o.parents)byId.get(id).kids.push(o.id);
    for(const id of new Set(o.alt.flatMap(a=>a.parents)))byId.get(id).altKids.push(o.id);
  }
  return scoped;
}

function applyScope(book){
  bookScope=Object.hasOwn(B,book)?book:'';
  $('book').value=bookScope;
  L=peopleForBook(bookScope);
  D=Object.fromEntries(L.map(o=>[o.id,o]));
  groups=Object.entries(G).filter(([id])=>L.some(o=>o.group===id));
  bygroup=Object.fromEntries(groups.map(([id])=>[id,L.filter(o=>o.group===id)]));
  const select=$('group');
  select.options.length=1;
  for(const [id,title] of groups)select.add(new Option(title,id));
  if(!D[selected])selected=D.zeus?'zeus':L[0].id;
  branch=groups[0][0];mode='family';
  $('idxbook').value=bookScope;
  $('idxbook').disabled=!!bookScope;
  $('idxq').value='';
  for(const id of ['overviewcontent','branchRoots','branchmenu','personaltree','idxout','out','v-study','v-favorites','suggest'])$(id).replaceChildren();
  $('meta').textContent=L.length+' персонажей и групп · '+(B[bookScope]||'Мифы / Герои / Троя / Кун');
  resetFilters();
  if(!D[initial]&&location.hash)history.replaceState(null,'',location.pathname+location.search);
  show(tab);
}
