'use strict';
const symbols=[
'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
'M2 21v-2a6 6 0 0 1 12 0v2M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 4q6 3 0 7m1 3q5 1 5 7',
'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 12l3 3 5-6',
'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
'M9 6l6 6-6 6','M15 5l-7 7 7 7',
'M4 4l8 3 8-3-1 11q-7 12-14 0ZM6 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0m6 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0m-1 4 1 2 1-2',
'M14 2 4 14h7l-1 8 10-13h-7Z',
'M3 21 17 7M7 17Q1 3 21 3q0 18-14 14Z',
'M5 3h14M5 21h14M7 3c0 12 10 6 10 18M17 3c0 12-10 6-10 18',
'M4 19h16M3 6l5 5 4-8 4 8 5-5-2 10H5Z',
'M6 4l14 14-2 2L4 6 3 3ZM12 19l7-7',
'M3 6h18M5 6q0 13 7 14 7-1 7-14M12 20V4m-3 7 3-7 3 7','M9 2h6v6H9zM2 16h6v6H2zM16 16h6v6h-6zM12 8v4H5v4m7-4h7v4',
'M6 3H20Q23 3 22 8H18M18 18V6Q18 3 21 3M6 3Q4 3 4 6V17M2 17H15Q14 21 17 21Q19 21 18 17M4 21H17M2 17Q1 21 4 21M8 8H14M8 12H13',
'M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z',
'M4 4V20M8 4V20M13 5 15 4 20 19 18 20Z',
'M3 7H8M12 7H21M3 17H12M16 17H21M12 7A2 2 0 1 1 8 7A2 2 0 1 1 12 7M16 17A2 2 0 1 1 12 17A2 2 0 1 1 16 17',
'M4 12h.2M12 12h.2M20 12h.2',
'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
'M4 5h16v15H4zM8 5v8l4-3 4 3V5',
'M3 3v18h18M8 16v-4m5 4V5m5 11V9',
'M9 4 3 10l6 6M3 10h11a7 7 0 0 1 7 7v3',
'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17M15 5v17'];
const glyph=i=>`<svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[i]}"/></svg>`;
document.querySelectorAll('.navicon').forEach((span,i)=>span.innerHTML=glyph([0,1,16,27,3][i]));
$('findAtlas').innerHTML=glyph(4);
document.querySelector('header [data-tab=favorites]').innerHTML=glyph(5);
$('treeFamily').insertAdjacentHTML('afterbegin',glyph(10));
$('treeAtlas').insertAdjacentHTML('afterbegin',glyph(27));
$('treeTabs').onchange=event=>{
  event.target.focus({preventScroll:true});
  switchSection(event.target.value);
};
const sections=$('sections');
sections.querySelectorAll(':scope > button').forEach((item,i)=>{
  item.insertAdjacentHTML('afterbegin',glyph([18,19,21][i]));
  item.insertAdjacentHTML('beforeend',glyph(6));
});
$('moreMenu').innerHTML=glyph(20);
$('moreMenu').onclick=()=>sections.showModal();
sections.addEventListener('click',event=>{
  if(event.target.closest('button'))sections.close();
  else if(event.target===sections){
    const r=sections.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)sections.close();
  }
},true);
function focusAtlas(active){
  document.body.classList.toggle('atlas-focus',active);
  $('exitAtlas').hidden=!active;
  $(active?'exitAtlas':'moreMenu').focus({preventScroll:true});
}
$('focusAtlas').onclick=()=>focusAtlas(true);
$('exitAtlas').onclick=()=>focusAtlas(false);

const portraitIndex=new Map();
for(const [sheet,cuts,ids,columns] of portraitSheets){
  ids.split(' ').forEach((id,n)=>{
    const row=Math.floor(n/4), top=cuts[row], height=cuts[row+1]-top;
    const total=cuts[3];
    const edges=columns?.[row]||[0,1,2,3,4],col=n%4;
    const left=edges[col],width=edges[col+1]-left;
    portraitIndex.set(id,{sheet,x:100*left/(edges[4]-width),width:100*edges[4]/width,
      y:100*top/(total-height),height:100*total/height});
  });
}
function portrait(p){
  const cell=portraitIndex.get(p.id);
  if(!cell)return `<span class="portrait initial" aria-hidden="true">${esc(p.name[0])}</span>`;
  const {sheet,x,y,width,height}=cell;
  return `<span aria-hidden="true" class="portrait" data-art="${p.id}" style="--sheet:url(icons/${sheet}.webp);--x:${x}%;--art-width:${width}%;--height:${height}%;--y:${y}%"></span>`;
}

function tile(o){
  return `<button class="tile" data-person="${o.id}">${portrait(o)}<b>${esc(directory.personName(o))}</b></button>`;
}
function episodeArt(episode,zoom=false){
  const item={id:'episode-'+episode.id,name:episode.title};
  if(!portraitIndex.has(item.id))return '';
  return zoom?artwork(item):portrait(item);
}
function artwork(o){
  return portraitIndex.has(o.id)?`<button class="zoom-art" data-zoom="${o.id}" data-title="${esc(o.name)}" aria-label="Увеличить изображение · ${esc(o.name)}">${portrait(o)}${glyph(21)}</button>`:portrait(o);
}
document.addEventListener('click',event=>{
  const source=event.target.closest('[data-zoom]');
  if(!source)return;
  const id=source.dataset.zoom;
  const o={id,name:source.dataset.title};
  const dialog=document.createElement('dialog');
  dialog.className='enlarged';
  dialog.setAttribute('aria-label',o.name);
  dialog.innerHTML=`<form method="dialog" class="home-line"><h2>${esc(o.name)}</h2><button>Закрыть</button></form>${portrait(o)}`;
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
});
function personRow(o,label=o.role){
  return `<button class="person-row" data-person="${esc(o.id)}">${portrait(o)}<span><b>${esc(o.name)}</b><small>${esc(label)}</small></span>${glyph(6)}</button>`;
}
function nearestFamily(o){
  const close=(o.parents.length?o.parents:o.kids).slice(0,2);
  return `${close.length?`<h3>${o.parents.length?'Родители':'Дети'}</h3>${close.map(i=>personRow(D[i])).join('')}`:''}
    ${o.alt.map(a=>`<p class="muted">Другая версия · ${esc(a.note)}</p>`).join('')}`;
}
let profileTab='card', depth=0;
const session=Date.now();
history.scrollRestoration='manual';
function treeState(){
  if(!['parts','kin'].includes(tab)&&!(tab==='personal'&&personalDiagram()))return;
  const root=$('v-'+tab),frame=root.querySelector('.zoom-window');
  return {
    branch,legend:root.querySelector('.legend-toggle')?.getAttribute('aria-expanded'),
    query:root.querySelector('.tree-nav input')?.value,
    loaded:[...root.querySelectorAll('[data-overview][data-loaded]')].map(d=>d.dataset.overview),
    left:frame?.scrollLeft,
    paths:[...root.querySelectorAll('[data-expand]:has(+ .nested > *)')].map(b=>[
      b.closest('[data-overview]')?.dataset.overview,b.dataset.path,b.getAttribute('aria-expanded')==='true'
    ]),
    opened:[...root.querySelectorAll('details')].map(d=>d.open),
    pair:root.querySelector('#kinLookup')?.snapshot()
  };
}
function restoreTree(state){
  if(!state)return;
  const root=$('v-'+tab);
  if(tab==='kin'&&state.pair)$('kinLookup').restore(state.pair);
  if(tab!=='personal'||personalDiagram()){
    if(tab==='parts')for(const group of state.loaded)loadGroup($('ov-'+group));
    root.querySelectorAll('details').forEach((d,i)=>d.open=!!state.opened[i]);
    const legend=root.querySelector('.legend-toggle');
    if(legend&&legend.getAttribute('aria-expanded')!==state.legend)legend.click();
    for(const [group,path,expanded] of state.paths){
      const panel=group?$('ov-'+group):root;
      const toggle=panel.querySelector(`[data-path="${CSS.escape(path)}"]`);
      if(!toggle)continue;
      toggleBranch(toggle);
      if(!expanded)toggleBranch(toggle);
    }
    window.restoreDiagram(root,state);
  }
}
function cardFilters(){
  return {order:$('directorySort').value,view:$('directoryViews').querySelector('[aria-pressed=true]')?.dataset.view,
    kinds:[...on],query:$('q').value,group:$('group').value,verify:$('verify').value,multi:$('multipleKinds').checked};
}
function restoreFilters(filters){
  if(filters.view)directory.restoreView(filters.view);
  $('directorySort').value=filters.order;
  on=new Set(filters.kinds);
  $('q').value=filters.query;
  $('group').value=filters.group;
  $('verify').value=filters.verify;
  $('multipleKinds').checked=filters.multi;
  renderLegend();
}
const filtersPanel=$('filtersPanel');
let originalFilters;
const plurals=new Intl.PluralRules('ru');
function refreshFilters(count){
  const n=[on.size<Object.keys(K).length,$('group').value,$('verify').value].filter(Boolean).length;
  $('openFilters').innerHTML=glyph(19)+(n?'<span>'+n+'</span>':'');
  $('openFilters').setAttribute('aria-label',n?'Фильтры, активно '+n:'Фильтры');
  const unit={one:'результат',few:'результата',many:'результатов'}[plurals.select(count)];
  $('applyFilters').textContent='Показать '+count+' '+unit;
}
$('openFilters').onclick=()=>{
  originalFilters=cardFilters();
  filtersPanel.showModal();
};
function cancelFilters(){
  restoreFilters(originalFilters);
  filtersPanel.close();
  renderCards();
}
$('closeFilters').onclick=cancelFilters;
filtersPanel.oncancel=e=>{e.preventDefault();cancelFilters()};
function previewFilters(){
  refreshFilters(directory.filteredCards().length);
}
$('filterKinds').onclick=e=>{
  const button=e.target.closest('[data-kind]');
  if(!button)return;
  selectKind(button.dataset.kind);
  previewFilters();
};
filtersPanel.onchange=e=>{
  if(e.target===$('multipleKinds')&&!e.target.checked&&on.size>1){
    on=new Set(Object.keys(K));
    renderLegend();
  }
  previewFilters();
};
$('clear').onclick=()=>{
  resetFilters();
  previewFilters();
};
$('applyFilters').onclick=()=>{
  filtersPanel.close();
  renderCards();
  window.scrollTo(0,0);
};
function returnLink(link){
  if(link?.dataset.placeRef&&!link.closest('#v-facts'))return {placeRef:link.dataset.placeRef,dialog:!!link.closest('dialog.episode')};
  if(link?.id==='treeAtlas')return {atlasEntry:link.id};
  if(!link||!link.closest('#v-'+tab))return;
  const top=link.getBoundingClientRect().top;
  if(link.matches('[data-person]')&&link.closest('.zoom-window,#kinLookup')){
    const links=$('v-'+tab).querySelectorAll('[data-person]');
    return {node:[...links].indexOf(link),id:link.dataset.person};
  }
  if((tab==='cards'||tab==='facts')&&link.matches('.tile'))return {top,person:link.dataset.person,picture:link.dataset.picture};
  if(link.matches('#readerContent .name-link'))return {top,name:[...$('readerContent').querySelectorAll('.name-link')].indexOf(link)};
  const fact=link.closest('[data-fact]');
  if(fact&&link.matches('.quick-person'))return {top,fact:fact.dataset.fact,index:[...fact.querySelectorAll('.quick-person')].indexOf(link)};
}
function restoreLink(saved){
  if(!saved)return;
  if(saved.placeRef){
    const root=saved.dialog?document.querySelector('dialog.episode[open]'):$('profile');
    root?.querySelector('[data-place-ref="'+CSS.escape(saved.placeRef)+'"]')?.focus({preventScroll:true});
    return;
  }
  if(saved.node!=null){
    const target=$('v-'+tab).querySelectorAll('[data-person]')[saved.node];
    if(target?.dataset.person===saved.id)target.focus({preventScroll:true});
    return;
  }
  let link;
  if(saved.picture)link=$('v-facts').querySelector('[data-picture="'+CSS.escape(saved.picture)+'"]');
  if(saved.person)link=$('v-cards').querySelector(`.tile[data-person="${CSS.escape(saved.person)}"]`);
  if(saved.name!=null)link=$('readerContent')?.querySelectorAll('.name-link')[saved.name];
  if(saved.fact)link=$('v-facts').querySelector(`[data-fact="${CSS.escape(saved.fact)}"]`)?.querySelectorAll('.quick-person')[saved.index];
  if(link?.getClientRects().length){
    window.scrollBy(0,link.getBoundingClientRect().top-saved.top);
    link.focus({preventScroll:true});
  }
}
const tabScreens=new Map();
let restoringScreen=false,lastControl;
function primarySection(){
  return tab==='personal'&&standaloneTree()?'great':primaryTabs[tab];
}
// Clicking the fixed bar moves focus before the click reaches the router.
document.addEventListener('focusin',event=>{
  if(event.target.closest('main')&&!event.target.closest('dialog,#worldTabs'))lastControl=event.target;
});
const controls='button,input,select,textarea,summary,[tabindex]';
function focusState(link){
  if(link===$('treeTabs'))return {id:link.id};
  const dialog=link?.closest('dialog.episode');
  const root=dialog||$('v-'+(tab==='stats'?'study':tab));
  if(!root?.contains(link))return;
  return {dialog:!!dialog,id:link.id,index:[...root.querySelectorAll(controls)].indexOf(link)};
}
function restoreFocus(saved){
  if(!saved)return;
  const root=saved.dialog?document.querySelector('dialog.episode[open]'):$('v-'+(tab==='stats'?'study':tab));
  const control=saved.id?$(saved.id):root?.querySelectorAll(controls)[saved.index];
  control?.focus({preventScroll:true});
}

// Search and episodes can lead to another page. Their contents are rebuilt on Back.
function openLayer(dialog){
  if(!restoringScreen&&dialog.id!=='atlasSearchPanel')saveScreen();
  dialog.showModal();
  if(!restoringScreen){
    depth++;
    saveScreen(true);
  }
}
// Short dialogs sit over the live page. A transition from a preview to the full
// page replaces its temporary entry so Back still lands on the original node.
const transientLayers=[];
let layerId=0;
document.addEventListener('beforetoggle',event=>{
  const dialog=event.target;
  if(!dialog.matches('dialog')||!window.mnemTab||restoringScreen)return;
  if(event.newState==='closed'){
    // A click can open another dialog or navigate in the same event.
    setTimeout(()=>{
      if(dialog.open)return;
      const state=history.state;
      const top=transientLayers.at(-1);
      if(top?.dialog===dialog&&!top.closing){
        top.closing=true;
        history.back();
      }else if((dialog.matches('.episode')&&state?.episode)||
        (dialog.id==='atlasSearchPanel'&&state?.overlay&&!state.episode))history.back();
    },0);
    return;
  }
  if(dialog.matches('.episode,#atlasSearchPanel'))return;
  const previous=transientLayers.at(-1);
  if(previous&&!previous.dialog.open){
    previous.dialog=dialog;
    return;
  }
  if(!previous)saveScreen();
  const id=++layerId;
  transientLayers.push({id,dialog});
  history.pushState({...history.state,layer:id},'');
},true);

// A direction returns to its own page, without reopening a search or episode above it.
function switchWorld(button){
  if(button.hasAttribute('aria-current'))return;
  const saved=tabScreens.get(button.id);
  if(!saved){
    if(button.id==='treeAtlas')return openGeography({},button);
    return switchSection('great');
  }
  saveScreen(false,button);
  restoreScreen({...saved,depth:depth+1});
  if(tab!=='atlas'){
    const active=document.activeElement;
    const rect=active.getBoundingClientRect();
    if($('v-'+tab).contains(active)&&(rect.top<0||rect.bottom>document.querySelector('.primary-nav').getBoundingClientRect().top))
      active.scrollIntoView({block:'center'});
  }
  saveScreen(true);
}
for(const button of $('worldTabs').children)button.onclick=()=>switchWorld(button);

function switchPrimary(key){
  if(key==='great'&&primarySection()===key)return window.scrollTo(0,0);
  const saved=tabScreens.get(key);
  if(primarySection()!==key&&saved){
    if(tab==='library')window.savePlace?.();
    saveScreen();
    // Recreate the entries below a restored dialog so Back closes one layer.
    for(const frame of saved.slice(0,-1))writeScreen({...frame,depth:++depth},true);
    restoreScreen({...saved.at(-1),depth:depth+1});
    saveScreen(true);
    return;
  }
  if(key==='great'){
    let view;
    try{view=userStorage.local.getItem('mnem-tree')}catch{}
    if(view==='atlas')return openGeography({},document.querySelector('.bottom-tab[data-tab=great]'));
    if(view==='overview')view='parts';
    if(view==='close')view='personal';
    key=['personal','parts','kin'].includes(view)?view:'great';
  }
  switchSection(key);
}
function saveScreen(push=false,link=document.activeElement,atlas){
  if(restoringScreen)return;
  const top=transientLayers.at(-1);
  if(top&&history.state?.bookScope!==bookScope)transientLayers.length=0;
  else if(top&&!top.dialog.open){
    if(!push)return;
    transientLayers.pop();
    push=false;
  }
  if(link?.closest('.primary-nav,header'))link=lastControl;
  if(tab==='cards')cardsY=window.scrollY;
  const state={session,depth,tab,selected,mode,profileTab,tree:treeState(),y:window.scrollY,bookScope,
    atlas:tab==='atlas'?(atlas||window.geography.snapshot()):null,
    olive:tab==='great'?$('v-great').snapshot():null,
    order:tab==='personal'?profileOrder:null,
    saved:tab==='favorites'?window.savedNavigation.snapshot():null,
    stories:tab==='facts'?window.storyNavigation.snapshot():null,
    focus:focusState(link?.id==='treeAtlas'?lastControl:link),link:returnLink(link),episode:window.episodeNavigation?.snapshot(),
    comparison:tab==='personal'?directory.comparisonState():null,
    knowledge:(tab==='study'||tab==='stats')&&$('v-study').querySelector('.knowledge-details')?{
      expanded:[...$('v-study').querySelectorAll('details')].map(d=>d.open&&d.querySelector('summary').textContent),
      shown:$('v-study').querySelectorAll('.mistakes article').length
    }:null,
    expanded:tab==='personal'&&!personalDiagram()?[...$('profile').querySelectorAll('details')].map(d=>d.open):null,
    filters:tab==='cards'?cardFilters():null,
    search:tab==='home'?window.atlasPanel.homeQuery():null,
    overlay:window.atlasPanel.snapshot(),
    reader:window.readerNavigation?.snapshot()};
  const key=primarySection();
  if(key){
    const layers=Number(!!state.overlay)+Number(!!state.episode);
    // A profile opened from a tile needs the original selection beneath it on tab return.
    const frames=tabScreens.get(key)||[];
    const fromDirectory=state.order?.length&&frames[0]?.tab==='cards';
    const fromGrid=state.stories?.filters.picture&&frames[0]?.stories?.filters.gallery;
    const base=fromDirectory||fromGrid?1:state.stories?.filters.parents||0;
    const summary=frames[base];
    const fromProfile=state.tab==='personal'&&profileTab!=='card'&&summary?.tab==='personal'&&
      summary.profileTab==='card'&&summary.selected===selected&&summary.bookScope===bookScope;
    const stack=frames.slice(0,base+Number(fromProfile)+layers);
    stack.push(structuredClone(state));
    // Only browser history has a matching entry underneath the full-screen view.
    if(state.olive?.full)stack.at(-1).olive.full=false;
    if(state.atlas?.state.full)stack.at(-1).atlas.state.full=false;
    tabScreens.set(key,stack);
    if(key==='great'&&!layers){
      const saved=stack.at(-1);
      tabScreens.set(tab==='atlas'?'treeAtlas':'treeFamily',saved.link?.atlasEntry?{...saved,link:null}:saved);
    }
  }
  writeScreen(state,push);
}
function writeScreen(state,push){
  const url=location.pathname+location.search+(state.tab==='personal'?'#'+encodeURIComponent(state.selected):'');
  history[push?'pushState':'replaceState'](state,'',url);
}
function switchSection(t,story,olive){
  if(t==='personal')return go(selected,'tree');
  if(tab==='library')window.savePlace?.();
  const fromTree=tab==='personal'&&personalDiagram();
  const push=t!==tab||!!story||$('atlasSearchPanel').open;
  if(push){saveScreen();depth++}
  if(story)window.storyNavigation.select(story);
  if(fromTree&&t==='parts')branch=D[selected].group;
  if(t==='library'&&$('reader'))$('reader').hidden=true;
  show(t,olive);
  window.scrollTo(0,t==='cards'&&push?cardsY:0);
  if(olive&&tab==='great')$('v-great').querySelector('.olive-port').focus({preventScroll:true});
  saveScreen(push);
}
function previousScreen(){
  if(depth>0)history.back();
  else switchSection('cards');
}
window.addEventListener('popstate',event=>{
  const top=transientLayers.at(-1);
  if(top&&event.state?.layer!==top.id){
    // A second dialog may have opened while the previous close was in flight.
    if(top.closing&&top.dialog.open){
      top.closing=false;
      history.pushState({...history.state,layer:top.id},'');
      return;
    }
    transientLayers.pop();
    if(top.dialog.open){
      if(top.dialog===filtersPanel)cancelFilters();
      else top.dialog.close();
    }
    return;
  }
  if(tab==='library')window.savePlace?.();
  const prev=event.state;
  if(tab==='great'&&$('v-great').classList.contains('olive-full')&&prev?.tab==='great'&&
      !prev.olive?.full&&prev.session===session&&prev.bookScope===bookScope){
    depth=prev.depth;
    $('v-great').exitFull();
    saveScreen();
    return;
  }
  restoreScreen(prev);
  // Returning through history also changes which atlas page a direction resumes.
  if(tab==='atlas'&&prev?.atlas&&!prev.episode&&!prev.overlay)saveScreen();
});
function restoreScreen(prev){
  restoringScreen=true;
  try{restoreContent(prev)}finally{restoringScreen=false}
}
function restoreContent(prev){
  window.atlasPanel.dismiss();
  if(prev?.session!==session||prev.bookScope!==bookScope){
    depth=0;show('home');return;
  }
  if(tab==='cards')cardsY=window.scrollY;
  profileOrder=prev.order||[];
  depth=prev.depth;mode=prev.mode;profileTab=prev.profileTab;selected=prev.selected;
  if(prev.tab==='personal'&&directory.candidates().some(p=>p.id===selected))record(selected);
  if(prev.tree)branch=prev.tree.branch;
  if(prev.filters)restoreFilters(prev.filters);
  if(prev.search){
    $('homeSearch').value=prev.search.query;
    $('resultKind').value=prev.search.kind;
    window.atlasPanel.restoreHome(prev.search);
  }
  if(prev.saved)window.savedNavigation.restore(prev.saved);
  if(prev.stories)window.storyNavigation.restore(prev.stories);
  show(prev.tab,prev.olive);
  if(prev.atlas)window.geography.restore(prev.atlas);
  if(prev.stories)window.storyNavigation.expand(prev.stories);
  restoreTree(prev.tree);
  if(prev.comparison)directory.restoreComparison(prev.comparison);
  if(prev.knowledge&&$('v-study').querySelector('.knowledge-details')){
    $('v-study').querySelector('.mistakes')?.restoreCount(prev.knowledge.shown);
    $('v-study').querySelectorAll('details').forEach((d,i)=>{
      d.open=prev.knowledge.expanded[i]===d.querySelector('summary').textContent;
    });
  }
  if(prev.expanded)$('profile').querySelectorAll('details').forEach((d,i)=>d.open=!!prev.expanded[i]);
  if(prev.tab==='library'&&window.readerNavigation.restore(prev.reader))return;
  if(!prev.atlas)window.scrollTo(0,prev.y);
  if(prev.link?.atlasEntry)$('treeAtlas').focus({preventScroll:true});
  if(!prev.link?.dialog)restoreLink(prev.link);
  if(prev.overlay)window.atlasPanel.open(prev.overlay);
  window.episodeNavigation.restore(prev.episode);
  if(prev.link?.dialog)restoreLink(prev.link);
  if(!prev.link&&(prev.focus?.dialog||(!prev.atlas&&!prev.overlay)))restoreFocus(prev.focus);
}
function go(id,act='card',origin){
  if(!D[id])return;
  if(tab==='personal'&&selected===id&&act===profileTab&&standaloneTree())return;
  const push=tab!=='personal'||id!==selected||!!origin||$('atlasSearchPanel').open||
    standaloneTree()||(act==='tree'&&personalDiagram());
  if(push){
    saveScreen(false,origin);
    depth++;
    const results=origin?.closest('#out');
    if(!origin?.closest('.profile-links,.person-views')||id!==selected){
      profileOrder=results?[...results.querySelectorAll('.tile[data-person]')].map(b=>b.dataset.person):[];
    }
  }
  profileTab=act;
  mode='family';
  record(id);
  show('personal');
  window.scrollTo(0,0);
  saveScreen(push);
  if(!standaloneTree())$('goBack')?.focus({preventScroll:true});
}
function openGreatTree(id){
  switchSection('great',null,{id,fitting:true});
}
function personViews(o,leaveSheet){
  const preview=!!leaveSheet;
  const views=document.createElement('nav');
  views.className='person-views';
  views.setAttribute('aria-label','Персонаж · '+o.name);
  const make=(label,action,active=false)=>{
    const b=document.createElement('button');
    b.className='control';
    b.textContent=label;
    if(active)b.setAttribute('aria-current','page');
    b.onclick=()=>{if(!active)action(b)};
    views.append(b);
    return b;
  };
  const card=make('Карточка',b=>preview?leaveSheet(o.id,'card'):go(o.id,'card',b),!preview&&profileTab==='card');
  const family=make(preview?'В центр':'Древо',b=>preview?leaveSheet(o.id,'tree'):go(o.id,'pedigree',b),!preview&&personalDiagram());
  if(preview){
    card.id='fullCard';
    family.id='centerTree';
    family.setAttribute('aria-label','В центр древа');
  }else family.dataset.act='pedigree';
  make('Великое древо',()=>preview?leaveSheet(o.id,'great'):openGreatTree(o.id));
  return views;
}
function treePerson(o){
  $('profile').innerHTML=`
    <div class="home-line">
      <button id="goBack">← Назад</button>
      <strong title="${esc(o.name)}">${esc(o.name)}</strong>
      <button id="familyCompare">Как связаны</button>
    </div>
`;
  $('familyCompare').onclick=()=>openPair(o.id);
  $('profile').append(personViews(o));
}
function standaloneTree(){
  return profileTab==='tree';
}
function personalDiagram(){
  return standaloneTree()||profileTab==='pedigree';
}
function mountPager(){
  if(!profileOrder.length)return;
  const allowed=new Set(directory.candidates().map(o=>o.id));
  const order=profileOrder.filter(id=>allowed.has(id));
  const index=order.indexOf(selected);
  if(index<0||order.length<2)return;
  const identity=$('profile').querySelector('.identity');
  identity.insertAdjacentHTML('afterend',`<div class="profile-pager">
    <button aria-label="Предыдущий персонаж" ${index===0?'disabled':''}>${glyph(7)}</button>
    <span aria-live="polite">${index+1} / ${order.length}</span>
    <button aria-label="Следующий персонаж" ${index===order.length-1?'disabled':''}>${glyph(6)}</button>
  </div>`);
  const pager=identity.nextElementSibling;
  function step(delta){
    const id=order[index+delta];
    if(!id)return;
    record(id);
    show('personal');
    window.scrollTo(0,0);
    saveScreen();
    const buttons=$('profile').querySelectorAll('.profile-pager button');
    const target=buttons[delta===1?1:0];
    (target?.disabled?buttons[delta===1?0:1]:target)?.focus({preventScroll:true});
  }
  pager.firstElementChild.onclick=()=>step(-1);
  pager.lastElementChild.onclick=()=>step(1);
  let start;
  identity.ontouchstart=pager.ontouchstart=e=>{
    const t=e.touches[0];
    start=e.touches.length===1&&t.clientX>24&&t.clientX<innerWidth-24?t:null;
  };
  identity.ontouchmove=pager.ontouchmove=e=>{
    if(start&&(e.touches.length!==1||Math.abs(e.touches[0].clientY-start.clientY)>45))start=null;
  };
  identity.ontouchcancel=pager.ontouchcancel=()=>{start=null};
  identity.ontouchend=pager.ontouchend=e=>{
    if(!start)return;
    const end=e.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
    start=null;
    if(Math.abs(dx)<48||Math.abs(dx)<2*Math.abs(dy))return;
    if(e.cancelable)e.preventDefault();
    step(dx<0?1:-1);
  };
}
function atlasPlaces(box,{person,version,versions=[version]}){
  // A chapter can contain several sections with different reading permissions.
  const list=document.createElement('details');
  const summary=document.createElement('summary');
  list.append(summary);
  const seen=new Set();
  function add(name,row){
    const ref=Atlas.key(name,row);
    if(seen.has(ref))return;
    seen.add(ref);
    const link=document.createElement('button');
    link.className='control';
    link.dataset.placeRef=ref;
    link.textContent=name+' · '+atlasAddress(row)+(row.binding==='контекст'?' · контекст':'');
    link.onclick=()=>window.openGeography({name,book:row.book,ref},link);
    list.append(link);
  }
  if(person){
    const view=Atlas.select(bookScope?[bookScope]:undefined);
    for(const fact of AtlasData.facts){
      if(fact.person!==person)continue;
      for(const ref of fact.refs){
        const row=view.resolve(ref);
        if(row)add(fact.place,row);
      }
    }
    versions=DATA.episodes.flatMap(e=>e.versions)
      .filter(v=>(!bookScope||bookScope===v.book)&&v.people.includes(person));
  }
  const sources=new Set(versions.map(v=>v.book+'|'+v.id));
  for(const {name,mentions} of AtlasData.entries){
    for(const row of mentions){
      if(row.role!=='омоним'&&sources.has(row.book+'|'+row.version))add(name,row);
    }
  }
  const count=list.childElementCount-1;
  summary.textContent='Атлас · адреса мест · '+count;
  if(count)box.append(list);
}
function renderPersonal(){
  const o=D[selected];
  if(standaloneTree())treePerson(o);
  else{
    $('profile').innerHTML=`<div class="home-line"><button id="goBack">← Назад</button><button data-fav="${o.id}"></button></div>
      <div class="identity">${artwork(o)}<div><h2>${esc(directory.personName(o))}</h2>${esc(K[o.k])}</div></div>
      <div class="directory-card"></div>`;
    $('profile').querySelector('.home-line').after(personViews(o));
    if(profileTab==='card')mountPager();
    directory.mount(o,$('profile').querySelector('.directory-card'));
    if(profileTab==='card')atlasPlaces($('profile'),{person:o.id});
  }
  $('goBack').onclick=previousScreen;
  $('personaltree').hidden=!personalDiagram();
  if(personalDiagram())renderDiagram();
  else $('personaltree').replaceChildren();
}
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
  if(!$('exitAtlas').hidden)focusAtlas(false);
  else if(tab==='personal')previousScreen();
});

$('closeOptions').onclick=()=>$('options').close();
function familyList(o){
  const siblings=kinship.siblings(o).map(s=>s.id);
  const related=o.related.filter(([,role])=>role!=='брат'&&role!=='сестра');
  const co=unique(o.kids.flatMap(id=>D[id].parents)).filter(id=>id!==o.id);
  const rows=[];
  function group(label,ids,body,expanded=false){
    if(!ids.length)return;
    const content=body||chips(ids);
    rows.push(expanded||ids.length<=3?box(label,content):
      `<details class="relbox"><summary>${label} · ${ids.length}</summary>${content}</details>`);
  }
  group(o.alt.length?'Родители · основная версия':'Родители',o.parents,o.parents.map(id=>personRow(D[id])).join(''),true);
  group('Другие версии происхождения',o.alt,o.alt.map(a=>
    `<div class="familyrow">${chips(a.parents)} <span class="muted">${esc(a.note)}</span></div>`).join(''),true);
  group('Супруги и возлюбленные',o.partners);
  group('Дети',o.kids,kidGroups(o).map(g=>
    `<div class="familyrow"><div class="muted">${g.other.length?'Другой родитель '+chips(g.other):'Другой родитель не указан или особое происхождение'}</div>${chips(g.ids)}</div>`).join(''));
  group('Дети в других версиях',o.altKids,alternateChildren(o),true);
  group('Братья и сёстры, включая неполнородных',siblings);
  group('Другие родители общих детей',co);
  group('Другие связи',related,related.map(([id,label])=>
    `<div>${chip(id)} <span class="muted">${esc(label)}</span></div>`).join(''));
  if(!bookScope){
    const unplaced=[];
    for(const [field,title] of [['parents','Родители'],['kids','Дети'],['partners','Пары']]){
      const ids=o[field].filter(id=>!Object.keys(B).some(book=>kinship.graph(book).get(o.id)?.[field].includes(id)));
      if(ids.length)unplaced.push('<div class="familyrow">'+title+' · '+chips(ids)+'</div>');
    }
    if(unplaced.length)rows.push(box('Только в общей схеме',
      '<p class="muted">Для этих связей в справочнике нет привязки к отдельной книге Фрая или Куна.</p>'+unplaced.join('')));
  }
  if(o.familyNotes?.length)rows.push(box('По книгам',o.familyNotes.map(n=>
    '<p><b>'+esc([...n.books].filter(b=>!bookScope||bookScope===b).map(b=>B[b]).join(' · '))+'</b> '+esc(n.text)+'</p>').join('')));
  return rows.length?rows.join(''):'<p class="muted">В выбранных книгах родственные связи не указаны.</p>';
}
