// Rebuild both directions from the same scoped set. The full graph stays unchanged.
function peopleForBook(book){
  if(!book)return DATA.people;
  const source=DATA.people.filter(o=>o.refs.some(r=>r.b===book));
  const ids=new Set(source.map(o=>o.id));
  const inside=id=>ids.has(id);
  // The lower ID owns the restriction for both ends of a symmetric edge.
  const cards=new Map(source.map(o=>[o.id,o]));
  function visible(a,b,field){
    if(!inside(b))return false;
    const editions=a<b?cards.get(a)[field]?.[b]:cards.get(b)[field]?.[a];
    return editions===undefined||editions.includes(book);
  }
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
    const parents=(o.parentsByBook?.[book]||o.parents).filter(inside);
    const alt=o.alt.filter(a=>a.scope?.includes(book)&&a.parents.some(inside))
      .map(a=>({parents:a.parents.filter(inside),note:'Вариант происхождения в книге «'+B[book]+'».'}))
      .filter(a=>a.parents.length!==parents.length||a.parents.some(id=>!parents.includes(id)));
    if(book==='k'&&o.id==='endymion')alt.push({parents:['zeus'],note:'Второй вариант в примечании 69 у Куна.'});
    const note=noteForBook(o,noteRef,bookNotes)||o.familyNotes?.find(n=>n.books.includes(book))?.text||o.role;
    const role=book==='k'?({
      eryx:'сын Посейдона',asacus:'сын Приама и Алексирои',medus:'сын Медеи',creusaC:'дочь Креонта, невеста Ясона',
      hesioneO:'океанида, жена Прометея',chariclo:'жена Хирона',philyra:'мать Хирона',
      argosShip:'строитель «Арго», сын Арестора',phineusEgypt:'жених Андромеды',
      oeagrus:'речной бог, отец Орфея',cephalus:'охотник, муж Прокриды',
      lachesis:'вынимает жребий',atropos:'ведёт свиток судьбы',periphetes:'великан с железной палицей'
    }[o.id]??o.role):book==='t'?({
      periboeaT:'возможная мать Аякса',deipyle:'мать Диомеда',adonis:'сын Кинира и Мирры'
    }[o.id]??o.role):o.role;
    const name=book==='t'?({argosDog:'Аргос (пёс)',protesilaus:'Протесилай (Иолай)'}[o.id]??o.name):o.name;
    return {...o,name,role,parents,alt,refs,note,kids:[],altKids:[],fryBooks:[book],books:[book],
      familyNotes:o.familyNotes?.filter(n=>n.books.includes(book)),
      partners:o.partners.filter(id=>visible(o.id,id,'partnerBooks')),
      related:o.related.filter(([id])=>visible(o.id,id,'relatedBooks')),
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
