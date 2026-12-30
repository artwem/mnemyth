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
