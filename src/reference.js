'use strict';

// Prefer the longest complete name. A lower-case common noun is not a name.
const referenceNames = (() => {
  const pattern = new RegExp('(?<![А-Яа-яЁё])(?:'+[...Object.keys(DATA.readerForms),'аргос']
    .sort((a,b)=>b.length-a.length)
    .map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/е/g,'[её]'))
    .join('|')+')(?![А-Яа-яЁё])','giu');

  function lookup(word,book) {
    if (!/^[А-ЯЁ]/.test(word)) return [];
    const ids=DATA.readerForms[word.toLowerCase().replace(/ё/g,'е')] || [];
    if(book==='t'&&ids.includes('iolaus'))return ['protesilaus'];
    if(book==='k'&&ids.includes('aeolusWind'))return ['aeolusWind'];
    if(book==='m'&&ids.includes('aeolus'))return ['aeolus'];
    return ids;
  }

  // Only for the verified EPUBs. A homonym without a card stays plain text.
  const excluded={
    m:new Set(['ariadne','oenone','idmon','clite','omphale']),
    h:new Set(['hypermnestra','peneus','pelopia','eurypylus','alcyone'])
  };
  function passageIds(word,{book,file,p}){
    const ids=lookup(word,book);
    if(book==='h'&&ids.includes('libya')&&
      (file==='OPS/ch1-8.xhtml'||file==='OPS/ch1-13.xhtml'))return [];
    if(book==='t'){
      if(word.toLowerCase()==='аргос')return file==='OPS/ch1-9.xhtml'&&[18,33].includes(p)?['argosDog']:[];
      if(ids.includes('phoebe'))return ['apollo'];
      if(ids.includes('iphiclusP'))return file==='OPS/ch2-51.xhtml'||(file==='OPS/ch1-22.xhtml'&&p===10)
        ?['iphicles']:['iphiclusP'];
    }
    return excluded[book]?ids.filter(id=>!excluded[book].has(id)):ids;
  }

  function* matches(text, inside = () => true, passage) {
    for (const match of text.matchAll(pattern)) {
      const word = match[0];
      const ids = (passage?passageIds(word,passage):lookup(word)).filter(inside);
      if (ids.length) yield {word,ids,index:match.index};
    }
  }

  function linkNote(person, inside, escape, book=person.noteRef?.b) {
    return escape(person.note).replace(pattern, word => {
      const ids = lookup(word,book).filter(inside);
      if (!ids.length || ids.includes(person.id)) return word;
      return `<button class="name-link" data-note-name="${word}" data-note-book="${book||''}">${word}</button>`;
    });
  }

  return {lookup,matches,linkNote};
})();

// Search variants never change the spellings or the automatic links in the reader.
const nameSearch=(()=>{
  const key=s=>String(s??'').trim().toLowerCase().replace(/ё/g,'е').replace(/([а-я])э/g,'$1е');
  const ids=new Map(),forms=new Map(),rows=new WeakMap();
  function add(id,value){
    const text=key(value);
    if(!text)return;
    if(!ids.has(text))ids.set(text,new Set());
    ids.get(text).add(id);
    if(!forms.has(id))forms.set(id,new Set());
    forms.get(id).add(text);
  }
  for(const [form,people] of Object.entries(DATA.readerForms))
    for(const id of people)add(id,form);
  for(const p of DATA.people){
    add(p.id,p.name);
    add(p.id,p.name.split(' (')[0]);
    for(const f of p.nameForms)add(p.id,f.name);
    for(const roman of p.roman.split(','))add(p.id,roman);
    // Parenthetical descriptions in the alias field are not additional names.
    for(const alias of p.alias.replace(/\([^)]*\)/g,'').split(/\s+/))
      if(/^[а-яёa-z-]+$/i.test(alias))add(p.id,alias);
  }
  function lookup(value){return [...(ids.get(key(value))||[])];}
  function rank(person,query){
    if(!query)return 0;
    if(!rows.has(person))rows.set(person,{
      name:key(person.name),
      variants:key([person.roman,person.alias,...person.nameForms.map(f=>f.name)].join(' '))
    });
    const {name,variants}=rows.get(person);
    const text=key(query);
    if(name===text)return 0;
    if(ids.get(text)?.has(person.id))return 1;
    if(name.startsWith(text))return 2;
    if(name.includes(text))return 3;
    if(variants.includes(text))return 4;
    return Infinity;
  }
  function find(people,query){
    if(!query)return people;
    return people.map(p=>({p,score:rank(p,query)})).filter(r=>isFinite(r.score))
      .sort((a,b)=>a.score-b.score||a.p.name.localeCompare(b.p.name,'ru')).map(r=>r.p);
  }
  // Unambiguous single-word names can share a search token in prose.
  const canonical=new Map();
  for(const p of DATA.people){
    const base=key(p.name.split(' (')[0]);
    if(ids.get(base).size!==1||!/^[а-яa-z-]{3,}$/.test(base))continue;
    for(const form of forms.get(p.id)){
      if(form.length>=3&&ids.get(form).size===1)canonical.set(form,base);
    }
  }
  function token(word){
    const text=key(word);
    return canonical.get(text)||text;
  }
  // Expand whole names only. A shared spelling must not turn one namesake into another.
  function alternatives(query){
    const text=key(query),result=new Set([text]);
    for(const id of lookup(text))for(const form of forms.get(id)){
      if(form.length>=3&&ids.get(form).size===1&&/^[а-яa-z-]+$/.test(form))result.add(form);
    }
    return result;
  }
  function matcher(query){
    const text=key(query),variants=alternatives(text),people=ids.get(text);
    return (value,participants=[])=>{
      if(!text||people&&participants.some(id=>people.has(id)))return true;
      const line=key(value);
      return line.includes(text)||variants.size>1&&line.split(/[^а-яa-z-]+/).some(w=>variants.has(w));
    };
  }
  // Keep the actual spelling for navigation and highlighting in the EPUB.
  function bookMatcher(query,exact){
    if(exact)return line=>line.includes(query)?[query]:null;
    const checks=[...new Set(query.split(' '))].map(word=>{
      const variants=alternatives(word);
      return line=>{
        if(line.includes(word))return word;
        if(variants.size===1&&key(word)===word&&!word.includes('э'))return;
        return line.match(/[а-яa-z-]+/g)?.find(w=>variants.has(key(w)));
      };
    });
    return line=>{
      const found=[];
      for(const check of checks){
        const word=check(line);
        if(!word)return null;
        found.push(word);
      }
      return found;
    };
  }
  return {key,lookup,rank,find,matcher,token,bookMatcher};
})();
