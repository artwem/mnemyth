'use strict';

const atlasSearch=(()=>{
  const words=text=>norm(text).match(/[а-яa-z0-9]+/g)||[];
  // A small local vocabulary supplements inflections that change the stem.
  const concepts=new Map();
  for(const group of [
    'камень камн валун глыб', 'гор склон вершин холм', 'орел орл',
    'наказан наказанн наказани кар пытк мук', 'огонь огн плам пламя',
    'подземн загробн', 'море мор океан', 'битв сражени бой боя',
    'молни гром', 'крыл крылья', 'отец отц пап', 'мат мать матер мам',
    'дет ребенок ребенк чад', 'супруг муж', 'жена жен'
  ]){
    const stems=group.split(' ');
    for(const stem of stems)concepts.set(stem,stems[0]);
  }
  function root(word){
    if(concepts.has(word))return word;
    const stem=word.replace(/(иями|ями|ами|ого|ему|ому|ыми|ими|ая|яя|ое|ее|ие|ые|ый|ий|ой|ую|юю|ом|ем|ах|ях|ов|ев|ам|ям|ей|ью|ой|а|я|у|ю|ы|и|е|о|ь)$/,'');
    return stem.length>=3?stem:word;
  }
  function token(word){
    const base=root(word);
    return concepts.get(base)||base;
  }
  const tokens=text=>new Set(words(text).map(token));
  function emphasize(node,query){
    const terms=tokens(query);
    const parts=node.textContent.split(/([а-яёa-z0-9]+)/ig);
    node.replaceChildren(...parts.map((word,i)=>{
      if(i%2===0||!terms.has(token(norm(word))))return word;
      const mark=document.createElement('mark');
      mark.textContent=word;
      return mark;
    }));
  }
  function build({people,facts,book,safe,done}){
    const read=new Set(done);
    const allowed=x=>availableStory(x,book,done,safe)&&(!safe||x.chapters?.length);
    const visible=facts.filter(allowed);
    const known=new Set(visible.flatMap(x=>x.people));
    const persons=new Map(),index=new Map();
    function add(row,terms){
      for(const term of terms){
        if(!index.has(term))index.set(term,new Set());
        index.get(term).add(row);
      }
    }
    const forms=new Map();
    for(const [form,ids] of Object.entries(DATA.readerForms)){
      for(const id of ids){
        if(!forms.has(id))forms.set(id,[]);
        forms.get(id).push(form);
      }
    }
    for(const p of people){
      if(safe&&!known.has(p.id)&&!p.refs.some(r=>read.has(chapterKey(r.b,r.f,r.anchor))))continue;
      const names=[p.name,...(forms.get(p.id)||[])];
      if(!safe)names.push(p.roman,p.alias,...p.nameForms.map(f=>f.name));
      const nameTerms=tokens(names.join(' '));
      const role=safe?'':p.role,note=safe?'':p.note;
      const row={type:'person',key:p.id,title:p.name,names:names.filter(Boolean).map(norm),
        nameTerms,role,note,roleTerms:tokens(role)};
      persons.set(p.id,row);
      add(row,new Set([...nameTerms,...row.roleTerms,...tokens(note)]));
    }
    for(const f of visible){
      const participants=f.people.map(id=>persons.get(id)).filter(Boolean);
      const textTerms=tokens(f.title+' '+f.fact);
      add({type:'fact',key:f.key,title:f.title,text:f.fact,book:f.book,participants,textTerms},
        new Set([...textTerms,...participants.flatMap(p=>[...p.nameTerms,...p.roleTerms])]));
    }
    function find(query){
      const terms=[...tokens(query)],raw=norm(query);
      if(!terms.length)return [];
      const roots=words(query).map(root);
      const sets=terms.map(t=>index.get(t)||new Set()).sort((a,b)=>a.size-b.size);
      const hits=new Map();
      function keep(hit){
        const id=hit.type+':'+hit.key;
        if(!hits.has(id)||hits.get(id).score<hit.score)hits.set(id,hit);
      }
      for(const row of sets[0]){
        if(!sets.every(set=>set.has(row)))continue;
        if(row.type==='person'){
          const byName=terms.every(t=>row.nameTerms.has(t));
          const byRole=terms.every(t=>row.nameTerms.has(t)||row.roleTerms.has(t));
          const score=norm(row.title)===raw?100:row.names.includes(raw)?95:byName?85:byRole?70:60;
          const detail=byRole?row.role:[row.role,'Описание · '+row.note].filter(Boolean).join(' · ');
          keep({...row,score,detail});
        }else{
          const direct=terms.filter(t=>row.textTerms.has(t)).length;
          if(!direct&&!terms.every(t=>row.participants.some(p=>p.nameTerms.has(t))))continue;
          const exact=new Set(words(row.title+' '+row.text).map(root));
          const relevance=direct+roots.filter(r=>exact.has(r)).length/roots.length;
          const names=row.participants.map(p=>p.title).join(', ');
          if(terms.every(t=>row.textTerms.has(t)||row.participants.some(p=>p.nameTerms.has(t))))keep({...row,score:relevance,detail:names+' · '+row.text});
          if(!direct)continue;
          for(const [i,p] of row.participants.entries()){
            if(!terms.every(t=>row.textTerms.has(t)||p.nameTerms.has(t)||p.roleTerms.has(t)))continue;
            const role=direct<terms.length&&p.role?p.role+' · ':'';
            keep({...p,score:40+relevance/terms.length*8-i/10,detail:role+'В факте «'+row.title+'» · '+row.text});
          }
        }
      }
      // Prefix suggestions only use names admitted to the current index.
      for(const p of persons.values())if(p.names.some(name=>name.startsWith(raw)))
        keep({...p,score:75,detail:p.role});
      return [...hits.values()].sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title,'ru'));
    }
    return {find};
  }
  return {build,emphasize};
})();
