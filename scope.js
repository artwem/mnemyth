// Rebuild both directions from the same scoped set. The full graph stays unchanged.
function peopleForBook(book){
  if(!book)return DATA.people;
  const source=DATA.people.filter(o=>o.refs.some(r=>r.b===book));
  const ids=new Set(source.map(o=>o.id));
  const inside=id=>ids.has(id);
  const variants={
    k:{orpheus:['oeagrus','calliope'],eros1:['chaos'],eros2:['aphrodite'],
      harmonia:['ares','aphrodite'],prometheus:['iapetus','themis'],hesperides:['atlas'],
      bellerophon:['glaucusS'],antiopeT:['asopus'],periphetes:['hephaestus'],
      charon:[],laertes:[],moirai:[],clotho:[],lachesis:[],atropos:[],
      hypnos:['nyx'],thanatos:['nyx'],eris:['nyx'],nemesis:['nyx']},
    h:{ajax:['telamon','periboeaT'],medusa:['poseidon'],tros:['dardanus']},
    t:Object.fromEntries(['moirai','clotho','lachesis','atropos','moros'].map(id=>[id,['erebus','nyx']]))
  };
  const notes={
    k:{thanatos:'У Куна Танат олицетворяет смерть и назван сыном Ночи.',
      harmonia:'Кун называет жену Кадма дочерью Ареса и Афродиты.',
      prometheus:'Сын Япета и Фемиды. Передал Ио пророчество своей матери.',
      hesperides:'Дочери Атласа, хранительницы сада с золотыми яблоками.',
      bellerophon:'Сын Главка и внук Сизифа. Победил Химеру, оседлав Пегаса.',
      antiopeT:'Дочь Асопа, мать Зета и Амфиона.',
      periphetes:'Сын Гефеста. Тесей забрал его железную палицу.',
      moirai:'Богини судьбы. Их решения обязательны даже для Зевса.',
      clotho:'Прядёт нить, определяя срок жизни человека.',
      lachesis:'Не глядя вынимает жребий для человека.',
      atropos:'Записывает в свиток судьбу, назначенную её сёстрами.',
      teucer:'Сын Теламона и брат Аякса Великого.',oeagrus:'Вместе с Каллиопой назван родителем Орфея.',
      orpheus:'Сын речного бога Эагра и музы Каллиопы. Спустился к Аиду за Эвридикой.',
      eros1:'В рассказе о начале мира Эрос возникает из Хаоса.',eros2:'В рассказе об Афродите Эрот — её сын и посланник.',
      gaia:'Земля, возникшая из Хаоса.',nyx:'Ночь. В рассказе о начале мира Кун называет её Нюктой.',
      tethys:'В рассказе о происхождении мира супругу Океана Кун называет Фетидой.'},
    h:{ajax:'В статье о Теламоне матерью Аякса названа Перибея.',medusa:'В статье о Медузе её отцом назван Посейдон.',tros:'В указателе Трой назван сыном Дардана.',hippolytus:'Сын Тесея и амазонки Антиопы.'},
    t:{ajax:'Сын Теламона и Главки, дочери Кихрея.',tros:'Трой назван сыном Эрихтония.',moros:'В списке персонажей Морос — сын Никты и Эреба.',hippolytus:'Мать Ипполита — Антиопа или Ипполита.',meleager:'Возможный отец Мелеагра — Арес.'}
  };
  const scoped=source.map(o=>{
    const refs=o.refs.filter(r=>r.b===book);
    const parents=(variants[book]?.[o.id]||o.parents).filter(inside);
    const alt=o.alt.filter(a=>a.scope?.includes(book)&&a.parents.some(inside))
      .map(a=>({parents:a.parents.filter(inside),note:'Вариант происхождения в книге «'+B[book]+'».'}))
      .filter(a=>a.parents.length!==parents.length||a.parents.some(id=>!parents.includes(id)));
    const note=notes[book]?.[o.id]??o.note.split(/(?<=[.!?])\s+/).filter(sentence=>{
      if(book==='k'&&/Фра[яйею]/.test(sentence))return false;
      if(/«(?:Миф|Геро|Тро)/.test(sentence)&&!sentence.includes('«'+B[book].slice(0,3)))return false;
      for(const [word] of sentence.matchAll(namePattern)){
        if(/^[А-ЯЁ]/.test(word)&&!DATA.readerForms[norm(word)].some(inside))return false;
      }
      return true;
    }).join(' ');
    const role=book==='k'?({
      oeagrus:'речной бог, отец Орфея',cephalus:'охотник, муж Прокриды',
      lachesis:'вынимает жребий',atropos:'ведёт свиток судьбы',periphetes:'великан с железной палицей'
    }[o.id]??o.role):o.role;
    return {...o,role,parents,alt,refs,note,kids:[],altKids:[],fryBooks:[book],books:[book],
      partners:o.partners.filter(inside),related:o.related.filter(([id])=>inside(id)),
      nameForms:o.nameForms.filter(a=>a.b===book),nameNote:'',fryNote:'',
      fryCheck:(book==='k'||o.fryCheck==='parents')&&parents.length&&refs.some(r=>/родство|статья/.test(r.type))?'parents':''};
  });
  const byId=new Map(scoped.map(o=>[o.id,o]));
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
  for(const key of ['group','jump']){
    const select=$(key);
    select.options.length=1;
    for(const [id,title] of groups)select.add(new Option(title,id));
  }
  if(!D[selected])selected=D.zeus?'zeus':L[0].id;
  branch=groups[0][0];mode='family';
  $('idxbook').value=bookScope;
  $('idxbook').disabled=!!bookScope;
  $('idxq').value='';
  for(const id of ['overviewcontent','branchcontent','branchmenu','personaltree','idxout','out','v-study','v-favorites','suggest'])$(id).replaceChildren();
  $('meta').textContent=L.length+' персонажей и групп · '+(B[bookScope]||'Мифы / Герои / Троя / Кун');
  resetFilters();
  if(!D[initial]&&location.hash)history.replaceState(null,'',location.pathname+location.search);
  show(tab);
}
