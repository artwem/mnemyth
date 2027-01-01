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
    const base=root(nameSearch.token(word));
    return concepts.get(base)||base;
  }
  const tokens=(text,normalize=token)=>new Set(words(text).map(normalize));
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
  function build({episodes,people,facts,questions=[],book,safe,done,namesOnly}){
    const read=new Set(done);
    const allowed=x=>(!book||x.book===book)&&(!safe||x.chapters?.length&&x.chapters.every(k=>read.has(k)));
    const visible=facts.filter(allowed);
    const known=safe?new Set(visible.flatMap(x=>x.people)):null;
    // Keep the vocabulary local to this build, independent of user queries.
    const vocabulary=new Map();
    function normalize(word){
      let term=vocabulary.get(word);
      if(term===undefined)vocabulary.set(word,term=token(word));
      return term;
    }
    const termsFor=text=>tokens(text,normalize);
    const factTerms=new Map();
    if(!namesOnly)for(const f of visible)factTerms.set(f.key,termsFor(f.title+' '+f.fact));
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
      if(safe&&!known.has(p.id)&&!p.refs.some(r=>(!book||r.b===book)&&read.has(chapterKey(r.b,r.f,r.anchor))))continue;
      const title=safe||namesOnly?p.name.split(' (')[0]:p.name;
      const names=[title,...(safe?[]:forms.get(p.id)||[])];
      if(!safe&&!namesOnly)names.push(p.roman,p.alias,...p.nameForms.map(f=>f.name));
      const nameTerms=termsFor(names.join(' '));
      const role=safe||namesOnly?'':p.role,note=safe||namesOnly?'':p.note;
      const row={type:'person',key:p.id,title,names:names.filter(Boolean).map(norm),
        nameTerms,role,note,roleTerms:termsFor(role)};
      persons.set(p.id,row);
      add(row,new Set([...nameTerms,...row.roleTerms,...termsFor(note)]));
    }
    if(!safe&&!namesOnly){
      const peopleById=new Map(people.map(p=>[p.id,p]));
      for(const p of people){
        function relation(id,label,extra=''){
          const a=persons.get(p.id),b=persons.get(id);
          if(!b)return;
          const title=a.title+' и '+b.title;
          add({type:'relation',key:[p.id,id,label].join(':'),person:p.id,title,detail:label},
            new Set([...a.nameTerms,...b.nameTerms,...termsFor(label+' '+extra)]));
        }
        for(const id of p.parents)relation(id,'Родитель · '+persons.get(id).title,'родители дети родство');
        for(const alt of p.alt)for(const id of alt.parents)relation(id,'Другой вариант происхождения · '+alt.note,'родители');
        for(const id of p.partners){
          if(id<p.id&&peopleById.get(id)?.partners.includes(p.id))continue;
          relation(id,'Пара · брак или любовная связь','муж жена супруги возлюбленные');
        }
        for(const [id,label] of p.related)relation(id,label);
      }
    }
    if(!namesOnly)for(const e of episodes.select(book,done,safe).byId.values()){
      // All words must be supported by one and the same visible version.
      for(const version of e.versions){
        const participants=version.people.map(id=>persons.get(id)).filter(Boolean);
        const terms=termsFor([e.title,version.summary,...version.links.map(l=>l.text)].join(' '));
        for(const f of version.items)for(const term of factTerms.get(f.key))terms.add(term);
        for(const p of participants)for(const term of p.nameTerms)terms.add(term);
        add({type:'episode',key:e.id,title:e.title,participants,version},terms);
      }
    }
    if(!namesOnly)for(const q of questions){
      if(!allowed(q)||q.source&&!factTerms.has(q.source))continue;
      if(safe){
        const refs=q.refs||[q.ref];
        if((!q.source&&q.kind!=='tree')||refs.some(r=>!r?.f||!read.has(chapterKey(r.b,r.f,r.anchor))))continue;
      }
      const detail=q.topic+' · Открыть вопрос';
      add({type:'question',key:q.key,title:q.question,detail,book:q.book},
        termsFor(q.question+' '+q.topic));
    }
    if(!namesOnly)for(const f of visible){
      const participants=f.people.map(id=>persons.get(id)).filter(Boolean);
      const textTerms=factTerms.get(f.key);
      add({type:'fact',key:f.key,title:f.title,text:f.fact,book:f.book,participants,textTerms},
        new Set([...textTerms,...participants.flatMap(p=>[...p.nameTerms,...p.roleTerms])]));
    }
    function find(query){
      const terms=[...tokens(query)],raw=norm(query);
      const exactNames=new Set(nameSearch.lookup(raw));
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
          const score=norm(row.title)===raw?100:row.names.includes(raw)||exactNames.has(row.key)?95:byName?85:byRole?70:60;
          const detail=byRole?row.role:[row.role,'Описание · '+row.note].filter(Boolean).join(' · ');
          keep({...row,score,detail});
        }else if(row.type==='episode'){
          searchRank.episode(row,terms,raw,termsFor,keep,safe);
        }else if(row.type!=='fact'){
          const score=norm(row.title)===raw?90:1;
          keep({...row,score});
        }else{
          const direct=terms.filter(t=>row.textTerms.has(t)).length;
          if(!direct&&!terms.every(t=>row.participants.some(p=>p.nameTerms.has(t))))continue;
          const exact=new Set(words(row.title+' '+row.text).map(root));
          const relevance=direct+roots.filter(r=>exact.has(r)).length/roots.length;
          const names=row.participants.map(p=>p.title).join(', ');
          if(terms.every(t=>row.textTerms.has(t)||row.participants.some(p=>p.nameTerms.has(t))))keep({...row,score:43+relevance/terms.length,detail:names+' · '+row.text});
          if(!direct)continue;
          for(const [i,p] of row.participants.entries()){
            if(!terms.every(t=>row.textTerms.has(t)||p.nameTerms.has(t)||p.roleTerms.has(t)))continue;
            const role=direct<terms.length&&p.role?p.role+' · ':'';
            const score=direct===terms.length?54+(relevance-direct)*2:40+relevance/terms.length*8;
            keep({...p,book:row.book,score:score-i/10,detail:role+'В факте «'+row.title+'» · '+row.text});
          }
        }
      }
      // Prefix suggestions only use names admitted to the current index.
      for(const p of persons.values())if(p.names.some(name=>nameSearch.key(name).startsWith(nameSearch.key(raw))))
        keep({...p,score:75,detail:p.role});
      if(!hits.size)searchRank.suggest(raw,persons,keep,safe||namesOnly);
      return [...hits.values()].sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title,'ru'));
    }
    return {find};
  }
  // The reader highlights actual spellings, including inflected matches.
  function paragraphMatcher(query){
    const terms=tokens(query);
    return row=>{
      if(!terms.size)return null;
      if(!row.vocabulary){
        row.vocabulary=new Map();
        for(const word of words(row.lower))row.vocabulary.set(token(word),word);
      }
      const found=[];
      for(const term of terms){
        if(!row.vocabulary.has(term))return null;
        found.push(row.vocabulary.get(term));
      }
      return found;
    };
  }
  return {build,emphasize,paragraphMatcher};
})();
