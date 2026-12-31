'use strict';

// Фиксированный срез собранного справочника для всех трёх направлений.
const story = DATA.episodes.find(e => e.id === 'briseis-envoys');
const version = story.versions.find(v => v.id === 'briseis-envoys-k');
const roster = [...version.people, 'peleus', 'thetis', 'hector', 'odysseus', 'zeus']
  .map(id => DATA.people.find(p => p.id === id))
  .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
const byId = Object.fromEntries(roster.map(p => [p.id, p]));
const related = ['achilles', 'peleus', 'thetis', 'patroclus', 'briseis', 'hector', 'agamemnon'];

function art(id) {
  const [sheet, rows, ids, columns] = portraitSheets.find(s => s[2].split(' ').includes(id));
  const index = ids.split(' ').indexOf(id);
  const row = Math.floor(index / 4), col = index % 4;
  const edges = columns?.[row] || [0, 1, 2, 3, 4];
  const w = edges[col + 1] - edges[col], h = rows[row + 1] - rows[row];
  const x = 100 * edges[col] / (edges[4] - w), y = 100 * rows[row] / (rows[3] - h);
  return `<span aria-hidden="true" class="portrait" data-art="${id}"
    style="background-image:url(../../icons/${sheet}.webp);background-position:${x}% ${y}%;
    background-size:${100 * edges[4] / w}% ${100 * rows[3] / h}%"></span>`;
}
