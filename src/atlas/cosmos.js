'use strict';

window.AtlasCosmos = ({btn, esc, art = () => null}) => {

function cosmosAction(s, action, value) {
  if (action === 'cosmos-depth') s.deep = value === 'deep';
  else if (action === 'cosmos-path') {
    s.cosmosPath = value;
    s.ref = '';
  } else return false;
  return true;
}

function cosmos(s, v) {
  const {places, detail} = v.graphic('map-cosmos');
  const realm = 'царство Аида';
  const display = name => name === realm ? 'Царство Аида' : name;
  const placeButton = (name, label, attrs = '') => {
    const sense = places.find(p => p.place === name)?.sense || '';
    return btn(label, 'place', name, `data-sense="${sense}" aria-pressed="${s.name === name}" ${attrs}`);
  };
  const labels = places.map(({place}) => placeButton(place, display(place))).join('');
  const known = name => places.some(p => p.place === name);
  const layer = (name, x, y, label = display(name)) => s.hideOverlay || !known(name) ? '' : placeButton(name, label,
    `style="left:${x}%;top:${y}%" aria-label="${display(name)}"`);
  const ocean = places.some(p => p.place === 'Океан');
  const image = !v.filtered && art({id:'map-cosmos'});
  const src = image && 'assets/atlas/' + esc(image.file) + (ocean ? '' : '#ocean');
  function world() {
    const [w,h] = image.size;
    const alt = ocean ? image.alt : 'Над землёй две вершины Олимпа. Под землёй царство Аида и пропасть Тартара.';
    const pins = image.spots.flatMap(spot => {
      const place = places.find(p => display(p.place) === spot.label);
      if (!place) return [];
      return spot.at.map(([x,y]) => layer(place.place,100*x/w,100*y/h,spot.id==='ocean'?'≈':spot.label));
    }).join('');
    const mountain = s.name === 'Олимп' ? `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <path d="M109 290L161 251 192 245 233 201 254 192 279 150 293 158 311 124 325 145 331 168 352 176 379 226 413 237 449 266 492 290"
        stroke="#97391e" stroke-width="9" stroke-linejoin="round" fill="none"/></svg>` : '';
    return `<div class="cosmos-map cosmos-world cosmos-plate" data-art="map-cosmos" data-view="overview" role="group" aria-label="${esc(image.title)}">
      <img src="${src}" width="${w}" height="${h}" alt="${esc(alt)}">
      ${s.hideOverlay ? '' : mountain + pins}
    </div>
    <p class="meta">${esc(image.title)} · ${ocean ? '≈ ' + esc(image.note) : 'Общий вид'}</p>`;
  }
  if (!s.deep) return `
    <h2>Разрез мира</h2>
    ${image ? world() : `<div class="cosmos-map cosmos-world" data-art="map-cosmos" data-view="overview" role="group" aria-label="Схема мира">
      <svg viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="c-hatch" width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M0 6L6 0" stroke="currentColor" opacity=".36"/>
          </pattern>
        </defs>
        <circle cx="150" cy="84" r="67" fill="none" stroke="currentColor" opacity=".35"/>
        <path d="M25 57h18m-9-9v18m198-39h12m-6-6v12M66 21h8m-4-4v8m192 65h20m-10-10v20" stroke="currentColor"/>
        <g stroke="${s.name === 'Олимп' ? 'var(--accent)' : 'currentColor'}" stroke-width="${s.name === 'Олимп' ? 4 : 1.4}">
          <path d="M23 148L72 111 86 110 128 46 159 84 179 60 216 110 224 105 283 148Z" fill="url(#c-hatch)"/>
          <path d="M128 46L111 108 102 119 95 148M179 60L164 109 155 122 149 148" fill="none"/>
        </g>
        <path d="M24 148H276L235 283 187 306 160 382H140L113 306 65 283Z" fill="url(#c-hatch)" stroke="currentColor"/>
        <path d="M38 193Q150 134 262 193L221 270 177 291 150 372 122 291 78 270Z" fill="currentColor" opacity=".24"/>
        <path d="M56 228Q150 161 244 228M68 246Q150 189 232 246M122 302H178M126 312H174" fill="none" stroke="currentColor"/>
        ${ocean ? '<path d="M58 141C-5 138 -9 217 50 217M242 141C305 138 309 217 250 217" fill="none" stroke="var(--accent)" stroke-width="6"/>' : ''}
      </svg>
      ${layer('Олимп',50,22)}${layer('Земля',50,37)}
      ${ocean && !s.hideOverlay ? layer('Океан',12,47,'≈') + layer('Океан',88,47,'≈') + '<span>Океан</span>' : ''}
      ${layer(realm,50,64)}${layer('Тартар',50,85)}
    </div>`}
    ${known(realm) ? btn('Приблизить царство Аида','cosmos-depth','deep') : ''}
    ${labels ? '<h3>Сверху вниз</h3><div class="cosmos-list">'+labels+'</div>' : ''}
    ${!v.filtered && !ocean && s.books.length ? '<p>В выбранных книгах Океан — титан.</p>' : ''}
    ${s.info ? '<p>Условная схема без масштаба и сторон света.' +
      (known('Олимп') ? ' Вершина Олимпа ниже неба.' : '') +
      (ocean ? ' Обе дуги обозначают один поток.' : '') + '</p>' : ''}`;

  // The triplets below identify individual paragraphs, including context without a unique episode.
  const paths = [
    {id:'m', title:'Путь души', stops:[
      ['Стикс',13,76,'Переправа через Стикс',13,50],
      [realm,13,77,'Суд · Эак',39,50],
      [realm,18,15,'Суд · Сарпедон',39,77],
      ['Елисейские поля',13,78,'Элизий',84,14],
      ['Лета',13,79,'Лета → Асфоделевые луга',84,38],
      ['Асфоделевые луга',13,80,'Залы Аида',84,62],
      ['Тартар',13,80,'Поля кары',84,86]
    ], line:'M39 150H117M117 150Q170 150 252 42M117 150L252 114M117 150L252 186M117 150Q170 150 252 258'},
    {id:'h', title:'Орфей', stops:[
      ['Тэнар',17,2,'Тенарон',15,68],['Стикс',17,6,'Встреча с Хароном у Стикса',50,50],
      [realm,17,10,'Судьи во дворце',85,32]
    ], line:'M45 204L150 150 255 96'},
    {id:'t', title:'Ахилл', stops:[['Стикс',7,92,'Купание Ахилла в Стиксе',50,50]]},
    {id:'k', title:'Путь душ', stops:[
      ['Ахерон',5,64,'Переправа через Ахеронт',22,45],[realm,5,65,'У трона Аида',76,59]
    ], line:'M66 135Q160 195 228 177'},
    {id:'ko', title:'Орфей', stops:[
      ['Стикс',15,103,'На берегу Стикса',16,33],['Стикс',15,105,'Переправа',50,33],
      [realm,15,106,'В царстве Аида',84,50],['Стикс',15,113,'Обратный путь',50,67],
      ['Стикс',15,119,'Отказ Харона',16,67]
    ], line:'M48 99H150Q252 99 252 150T150 201H48'}
  ].filter(path => s.books.includes(path.id[0]) && path.stops.every(([place,chapter,p]) =>
    v.resolve(Atlas.key(place,{book:path.id[0],file:`ch1-${chapter}.xhtml`,p}))));
  const active = paths.find(p => p.id === s.cosmosPath) || paths[0];
  const back = btn('Общий разрез','cosmos-depth','overview');
  if (!active) return back + '<p>Нет доступных путей.</p>';
  const book = active.id[0];
  const choices = paths.map(p => btn(Atlas.books[p.id[0]] + ' · ' + p.title, 'cosmos-path', p.id,
    `aria-pressed="${active === p}"`)).join('');
  const stops = active.stops.map(([place,chapter,p,title,x,y],i) => {
    const key = Atlas.key(place,{book,file:`ch1-${chapter}.xhtml`,p});
    const row = v.resolve(key);
    if (!row) throw Error('Нет адреса атласа ' + key);
    const label = `${i+1}. ${title} · ${book} ${chapter} §${p}`;
    const attrs = `aria-pressed="${s.ref === key}"`;
    const sign = btn(String(i+1),'ref',key,`${attrs} aria-label="${label}" style="left:${x}%;top:${y}%"`);
    const item = btn(label,'ref',key,attrs) + '<small>' + esc(title === 'Залы Аида' ? 'Сюда отправляют за малые проступки' : row.basis) + '</small>';
    return {sign,item};
  });
  return `${back}
    <h2>Царство Аида</h2>
    <p class="meta">Условная схема без масштаба · ${esc(Atlas.books[book])}</p>
    <div class="cosmos-list" role="group" aria-label="Рассказ">${choices}</div>
    <h3>${active.title} · ${Atlas.books[book]}</h3>
    <div class="cosmos-map cosmos-deep" data-art="map-cosmos" data-view="deep" role="group" aria-label="Остановки на схеме">
      ${image ? `<img src="${src}" alt="Подземный свод с дворцом над рекой и входом в Тартар">` : ''}
      <svg viewBox="0 0 300 300" preserveAspectRatio="none" aria-hidden="true">
        ${image ? '' : `<path d="M0 10L50 42 100 19 118 36 190 6 260 40 300 2V0H0ZM0 300V220L60 275 120 246 230 286 300 239V300Z" fill="currentColor" opacity=".22"/>
        <path d="M82 0C165 97 -30 180 89 300M98 0C181 97 -14 180 105 300M114 0C197 97 2 180 121 300" stroke="currentColor" opacity=".38" fill="none"/>
        ${active.line ? `<g transform="translate(40 55)" fill="currentColor">
          <path d="M0 0Q35 8 69 -4L56 10Q32 17 10 10ZM25 -4L33 -24 42 -20 45 -4Z"/>
          <circle cx="39" cy="-27" r="5"/>
          <path d="M50 -31L37 9M-2 17Q7 14 15 17T32 17T49 17T66 17" stroke="currentColor" stroke-width="2" fill="none"/>
        </g>` : ''}`}
        ${active.line && !s.hideOverlay ? `<path d="${active.line}" stroke="var(--paper)" stroke-width="8" fill="none"/>
          <path d="${active.line}" stroke="var(--accent)" stroke-width="4" fill="none"/>` : ''}
      </svg>
      ${s.hideOverlay ? '' : stops.map(a=>a.sign).join('')}
    </div>
    ${book === 'm' ? '<p>После переправы — суд и четыре исхода. Под номером 3 другой состав судей.</p><details><summary>Где Элизий?</summary><p>В «Мифе» (§78) поля помещают на Блаженных островах или внутри царства. Во втором случае на острова ведут три добродетельные жизни после перерождений.</p></details>' : ''}
    <div class="cosmos-list">${stops.map(a=>a.item).join('')}
      ${detail.includes('Тартар') ? placeButton('Тартар',book === 'm' && !v.filtered ? 'Тартар · кара Сизифа' : 'Тартар') : ''}
    </div>
    ${book === 'm' && !v.filtered ? '<p>Сизиф — пример кары. Общий путь с полей в Тартар не описан.</p>' : ''}
    <h3>Места в выбранных книгах</h3>
    <div class="cosmos-list">${detail.filter(n => n !== 'Тартар').map(n=>placeButton(n,display(n))).join('')}</div>`;
}

return {cosmos, cosmosAction};
};
