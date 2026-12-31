'use strict';

window.AtlasEarth = ({btn, esc, art = () => null}) => {

function earthAction(s, action, value) {
  switch (action) {
    case 'earth-frame':
      s.frame = +value;
      s.zoom = s.frame ? 1 : 0;
      s.earthCenter = '';
      break;
    case 'earth-zoom':
      s.zoom = +value;
      s.earthCenter = s.name;
      s.frame = /^(Колхида|Фасис)/.test(s.name) ? 2 : 1;
      break;
    case 'earth-group':
      s.earthGroup = s.earthGroup === value ? '' : value;
      return true;
    default: return false;
  }
  s.earthPreview = '';
  s.earthGroup = '';
  return true;
}

// Временный контур для проверки выносок. Координаты знаков всегда берём из модели.
const earthSketch = {
  world: 'M-12 50H48V26H-12Z M-11 36L-6 36L-2 37L1 41L4 43L9 44L12 42L16 40L16 38L17 39L18 40L16 42L13 45L15 45L19 42L21 38L23 36L24 38L23 40L26 40L27 37L30 36L33 36L36 37L36 34L34 31L31 31L26 31L20 32L18 30L15 32L11 34L10 37L5 37L1 36L-5 35.8L-11 35Z M28 41L30 45L33 46L34 45L36 45L41 43L41 41L37 41L34 42L31 41Z M8 41L9 43L10 39L8 39Z M12 38L15 38L15 37Z M23.5 35.5L26.3 35.2L24 35Z M32 35L34 35.5L33 34.6Z',
  west: 'M18 43H30L26 40.3L25 40.9L24 40.7L24.1 40.1L23.1 40.5L22.6 40.4L22.65 40L23 39.55L23.3 39.2L22.93 39.36L22.8 39.02L23.3 38.8L23.6 38.4L24.1 38.1L24 37.65L23.65 37.95L23 37.92L23.5 37.5L22.73 37.54L23.17 36.44L22.57 36.73L22.45 36.35L22.13 37L21.77 36.82L21.39 37.67L21.1 37.91L21.8 38.31L22.91 37.99L22.43 38.37L21.7 38.38L20.95 38.55L20.8 39.18L19.6 40.2L18 40Z M30 41L26.16 40.18L26.19 39.99L26.1 39.92L26.16 39.83L26.14 39.45L26.91 39.56L26.69 39.25L27 38.59L26.3 38.35L26.68 38.1L27.3 37.94L27.2 37.4L27.4 37L28.1 36.75L30 36Z M23.5 35.58L24.15 35.55L24.45 35.37L25.05 35.35L25.135 35.344L25.32 35.32L25.74 35.09L26.3 35.31L26.24 35L25 34.95L24.57 35.17L23.5 35.23Z M20.62 38.5L20.75 38.43L20.74 38.29Z M20.3 38.48L20.61 38.18L20.32 38.13Z M23 38.92L23.54 38.75L24.6 37.99L23.72 38.45Z M25.4 37.15L25.59 37.05L25.44 36.92Z M25.75 39.3L26.32 39.32L26.5 38.99L26.1 39Z M24.4 37.92L24.52 37.8L24.4 37.73Z M24.35 36.8L24.51 36.66L24.32 36.68Z',
  east: 'M35 48H47V37H35L35 41.4L37 41.12L39 41L40 40.94L41.66 41.64L41.66 42.15L41.47 42.67L40.12 43.28L38.5 44.16L35 45Z'
};

// Дворец Кносса есть на плане у Куна даже без собственного совпадения в указателе.
const {markers:anchors, widths, frames, standardParallel} = Atlas.select().graphic('map-earth');

function earth(s, v) {
  const {markers} = v.graphic('map-earth');
  if (!v.filtered && s.books.includes('k') && !s.books.includes('h')) {
    markers.push(...anchors.filter(m => ['Кносс','Ираклион'].includes(m.label)).map(m => ({...m,note:''})));
  }
  const anchorFor = label => anchors.find(m => m.label === label);
  const get = label => markers.find(m => m.label === label);
  const selected = markers.find(m => m.places.includes(s.name));
  const z = selected ? s.zoom : Math.min(s.zoom, 1);
  // Selecting a neighbouring marker changes the card but never pans the saved frame.
  const center = z > 1 && s.earthCenter ? markers.find(m => m.places.includes(s.earthCenter)) || selected : selected;
  const region = z ? (s.frame || 1) : 0;
  const frame = frames[region];
  const span = widths[z], dy = span * Math.cos(standardParallel * Math.PI / 180);
  const height = z < 2 ? (frame.north - frame.south) / dy * 300 : 330;
  const pairs = [['Парнас','Дельфы'],['Ираклион','Кносс'],['Микены','Аргос']];
  const pair = pairs.find(p => p.includes(center?.label) || (z===2 && p[1] === 'Кносс' && center.label === 'Крит'));
  const anchor = pair ? pair.map(anchorFor) : [center];
  const mean = key => anchor.reduce((sum,m) => sum + m[key],0) / anchor.length;
  const west = z < 2 ? frame.west : mean('lon') - span/2;
  const north = z < 2 ? frame.north : mean('lat') + dy * height/600;
  const x = m => (m.lon-west)/span*300;
  const y = m => (north-m.lat)/dy*300;
  const visible = markers.filter(m => x(m)>=0 && x(m)<=300 && y(m)>=0 && y(m)<=height);
  const place = (m,name,attrs='',title=m.places.length>1 ? name : m.label) => btn(title,'place',name,
    attrs + ' data-sense="' + esc(m.sense || '') + '" aria-pressed="' + (s.name===name) + '"');
  const choices = ms => ms.flatMap(m => m.places.map(name => place(m,name))).join('');
  const sketch = region===0 ? earthSketch.world : region===1 ? earthSketch.west : earthSketch.east;
  const image = art({id:'map-earth',view:region===1?'aegean':'overview'});
  const full = image && z<2 && region!==2;
  let lines='', keys='', expanded='', base='', caption='';
  if (image) {
    // Crop in SVG coordinates instead of allocating an image up to 175 screens wide.
    const {west:w,north:n,unitsPerDegree:[dx,dy]} = image.projection;
    const bounds = [(west-w)*dx,(n-north)*dy,span*dx,height/300*span*dx];
    const fragment = full ? '' : '#svgView(viewBox('+bounds.join(',')+'))';
    const title = full ? image.title : (z>1 ? center.label : frame.label);
    const alt = full && !v.filtered && s.books.length===4 ? image.alt :
      title+' · север вверху.'+(visible.length?' В кадре: '+visible.map(m=>m.label).join(', ')+'.':'');
    base = '<img src="assets/atlas/'+image.file+fragment+'" alt="'+esc(alt)+'">';
    caption = '<p class="earth-legend"><strong>'+esc(title)+'</strong> · '+
      esc(full && !v.filtered && s.books.length===4 ? image.note : 'Современный берег обобщён. Рельеф условный.')+'</p>';
  }
  function callout(label,cx,cy,group=[],targetFrame=0) {
    const m = get(label);
    group = group.filter(get);
    if (!m && !group.length && targetFrame!==1) return;
    const attrs = 'style="left:'+cx/3+'%;top:'+cy/height*100+'%"';
    const open = s.earthGroup===label;
    if (targetFrame) keys += btn(label,'earth-frame',targetFrame,attrs);
    else if (group.length) {
      keys += btn(group.join(' · '),'earth-group',label,attrs+' aria-expanded="'+open+'"');
      if (open) expanded = '<div class="earth-choice">'+choices(group.map(get))+'</div>';
    } else keys += place(m,m.places[0],attrs);
    const point = targetFrame ? anchorFor(targetFrame===1?'Афины':'Колхида') : m || get(group[0]);
    lines += '<path d="M'+x(point)+' '+y(point)+' L'+cx+' '+cy+'"/>';
  }
  if (full) {
    // Numbered targets stay at the original anchors even on narrow screens.
    const [width,height] = image.size;
    const labels = [];
    for (const [i,spot] of image.spots.entries()) {
      const regionPin = !z && spot.id==='aegean';
      const group = regionPin ? [] : spot.members
        ? spot.members.map(id=>get(image.anchors.find(a=>a.id===id).label)).filter(Boolean) : [get(spot.label)].filter(Boolean);
      if (!regionPin && !group.length) continue;
      const label = regionPin ? spot.label : group.map(m=>m.label).join(' · ');
      const [[cx,cy]] = spot.at;
      const attrs = 'class="earth-pin" style="--x:'+cx/width*100+'%;--y:'+cy/height*100+
        '%" aria-label="'+(i+1)+' · '+esc(label)+'" title="'+esc(label)+'"';
      const number=String(i+1);
      labels.push('<span><b>'+number+'</b> '+esc(label)+'</span>');
      const open = s.earthPreview===spot.id;
      keys += btn(number,'earth-preview',spot.id,attrs+' aria-expanded="'+open+'" aria-pressed="'+group.includes(selected)+'"');
      if (open) {
        const places=group.map(m=>{
          const name=m.places[0], card=v.card(name);
          const scene=card.facts.find(f=>f.kind==='summary') || v.graphic(card.panorama);
          const thumb=scene && art({id:card.panorama});
          const picture=thumb?'<img alt="" width="96" height="48" src="assets/atlas/'+esc(thumb.thumb)+'">':'';
          const note=scene?esc(scene.text||scene.caption)+' <small>· '+esc(Atlas.books[scene.book])+'</small>':esc(m.note);
          return '<div class="earth-summary">'+picture+'<h3>'+esc(name)+'</h3><small>'+esc(card.type)+'</small>'+
            '<p>'+note+'</p>'+place(m,name,'','Открыть карточку'+(group.length>1?' · '+name:''))+'</div>';
        }).join('');
        const regionLink=z?'':btn('Увеличить область','earth-frame',group.length?2:1);
        expanded='<aside class="earth-preview earth-choice" tabindex="-1" aria-label="'+esc(label)+'">'+
          '<div class="preview-head"><strong>№ '+number+' · '+(group.length?(group.length===1?'Место на карте':'Места на карте'):esc(spot.label))+'</strong>'+
          btn('×','earth-dismiss',spot.id,'aria-label="Закрыть мини-карточку"')+'</div>'+
          (places||'<p>Острова и берега Эгейского моря. Приблизьте карту, чтобы выбрать место.</p>')+
          regionLink+'</aside>';
      }
    }
    if (!s.hideOverlay) caption = '<p class="earth-labels">'+labels.join('')+'</p>'+caption;
  } else if (!z) {
    callout('Эгеида',99,100,[],1);
    callout('Колхида',222,32,[],2);
  } else if (z===1 && region===1) {
    callout('Олимп',50,31);
    callout('Троя',191,31);
    callout('Парнас',158,81,pairs[0]);
    callout('Итака',54,166);
    callout('Делос',236,227);
    callout('Крит',110,293);
  } else if (region===2 && z<3) {
    callout('Колхида',222,250);
    callout('Устье Фасиса',107,116,['Устье Фасиса']);
  } else if (z===2 && pair?.includes('Кносс')) {
    callout('Ида (Крит)',79,245);
    callout('Ираклион',163,85,pair);
  } else if (z===2 && center.label==='Троя') {
    callout('Троя',90,110);
    callout('Ида (Троада)',201,282);
  } else if (pair) {
    const left = pair.includes('Парнас') ? 1 : 0;
    callout(pair[0],left?216:84,65);
    callout(pair[1],left?84:216,265);
  } else if (center.places.length>1) {
    callout(center.label,150,78,[center.label]);
  } else {
    callout(center.label,150,78);
    const other = visible.find(m => m!==center && m.places.length===1);
    if (other) callout(other.label,150,250);
  }
  const dots = visible.filter(m=>full ? m===selected : z || m===selected || ['Афины','Колхида'].includes(m.label)).map(m => {
    const active = m===selected;
    const shape = m.kind==='area' ? '<ellipse rx="15" ry="9" fill="none" stroke-dasharray="3 3"/>'
      : active ? '<path d="M0 -9L8 0L0 9L-8 0Z"/>' : '<circle r="4"/>';
    return '<g transform="translate('+x(m)+' '+y(m)+')" fill="'+(active?'var(--accent)':'var(--panel)')+'">'+shape+'</g>';
  }).join('');
  const outline = 'd="'+sketch+'" transform="scale('+300/span+' '+(-300/dy)+') translate('+(-west)+' '+(-north)+')"';
  const view = z < 2 ? ['world','aegean','east'][region] : span + ':' + center.label;
  const svg = '<svg aria-hidden="true" viewBox="0 0 300 '+height+'" preserveAspectRatio="none">';
  if (!image) base = svg+'<defs><pattern id="earth-shade" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M1 6L5 2" stroke="var(--ink)" opacity=".16"/></pattern>'+
    '<clipPath id="earth-clip"><path '+outline+' clip-rule="evenodd"/></clipPath></defs>'+
    '<path '+outline+' vector-effect="non-scaling-stroke" fill="none" stroke="var(--ink)" stroke-width="7" opacity=".16"/>'+
    '<path '+outline+' vector-effect="non-scaling-stroke" fill-rule="evenodd" fill="var(--paper)" stroke="var(--ink)"/>'+
    '<rect width="300" height="'+height+'" clip-path="url(#earth-clip)" fill="url(#earth-shade)"/>'+
    (z ? '<g transform="translate(270 36)" stroke="var(--ink)" fill="var(--paper)"><circle r="13"/><path d="M0 -21L-6 10L0 6L6 10Z"/><path d="M0 -21V6L6 10Z" fill="var(--ink)"/></g>' : '')+
    '</svg>';
  const overlay = svg+'<g fill="none" stroke="#fff9dc" stroke-width="5">'+lines+dots+'</g>'+
    '<g fill="none" stroke="#352316" stroke-width="2">'+lines+dots+'</g></svg>'+keys;
  const map = '<div class="earth-map" data-art="map-earth" data-view="'+esc(view)+'" role="group" aria-label="Земная карта · '+esc(frame.label)+'" style="aspect-ratio:300/'+height+'">'+
    base+(s.hideOverlay?'':overlay)+'</div>';
  const legend = !z ? 'Столпы · Средиземное море · Левант · Чёрное море' : 'Север вверху · Условный современный берег';
  const info = s.info && selected ? '<aside class="earth-note"><strong>'+esc(selected.modern || selected.label)+'</strong> · '+esc(selected.confidence)+
    '<p>'+esc(selected.note)+'</p><small>'+[selected.source,selected.portSource].filter(Boolean).map(esc).join('<br>')+'</small></aside>' : '';
  return '<section class="earth" aria-label="Земная карта"><h2>'+esc(z>1 ? center.label : frame.label)+' · '+String(span).replace('.',',')+'°</h2>'+
    map+(s.hideOverlay?'':expanded)+(caption||'<p class="earth-legend">'+legend+'</p>')+
    (selected ? '<p>◆ '+esc(s.name)+'</p>' : '')+
    '<div class="earth-scales" role="group" aria-label="Область и масштаб">'+frames.map((f,i)=>btn(f.label,'earth-frame',i,'aria-pressed="'+(region===i && z<2)+'"')).join('')+
    (selected ? [2,3].map(i=>btn(String(widths[i]).replace('.',',')+'°','earth-zoom',i,'aria-pressed="'+(z===i)+'"')).join('') : '')+'</div>'+
    info+'<h3>Места в кадре</h3><div class="earth-list">'+choices(visible)+'</div></section>';
}

return {earth, earthAction};
};
