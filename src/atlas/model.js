'use strict';

// One view per book selection. Treat returned records as read-only.
globalThis.Atlas = (() => {
  const {schema, books, graphics, entries, facts, links, routes} = globalThis.AtlasData;
  if (schema !== 1) throw Error('Unsupported atlas schema');
  const byName = new Map(entries.map(entry => [entry.name, entry]));
  const fold = text => text.trim().toLowerCase().replace(/ё/g, 'е').replace(/\u0301/g, '');
  const index = entries.map(({name, forms}) => ({name, terms:[name, ...forms].map(fold)}));
  const key = (name, {book, file, p}) => [name, book, file, p].join('|');
  const artwork = new Map();
  for (const [id, item] of Object.entries(graphics)) {
    if (!item.place) continue;
    if (!artwork.has(item.place)) artwork.set(item.place, {});
    artwork.get(item.place)[id.startsWith('local-') ? 'plan' : 'panorama'] = id;
  }
  const evidence = new Map();
  for (const {name, mentions} of entries) {
    for (const row of mentions) evidence.set(key(name, row), row);
  }

  // The throw is described without a place name. Keep these contextual
  // addresses separate from the concordance and its mention counts.
  for (const [p,basis] of [[19,'Из проглоченного Кроносом первым выходит камень.'],
                          [20,'Зевс бросает камень. Где он упал, рассказано в главе 10 (§47).']]) {
    const row={book:'m',file:'ch1-6.xhtml',p,role:'контекст',basis,episode:'cronus-cup',version:'cronus-cup-m'};
    evidence.set(key('Бросок камня',row),row);
  }

  function select(selection = Object.keys(books)) {
    const chosen = new Set(selection);
    for (const id of chosen) if (!Object.hasOwn(books, id)) throw RangeError(id);
    const included = row => chosen.has(row.book);
    const visible = entries.filter(entry => entry.mentions.some(included));
    const names = new Set(visible.map(e => e.name));
    const selectedRoutes = routes.filter(included);

    function search(query = '') {
      const term = fold(query);
      return index.filter(e => names.has(e.name) && e.terms.some(t => t.includes(term)))
        .map(e => e.name);
    }

    function resolve(ref) {
      const row = evidence.get(ref);
      return row && included(row) ? row : null;
    }

    function card(name, sense) {
      const entry = byName.get(name);
      if (!entry) return null;
      const rows = entry.mentions.filter(included);
      const mentions = rows.filter(r => r.role !== 'омоним' && (!sense || r.senses.includes(sense)));
      return {
        name, ...artwork.get(name), type:entry.type, level:entry.level, forms:entry.forms, mentions,
        homonyms:rows.filter(r => r.role === 'омоним'),
        facts:facts.filter(f => included(f) && f.place === name),
        links:links.filter(l => included(l) && (l.from === name || l.to === name)),
        routes:selectedRoutes.filter(r => r.stops.some(s => s.place === name))
      };
    }

    function graphic(id) {
      if (!Object.hasOwn(graphics, id)) return null;
      const item = graphics[id];
      if (id === 'map-earth') {
        return {...item, markers:item.markers.map(marker => ({
          ...marker, places:marker.places.filter(name => card(name, marker.sense).mentions.length)
        })).filter(marker => marker.places.length)};
      }
      if (id === 'map-cosmos') {
        return {...item, places:item.places.map(layer => ({
          ...layer, books:layer.books.filter(b => chosen.has(b))
        })).filter(layer => layer.books.length),
        detail:item.detail.filter(name => card(name).mentions.length)};
      }
      if (id.startsWith('local-')) return {...item, anchors:item.anchors.filter(included)};
      return included(item) ? item : null;
    }
    return {search, resolve, card, graphic, routes:selectedRoutes};
  }
  return {select, key, books};
})();
