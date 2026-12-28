'use strict';

// Prefer the longest complete name. A lower-case common noun is not a name.
const referenceNames = (() => {
  const pattern = new RegExp('(?<![А-Яа-яЁё])(?:'+Object.keys(DATA.readerForms)
    .sort((a,b)=>b.length-a.length)
    .map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/е/g,'[её]'))
    .join('|')+')(?![А-Яа-яЁё])','giu');

  function lookup(word) {
    if (!/^[А-ЯЁ]/.test(word)) return [];
    return DATA.readerForms[word.toLowerCase().replace(/ё/g,'е')] || [];
  }

  function* matches(text, inside = () => true) {
    for (const match of text.matchAll(pattern)) {
      const word = match[0];
      const ids = lookup(word).filter(inside);
      if (ids.length) yield {word,ids,index:match.index};
    }
  }

  function linkNote(person, inside, escape) {
    return escape(person.note).replace(pattern, word => {
      const ids = lookup(word).filter(inside);
      if (!ids.length || ids.includes(person.id)) return word;
      return `<button class="name-link" data-note-name="${word}">${word}</button>`;
    });
  }

  return {lookup,matches,linkNote};
})();
