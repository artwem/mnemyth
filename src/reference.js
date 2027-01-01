'use strict';

// Prefer the longest complete name. A lower-case common noun is not a name.
const referenceNames = (() => {
  const pattern = new RegExp('(?<![А-Яа-яЁё])(?:'+[...Object.keys(DATA.readerForms),'аргос']
    .sort((a,b)=>b.length-a.length)
    .map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/е/g,'[её]'))
    .join('|')+')(?![А-Яа-яЁё])','giu');

  function lookup(word,book) {
    // The local Kun edition prints the shipbuilder's name with Latin A and p.
    if (word==='Apг'&&book==='k')return ['argosShip'];
    if (!/^[А-ЯЁ]/.test(word)) return [];
    const ids=DATA.readerForms[word.toLowerCase().replace(/ё/g,'е')] || [];
    if(word==='Аргос'&&book==='t')return ['argosDog'];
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
    const at=(b,ch,...rows)=>book===b&&file==='OPS/ch1-'+ch+'.xhtml'&&(!rows.length||rows.includes(p));
    if(ids.includes('iasion'))return at('m',18,16)?['iasion']:ids.filter(i=>i!=='iasion');
    if(word.toLowerCase()==='дочь свою')return at('k',19,45)?['batea']:[];
    if(ids.includes('kratos')&&ids.includes('bia'))return at('k',11)?ids:[];
    if(word==='Египт'&&ids.includes('aegyptus')&&book==='k'&&!at('k',11,74))return [];
    if(ids.includes('menoeceusSon')&&book==='k')return at('k',36,25)?['menoeceusSon']:['menoeceus'];
    if(ids.includes('creusaC')&&book==='k'&&at('k',18))return ['creusaC'];
    if(ids.includes('cycnusP')&&book==='t'&&file==='OPS/ch2-123.xhtml')return ['cycnusP'];
    if(ids.includes('meropsP')&&book==='t'&&file==='OPS/ch2-40.xhtml')return ['meropsP'];
    if(ids.includes('nepheleN'))return at('m',18,2)?['nepheleN']:ids.filter(i=>i!=='nepheleN');
    if(ids.includes('podarcesP'))return at('t',22,57)?['podarcesP']:ids.filter(i=>i!=='podarcesP');
    if(ids.includes('iphisE'))return at('k',36,36)?['iphisE']:['iphitus'];
    if(ids.includes('tantalusY'))return at('k',15,120)?ids:['tantalus'];
    if(ids.includes('pleisthenesT')&&at('k',15,120))return ids;
    if(ids.includes('cleopatraB')||ids.includes('cleopatraM')){
      if(at('k',17,54)||book==='k'&&file==='OPS/ch2.xhtml'&&p===184)return ['cleopatraB'];
      if(at('k',15,65)||at('h',37,64)||book==='h'&&file==='OPS/ch2-235.xhtml')return ['cleopatraM'];
      return ['cleopatraT'];
    }
    if(ids.includes('lynceusA'))return at('k',15)||at('k',17)||at('k',18)?['lynceusA']:['lynceusD'];
    if(ids.includes('polymelaE'))return at('t',10,86)||book==='t'&&file==='OPS/ch2-102.xhtml'?['polymelaE']:['polymela'];
    if(ids.includes('arionHorse'))return at('m',9,29)?['arionHorse']:['arionSinger'];
    if(ids.includes('argusA')&&word==='Аргос'&&book==='k')return at('k',17,64)?['argusA']:[];
    if(ids.includes('aeolusWife')&&!(book==='k'&&file==='OPS/ch1-30.xhtml'&&p===32))return [];
    if(ids.includes('merops')&&book==='k'&&file==='OPS/ch1-17.xhtml'&&p===40)return ['merops'];
    if(ids.includes('euryalusT'))return book==='k'&&file==='OPS/ch1-36.xhtml'?['euryalusT']:
      book==='k'&&file==='OPS/ch1-29.xhtml'?['euryalusP']:ids.filter(id=>!['euryalusT','euryalusP'].includes(id));
    if(ids.includes('promachusT'))return book==='k'&&file==='OPS/ch1-36.xhtml'?['promachusT']:['promachus'];
    if(ids.includes('polydorusH'))return book==='k'&&file==='OPS/ch1-36.xhtml'?['polydorusH']:ids.filter(id=>id!=='polydorusH');
    if(ids.includes('idmonDyer'))return [book==='h'?'idmon':'idmonDyer'];
    if(ids.includes('dioneT'))return [book==='k'?'dione':'dioneT'];
    if(ids.includes('arestorShip'))return [book==='k'?'arestorShip':'arestorIo'];
    if(ids.includes('chariclo'))return ['chariclo'];
    if(ids.includes('hesioneO'))return [book==='m'||(book==='k'&&file==='OPS/ch1-11.xhtml')?'hesioneO':'hesione'];
    if(ids.includes('meropeP'))return [book==='t'||(book==='h'&&
      (file==='OPS/ch1-35.xhtml'||file==='OPS/ch1-37.xhtml'&&[29,93].includes(p)))?'meropeP':'meropeO'];
    if(ids.includes('teucerK')&&book==='t')return [file==='OPS/ch1-21.xhtml'&&p===31?'teucerK':'teucer'];
    if(ids.includes('eurydiceT'))return [(book==='k'&&file==='OPS/ch1-36.xhtml')||
      (book==='h'&&file==='OPS/ch1-37.xhtml'&&p===55)?'eurydiceT':'eurydice'];
    if(ids.includes('hippodamiaP'))return [(book==='h'&&(file==='OPS/ch1-31.xhtml'||
      (file==='OPS/ch1-37.xhtml'&&p===79)))||(book==='k'&&file==='OPS/ch1-15.xhtml')?'hippodamiaP':'hippodamia'];
    if(ids.includes('periclymenusT'))return [file==='OPS/ch1-36.xhtml'?'periclymenusT':'periclymenus'];
    if(ids.includes('alcyoneC'))return [book==='h'?'alcyoneC':'alcyone'];
    if(ids.includes('clymeneN')){
      if(book==='t'&&file==='OPS/ch1-22.xhtml'&&p===71)return ['clymeneN'];
      return ids.filter(id=>id!=='clymeneN');
    }
    if(ids.includes('lamus')&&ids.includes('agelaus'))return book==='h'?['lamus']:
      book==='k'&&file==='OPS/ch1-32.xhtml'?[]:['agelaus'];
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
