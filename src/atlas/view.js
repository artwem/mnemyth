'use strict';

window.createAtlas = (main, navigation, {art, library, canRead, importBooks, excerpt} = {}) => {
const all = Object.keys(Atlas.books);
let s, v;
// A history entry may restore a place, never permission to see spoilers.
let disclosed=false, pending=null;
const restricted=()=>navigation.restricted?.()===true;
const app=!!navigation.open;
const initial = book=>({page:'intro',books:book?[book]:all,frame:app?1:0,zoom:app?1:0,map:'earth',deep:false,info:false,name:'',ref:''});
function esc(text) {
  return String(text??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
}
function btn(label,action,value='',attrs='') {
  return '<button data-act="'+esc(action)+'" data-value="'+esc(value)+'" '+attrs+'>'+esc(label)+'</button>';
}
const pressed = yes=>'aria-pressed="'+!!yes+'"';

const helpers={btn,esc,pressed,art,integrated:!!navigation.open};
const {earth,earthAction}=AtlasEarth(helpers);
const {cosmos,cosmosAction}=AtlasCosmos(helpers);
const {plan,planAction}=AtlasPlans(helpers);
const {landscape,card,routes,source,address}=AtlasCards({...helpers,canRead,library});
function intro() {
  return '<div class="hero"><div class="kicker">Географический атлас</div><h1>Земля и мир мифов</h1>'+
    landscape()+'<p>Здесь есть спойлеры. Вы увидите события из всех глав выбранных книг, даже непрочитанных.</p>'+
    filter()+btn('Открыть атлас','start','','class="primary"')+
    (library?library()+'<p class="meta">Автономный макет · Схемы временные. Книги и выбор останутся в памяти до перезагрузки.</p>':btn('← Назад','back'))+'</div>';
}
function filter() {
  return (navigation.restricted?'<small>Книги только для атласа</small>':'')+
    '<select aria-label="Книги атласа" id="filter">'+[['','Все четыре книги'],...Object.entries(Atlas.books)]
      .map(([id,title])=>'<option value="'+id+'" '+(id===(s.books.length===1?s.books[0]:'')?'selected':'')+'>'+title+'</option>').join('')+'</select>';
}
function toolbar() {
  const back = navigation.hasBack() ? btn('← Назад','back') : '';
  if(app){
    const local=(s.books.length===1?s.books[0]:'')!==navigation.scope();
    const search='<input type="search" aria-label="Название" placeholder="Место" data-act="search" value="'+esc(s.page==='search'?s.query:'')+'">';
    const controls='<details class="map-menu"><summary aria-label="Меню атласа">•••</summary><div>'+
      filter()+btn('Справка','info','',pressed(s.info))+
      (['map','plan'].includes(s.page)?btn('Метки','overlay','',pressed(!s.hideOverlay)):'')+
      '</div></details>';
    const warning=s.filtered?'<aside class="notice">'+esc(navigation.mode())+' · '+(v.search().length?'Только подтверждённые места.':'Нет доступных мест.')+
      '<details><summary>Показать скрытое</summary>Возможны спойлеры. Защита отключится до выхода из атласа. '+
      btn('Временно открыть атлас','start')+'</details></aside>':
      restricted()?'<aside class="notice">Защита временно отключена '+btn('Включить','protect')+'</aside>':'';
    return '<div class="map-bar">'+(navigation.hasBack()?btn('←','back','','aria-label="Назад"'):'')+search+controls+
      btn(s.full?'Выйти':'⛶','full','',s.full?'':'aria-label="На весь экран"')+'</div>'+
      (local||s.books.length===1?'<div class="notice">'+(local?'Только в атласе · ':'')+(s.books.length===1?Atlas.books[s.books[0]]:'Все книги')+'</div>':'')+
      (s.info?'<p class="meta">Выбери метку на карте или место в списке. Подробности и источники есть в карточке. Книга атласа действует только здесь.</p>':'')+
      warning+'<nav class="map-tabs">'+btn('Земля','map','earth',pressed(s.page==='map'&&s.map==='earth'))+
      btn('Мир мифов','map','cosmos',pressed(s.page==='map'&&s.map==='cosmos'))+
      btn('Путешествия','routes','',pressed(s.page==='routes'))+'</nav>';
  }
  if (['source','reader','person','version'].includes(s.page)) return '<nav>'+back+'</nav>';
  return '<nav>'+back+btn('Поиск','search')+btn('Пути','routes')+btn('Справка','info','',pressed(s.info))+
    (art&&['map','plan'].includes(s.page)?btn('Метки','overlay','',pressed(!s.hideOverlay)):'')+'</nav>'+
    filter();
}
function maps() {
  return (app?'':'<nav>'+btn('Земля','map','earth',pressed(s.map==='earth'))+
    btn('Мир мифов','map','cosmos',pressed(s.map==='cosmos'))+'</nav>')+
    (s.name?btn('◆ '+s.name,'selected',s.name,'data-sense="'+esc(s.sense)+'"'):'')+
    (s.map==='earth'?earth(s,v):cosmos(s,v))+(library?'<details><summary>Локальные книги</summary>'+library()+'</details>':'');
}
const panoramas=new Map(Object.entries(AtlasData.graphics).filter(([id])=>id.startsWith('p'))
  .map(([id,item])=>[item.place,id]));
function results() {
  const list = v.search(s.query);
  return '<p class="meta" role="status">'+(list.length?'Найдено · '+list.length:'Ничего не найдено. Проверьте написание.')+'</p>'+
    list.map(name=>{
      const label=name==='Ида (Фригия)'?'Ида (Фригия) · Троада':name;
      const image=!s.filtered&&art&&art({id:panoramas.get(name)});
      const thumb=image?'<img loading="lazy" width="96" height="48" src="assets/atlas/'+image.thumb+'" alt="">':'';
      return '<button class="result" data-act="result" data-value="'+esc(name)+'">'+thumb+esc(label)+'</button>';
    }).join('');
}
function content() {
  if(s.filtered&&!v.search().length&&s.page!=='search')return '';
  switch(s.page) {
    case 'map': return maps();
    case 'card': return card(s,v);
    case 'plan': return plan(s,v);
    case 'search': return app?'<div id="results">'+results()+'</div>':'<h1>Поиск мест</h1><input type="search" aria-label="Название" value="'+esc(s.query)+'"><div id="results">'+results()+'</div>';
    case 'routes': return routes(s,v);
    case 'source': return source(s,v);
    case 'version': {
      const episode=DATA.episodes.find(e=>e.id===s.episode);
      const version=episode.versions.find(x=>x.id===s.version);
      return '<h1>'+esc(episode.title)+'</h1><p>'+esc(Atlas.books[version.book])+'</p><p>'+esc(version.summary)+'</p>'+
        version.people.map(id=>btn(DATA.people.find(p=>p.id===id).name,'character',id,'data-book="'+esc(version.book)+'"')).join('')+
        '<p class="meta">Полная карточка недоступна с текущим выбором книг или защитой от спойлеров.</p>';
    }
    case 'reader': return '<h1>'+esc(address(s.row))+'</h1>'+s.excerpt;
    case 'person': {
      const person=DATA.people.find(x=>x.id===s.person);
      const p=navigation.people?navigation.people(s.books[0]).find(x=>x.id===s.person)||{name:person.name,role:''}:person;
      return '<h1>'+esc(p.name)+'</h1><p>'+esc(p.role)+'</p>'+
        (restricted()?'<p class="meta">Карточка открыта только в атласе.</p>':navigation.open?'<p class="meta">Краткая карточка по книге атласа. В справочнике выбрана другая книга.</p>':'')+
        DATA.episodes.flatMap(e=>e.versions)
        .filter(x=>s.books.includes(x.book)&&x.people?.includes(p.id)).slice(0,6)
        .map(x=>'<article><small>'+Atlas.books[x.book]+'</small><p>'+esc(x.summary)+'</p></article>').join('');
    }
  }
}
let lastFocused;
main.addEventListener('focusin',event=>{lastFocused=event.target});
function remember(el=main.getRootNode().activeElement||lastFocused) {
  const matches = el?.dataset.act ? Array.from(main.querySelectorAll('button')).filter(b=>
    b.dataset.act===el.dataset.act && b.dataset.value===el.dataset.value) : [];
  return {search:el?.type==="search",act:el?.dataset.act,value:el?.dataset.value,index:matches.indexOf(el),y:scrollY,
    open:Array.from(main.querySelectorAll('details'),d=>d.open)};
}
function render(pos) {
  s.filtered=restricted()&&!disclosed;
  v=Atlas.select(s.books,s.filtered?navigation.access():undefined);
  if(s.filtered){
    const missing=s.name&&!v.search().includes(s.name);
    if(missing)Object.assign(s,{name:'',sense:'',earthCenter:'',earthPreview:'',zoom:1,frame:1});
    if((s.page==='card'&&missing)||(s.page==='plan'&&!v.graphic(s.plan))||
      (s.page==='source'&&!v.resolve(s.ref)&&!v.graphic(s.ref))||['version','person'].includes(s.page))s.page='map';
    if(!v.resolve(s.ref)&&!v.graphic(s.ref))s.ref='';
  }
  navigation.fullscreen?.(!!s.full);
  main.innerHTML=s.page==='intro'?intro():toolbar()+content();
  if(s.page==='card'&&!restricted()){
    const star=app&&window.materialStar?.({type:'place',key:s.name});
    if(star)main.querySelector('h1').after(star);
    if(!pos)navigation.visit?.(s.name);
  }
  if (!pos) {
    scrollTo(0,0);
    (s.page==='search'?main.querySelector('input[type=search]'):main).focus({preventScroll:true});
    return;
  }
  main.querySelectorAll('details').forEach((d,i)=>{if(pos.open[i]) d.open=true;});
  const candidates=Array.from(main.querySelectorAll('button')).filter(b=>b.dataset.act===pos.act&&b.dataset.value===pos.value);
  const el=(pos.search&&main.querySelector("input[type=search]"))||candidates[pos.index]||candidates[0]||main.querySelector('#filter')||main;
  scrollTo(0,pos.y);
  el.focus({preventScroll:true});
  if (el.tagName==='BUTTON') {
    el.classList.add('restored');
    el.onblur=()=>el.classList.remove('restored');
    const rect=el.getBoundingClientRect();
    if(rect.top<(app&&!el.closest('.map-bar')?54:0)||rect.bottom>innerHeight-80) el.scrollIntoView({block:'center'});
  }
}

function snapshot(pos=remember()) {
  return pending||{state:s,pos};
}
function restore(saved) {
  if(restricted()&&!disclosed&&!saved.state.filtered){
    pending=saved;
    s=initial(saved.state.books.length===1?saved.state.books[0]:'');
    s.page='map';
    return render();
  }
  pending=null;
  const child=s;
  s=saved.state;
  if(s.page==='map'&&!(s.map==='cosmos'&&s.deep)&&child?.page==='card'&&child.name===s.name&&child.ref) {
    const previous=Atlas.select(s.books);
    if(previous.resolve(child.ref)||previous.graphic(child.ref)) s.ref=child.ref;
  }
  render(saved.pos);
}
function go(changes,pos) {
  navigation.save(snapshot(pos));
  pending=null;
  s={...s,fullEntry:false,...changes};
  render();
  navigation.push();
}
function update(pos) {
  render(pos);
  navigation.changed?.();
}
function showMap(map,locate=false) {
  s.earthPreview='';
  const name=s.name;
  if(map==='earth' && locate) {
    s.earthCenter='';
    s.earthGroup='';
    s.frame=1;
  }
  s.map=map;
  if(map==='earth' && name==='Земля') Object.assign(s,{frame:app?1:0,zoom:app?1:0,name:'',sense:''});
  if(map==='earth' && name==='Олимп' && (s.frame!==1||s.earthCenter&&s.earthCenter!==name))
    Object.assign(s,{frame:1,zoom:1,earthCenter:''});
  if(map==='earth' && name && name!=='Земля' && !s.zoom) Object.assign(s,{frame:1,zoom:1});
  if(map==='earth' && (name.startsWith('Фасис')||name==='Колхида')) Object.assign(s,{frame:2,zoom:1});
  update();
}
main.oninput=e=>{
  if(e.target.type==='search') {
    if(s.page!=='search')return go({page:'search',query:e.target.value});
    s.query=e.target.value;
    main.querySelector('#results').innerHTML=results();
    navigation.changed?.();
  }
};
main.onchange=e=>{
  if(e.target.id==='books') return importBooks(e.target);
  if(e.target.id==='filter') {
    pending=null;
    s.books=e.target.value?[e.target.value]:all;
    const next=Atlas.select(s.books,s.filtered?navigation.access():undefined);
    if(app){
      if(['source','person','version'].includes(s.page))s.page='map';
      if(s.name&&!next.search().includes(s.name)&&s.page==='map')Object.assign(s,{name:'',sense:'',earthCenter:'',zoom:1,frame:1});
      s.earthPreview='';
    }
    if(!next.resolve(s.ref)&&!next.graphic(s.ref)) s.ref='';
    render();
    (main.querySelector('.map-menu summary')||main.querySelector('#filter')).focus();
    navigation.changed?.();
  }
};
main.addEventListener('keydown',e=>{
  if(app&&e.key==='Enter'&&e.target.type==='search'){
    if(s.page==='search')main.querySelector('.result')?.click();
    else go({page:'search',query:''});
    return;
  }
  if(e.key!=='Escape')return;
  const menu=main.querySelector('.map-menu[open]');
  if(menu){menu.open=false;menu.querySelector('summary').focus();return}
  if(e.target.type==='search'&&e.target.value)return;
  const close=main.querySelector('[data-act=earth-dismiss]');
  if(close) close.click();
  else navigation.back();
});
main.onclick=async e=>{
  const menu=main.querySelector('.map-menu[open]');
  if(menu&&!menu.contains(e.target))menu.open=false;
  const el=e.target.closest('[data-act]');
  if(!el) return;
  const {act,value,sense}=el.dataset;
  const pos=remember(el);
  switch(act) {
    case 'full':
      if(!s.full)return go({full:true,fullEntry:true},pos);
      if(s.fullEntry)return navigation.back();
      s.full=false;
      return update(pos);
    case 'protect':
      disclosed=false;
      s=initial(navigation.scope());
      s.page='map';
      return update();
    case 'start':
      if(restricted())disclosed=true;
      else navigation.accepted=true;
      if(pending){
        restore(pending);
        return navigation.changed?.();
      }
      if(app)return update();
      s.page=s.name&&Atlas.select(s.books).search().includes(s.name)?'card':'map';
      if(s.page==='map') s.name='';
      return update();
    case 'back': return navigation.back();
    case 'search': if(app&&s.page==='search')return; return go({page:'search',query:''},pos);
    case 'journey': return go({page:'routes',journey:value},pos);
    case 'routes': return go({page:'routes',journey:''},pos);
    case 'earth-preview':
    case 'earth-dismiss': {
      s.earthPreview=act==='earth-preview'&&s.earthPreview!==value?value:'';
      render({...pos,act:'earth-preview',index:0});
      const preview=main.querySelector('.earth-preview');
      if(preview) {
        preview.focus({preventScroll:true});
        preview.scrollIntoView({block:'nearest'});
      }
      return navigation.changed?.();
    }
    case 'overlay':
    case 'info':
      if(act==='overlay'){s.earthPreview='';s.hideOverlay=!s.hideOverlay}
      else s.info=!s.info;
      if(menu){pos.open[0]=false;pos.act=''}
      update(pos);
      if(menu)main.querySelector('.map-menu summary').focus({preventScroll:true});
      return;
    case 'plans': s.hidePlans=!s.hidePlans; return update(pos);
    case 'person': return go({page:'person',person:value},pos);
    case 'episode':
    case 'character':
      el.focus({preventScroll:true});
      if(navigation.open(el.dataset)) return;
      return go(act==='character'?{page:'person',person:value,books:[el.dataset.book]}:
        {page:'version',episode:value,version:el.dataset.version},pos);
    case 'scene':
      s.ref=value;
      return update(pos);
    case 'map':
      if(s.page!=='map')go({page:'map',map:value,deep:false},pos);
      return showMap(value);
    case 'locate':
      go({page:'map',map:value,deep:false},pos);
      return showMap(value,true);
    case 'deep': return go({page:'map',map:'cosmos',deep:true},pos);
    case 'plan': return go({page:'plan',plan:value},pos);
    case 'selected':
    case 'result':
    case 'place': {
      const place={name:value,sense:sense||'',ref:el.dataset.ref||(s.name===value&&s.sense===(sense||'')?s.ref:'')};
      if(s.page==='map' && !(s.map==='cosmos'&&s.deep)) Object.assign(s,place);
      return go({...place,page:'card'},pos);
    }
    case 'stop':
    case 'again':
    case 'ref':
    case 'panorama': {
      const row=act==='panorama'?v.graphic(value):v.resolve(value);
      if(!row) return;
      s.ref=value;
      return go({page:'source',row},pos);
    }
    case 'read': {
      const current=s;
      if(navigation.read){
        el.focus({preventScroll:true});
        const status=main.querySelector('[role=status]');
        status.textContent='Открываем книгу…';
        const error=await navigation.read(s.row,()=>s===current&&el.isConnected,status);
        if(error&&s===current) status.textContent=error+' · '+address(s.row);
        return;
      }
      const text=await excerpt(s.row,esc).catch(()=>null);
      if(s!==current) return;
      if(text) return go({page:'reader',excerpt:text},pos);
      main.querySelector('[role=status]').textContent='Для сверки добавьте точное издание · '+address(s.row);
      return;
    }
  }
  const action=act.startsWith('earth-')?earthAction:act.startsWith('plan-')?planAction:cosmosAction;
  if(action(s,act,value)) update(pos);
};

return {
  snapshot, restore,
  leave(){disclosed=false;pending=null;navigation.fullscreen?.(false)},
  enter(book,name='',ref='') {
    disclosed=false;
    pending=null;
    s=initial(book);
    s.name=name;
    s.ref=ref;
    if(app||navigation.accepted&&!restricted()) s.page=name?'card':'map';
    render();
  }
};
};
