'use strict';
const main = document.querySelector('main');
const root = document.documentElement;
const all = Object.keys(Atlas.books);
const stack = [];
let s = {page:'intro',books:all,frame:0,zoom:0,map:'earth',deep:false,info:false,name:'',ref:''};
let v = Atlas.select();
function esc(text) {
  return String(text??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
}
function btn(label,action,value='',attrs='') {
  return '<button data-act="'+esc(action)+'" data-value="'+esc(value)+'" '+attrs+'>'+esc(label)+'</button>';
}
const pressed = yes=>'aria-pressed="'+!!yes+'"';
root.classList.toggle('dark',matchMedia('(prefers-color-scheme: dark)').matches);
document.querySelector('#theme').onclick = ()=>root.classList.toggle('dark');

function library() {
  return '<label>Добавить EPUB на время просмотра<input id="books" type="file" accept=".epub" multiple></label>'+
    '<p role="status">'+(Array.from(editions.keys(),k=>Atlas.books[k]).join(' · ')||'Можно продолжить без книг.')+'</p>';
}
function intro() {
  return '<div class="hero"><div class="kicker">Географический атлас</div><h1>Земля и мир мифов</h1>'+
    landscape('p02')+'<p>В атласе есть спойлеры. Вы увидите события из всех глав выбранных книг.</p>'+
    btn('Открыть атлас','start','','class="primary"')+library()+
    '<p class="meta">Автономный макет · Схемы временные. Книги и выбор останутся в памяти до перезагрузки.</p></div>';
}
function toolbar() {
  const back = stack.length ? btn('← Назад','back') : '';
  if (['source','reader','person'].includes(s.page)) return '<nav>'+back+'</nav>';
  return '<nav>'+back+btn('Поиск','search')+btn('Пути','routes')+btn('Справка','info','',pressed(s.info))+'</nav>'+
    '<select aria-label="Книги" id="filter">'+[['','Все четыре книги'],...Object.entries(Atlas.books)]
      .map(([id,title])=>'<option value="'+id+'" '+(id===(s.books.length===1?s.books[0]:'')?'selected':'')+'>'+title+'</option>').join('')+'</select>';
}
function maps() {
  return '<nav>'+btn('Земля','map','earth',pressed(s.map==='earth'))+
    btn('Мир мифов','map','cosmos',pressed(s.map==='cosmos'))+'</nav>'+
    (s.name?btn('◆ '+s.name,'selected',s.name,'data-sense="'+esc(s.sense)+'"'):'')+
    (s.map==='earth'?earth(s,v):cosmos(s,v))+'<details><summary>Локальные книги</summary>'+library()+'</details>';
}
function results() {
  const list = v.search(s.query);
  return '<p class="meta" role="status">'+(list.length?'Найдено · '+list.length:'Ничего не найдено. Проверьте написание.')+'</p>'+
    list.map(name=>btn(name==='Ида (Фригия)'?'Ида (Фригия) · Троада':name,'result',name,'class="result"')).join('');
}
function content() {
  switch(s.page) {
    case 'map': return maps();
    case 'card': return card();
    case 'plan': return plan(s,v);
    case 'search': return '<h1>Поиск мест</h1><input type="search" aria-label="Название" value="'+esc(s.query)+'"><div id="results">'+results()+'</div>';
    case 'routes': return routes();
    case 'source': return source();
    case 'reader': return '<h1>'+esc(address(s.row))+'</h1>'+s.excerpt;
    case 'person': {
      const p=DATA.people.find(x=>x.id===s.person);
      return '<h1>'+esc(p.name)+'</h1><p>'+esc(p.role)+'</p>'+DATA.episodes.flatMap(e=>e.versions)
        .filter(x=>s.books.includes(x.book)&&x.people?.includes(p.id)).slice(0,6)
        .map(x=>'<article><small>'+Atlas.books[x.book]+'</small><p>'+esc(x.summary)+'</p></article>').join('');
    }
  }
}
function remember(el) {
  const matches = el?.dataset.act ? Array.from(main.querySelectorAll('button')).filter(b=>
    b.dataset.act===el.dataset.act && b.dataset.value===el.dataset.value) : [];
  return {act:el?.dataset.act,value:el?.dataset.value,index:matches.indexOf(el),y:scrollY,
    open:Array.from(main.querySelectorAll('details'),d=>d.open)};
}
function render(pos) {
  v=Atlas.select(s.books);
  main.innerHTML=s.page==='intro'?intro():toolbar()+content();
  if (!pos) {
    scrollTo(0,0);
    (main.querySelector('input[type=search]')||main).focus({preventScroll:true});
    return;
  }
  main.querySelectorAll('details').forEach((d,i)=>{if(pos.open[i]) d.open=true;});
  const candidates=Array.from(main.querySelectorAll('button')).filter(b=>b.dataset.act===pos.act&&b.dataset.value===pos.value);
  const el=candidates[pos.index]||candidates[0]||main.querySelector('#filter')||main;
  scrollTo(0,pos.y);
  el.focus({preventScroll:true});
  if (el.tagName==='BUTTON') {
    el.classList.add('restored');
    el.onblur=()=>el.classList.remove('restored');
    const rect=el.getBoundingClientRect();
    if(rect.top<0||rect.bottom>innerHeight) el.scrollIntoView({block:'center'});
  }
}
function go(changes,pos) {
  stack.push({state:s,pos});
  s={...s,...changes};
  render();
}
function back() {
  if(!stack.length) return;
  const last=stack.pop();
  s=last.state;
  render(last.pos);
}
function showMap(map,name=s.name) {
  s.map=map;
  if(map==='earth' && name==='Земля') Object.assign(s,{frame:0,zoom:0,name:'',sense:''});
  if(map==='earth' && name==='Олимп' && (!s.zoom||s.frame!==1)) Object.assign(s,{frame:1,zoom:1});
  if(map==='earth' && name && name!=='Земля' && !s.zoom) Object.assign(s,{frame:1,zoom:1});
  if(map==='earth' && (name.startsWith('Фасис')||name==='Колхида')) Object.assign(s,{frame:2,zoom:1});
  render();
}
main.oninput=e=>{
  if(e.target.type==='search') {
    s.query=e.target.value;
    document.querySelector('#results').innerHTML=results();
  }
};
main.onchange=async e=>{
  if(e.target.id==='books') {
    const status=e.target.parentElement.nextElementSibling;
    status.textContent='Проверяем издания…';
    const errors=await loadBooks(e.target.files);
    status.textContent=[...Array.from(editions.keys(),k=>Atlas.books[k]),errors].join(' ');
  } else if(e.target.id==='filter') {
    s.books=e.target.value?[e.target.value]:all;
    if(!Atlas.select(s.books).resolve(s.ref)) s.ref='';
    render();
    main.querySelector('#filter').focus();
  }
};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&e.target.type!=='search') back();});
main.onclick=async e=>{
  const el=e.target.closest('[data-act]');
  if(!el) return;
  const {act,value,sense}=el.dataset;
  const pos=remember(el);
  switch(act) {
    case 'start': s.page='map'; return render();
    case 'back': return back();
    case 'search': return go({page:'search',query:''},pos);
    case 'routes': return go({page:'routes'},pos);
    case 'info': s.info=!s.info; return render(pos);
    case 'plans': s.hidePlans=!s.hidePlans; return render(pos);
    case 'person': return go({page:'person',person:value},pos);
    case 'scene':
      s.ref=value;
      return render(pos);
    case 'map': return showMap(value);
    case 'locate':
      go({page:'map',map:value,deep:false},pos);
      return showMap(value);
    case 'deep': return go({page:'map',map:'cosmos',deep:true},pos);
    case 'plan': return go({page:'plan',plan:value},pos);
    case 'selected':
    case 'result':
    case 'place': {
      const place={name:value,sense:sense||'',ref:s.name===value?s.ref:''};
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
      if(s.page==='card'&&stack.at(-1)?.state.name===s.name&&!stack.at(-1).state.deep) stack.at(-1).state.ref=value;
      return go({page:'source',row},pos);
    }
    case 'read': {
      const current=s;
      const text=await excerpt(s.row).catch(()=>null);
      if(s!==current) return;
      if(text) return go({page:'reader',excerpt:text},pos);
      main.querySelector('[role=status]').textContent='Для сверки добавьте точное издание · '+address(s.row);
      return;
    }
  }
  const action=act.startsWith('earth-')?earthAction:act.startsWith('plan-')?planAction:cosmosAction;
  if(action(s,act,value)) render(pos);
};
render();
