'use strict';
const v = Number(new URLSearchParams(location.search).get('v') ?? 2);
document.body.className = ['compact','folio','gallery'][v];
const header=document.querySelector('header'), main=document.querySelector('main');
const nav=document.querySelector('nav'), dialog=document.querySelector('dialog');
const B={m:'Мифы',h:'Герои',t:'Троя',k:'Кун'};
const types={p:'Первобоги',t:'Титаны',o:'Олимпийцы',n:'Божества и нимфы',m:'Чудовища',h:'Смертные',r:'Герои',g:'Группы'};
const sheets={
  olympians:'athena zeus hera poseidon demeter apollo artemis hermes ares aphrodite hephaestus dionysus',
  primordial:'chaos gaia tartarus erebus nyx eros1 uranus pontus aether hemera thalassa hades',
  titans:'cronus rhea prometheus atlas hestia persephone helios oceanus medusa pegasus cerberus minotaur',
  heroes:'odysseus heracles perseus theseus achilles hector helen orpheus jason pandora polyphemus penelope'
};
const art=Object.values(sheets).join(' ').split(' ');
const norm=s=>s.toLowerCase().replaceAll('ё','е').trim();
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const paths={
  home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',
  book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
  tree:'M9 3H15V9H9ZM2 16H8V22H2ZM16 16H22V22H16ZM12 9V12M5 16V12H19V16',
  stories:'M6 3H20Q23 3 22 8H18M18 18V6Q18 3 21 3M6 3Q4 3 4 6V17M2 17H15Q14 21 17 21Q19 21 18 17M4 21H17M2 17Q1 21 4 21M8 8H14M8 12H13',
  train:'M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z',
  star:'M12 2 15 9 22 9 17 14 18 21 12 17 6 21 7 14 2 9 9 9Z',
  library:'M4 4V20M8 4V20M13 5 15 4 20 19 18 20Z',
  settings:'M3 7H8M12 7H21M3 17H12M16 17H21M12 7A2 2 0 1 1 8 7A2 2 0 1 1 12 7M16 17A2 2 0 1 1 12 17A2 2 0 1 1 16 17',
  search:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15 21 21',
  arrow:'M4 12H20M14 6 20 12 14 18',right:'M9 6 15 12 9 18',down:'M7 10 12 15 17 10',
  close:'M6 6 18 18M6 18 18 6',back:'M20 12H4M10 6 4 12 10 18'
};
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const btn=(action,text,cls='',label='')=>`<button data-do="${esc(action)}" class="${cls}" ${label?'aria-label="'+esc(label)+'"':''}>${text}</button>`;
const tabs=['Главная','Справочник','Древо','Истории','Тренировка'];
const tabIcons=['home','book','tree','stories','train'];
const screens=['home','people','tree','stories','train'];
let settings={mixed:false,dark:matchMedia('(prefers-color-scheme:dark)').matches,large:false};
let book='', people, byId, facts, tasks, recent=['zeus','artemis','hermes'];
let state={page:'home'}, historyStack=[], round, answered=0, correct=0, limit=5;
const favorites=new Set(), done=new Set();
let safe=false;
function prepare(){
  people=peopleForBook(book);
  byId=new Map(people.map(p=>[p.id,p]));
  const read=[...done];
  const visible=x=>availableStory(x,book,read,safe);
  facts=catalog.facts.filter(visible);
  tasks=catalog.questions.filter(q=>!q.kind&&visible(q));
}
function chrome(){
  document.body.dataset.theme=settings.dark?'dark':'light';
  document.documentElement.classList.toggle('large',settings.large);
  header.innerHTML=btn('home',settings.mixed?'MneMyth':'MNEMYTH','brand')+
    btn('books',(B[book]||'Все книги')+icon('down'),'book')+
    btn('books',icon('library'),'square','Библиотека')+
    btn('favorites',icon('star'),'square','Избранное')+btn('settings',icon('settings'),'square','Настройки');
  nav.innerHTML=tabs.map((name,i)=>btn(screens[i],icon(tabIcons[i])+'<span>'+name+'</span>',
    screens[i]===(state.page==='person'?'people':state.page)?'current':'')).join('');
}
function portrait(p){
  const n=art.indexOf(p.id);
  if(n<0)return `<span class="portrait initial" aria-hidden="true">${esc(p.name[0])}</span>`;
  const sheet=Object.keys(sheets)[Math.floor(n/12)];
  // The gaps between rows vary slightly from one sheet to another.
  const cuts={olympians:[0,353,708,1086],primordial:[0,356,710,1086],
    titans:[0,348,711,1086],heroes:[0,358,726,1086]}[sheet];
  const r=Math.floor(n%12/4),height=cuts[r+1]-cuts[r];
  return `<span aria-hidden="true" class="portrait" data-art="${p.id}" style="--sheet:url(${sheet}.png);--x:${n%4*100/3}%;--height:${108600/height}%;--y:${100*cuts[r]/(1086-height)}%"></span>`;
}
const artwork=p=>art.includes(p.id)?btn('zoom:'+p.id,portrait(p),'zoom','Увеличить изображение · '+p.name):portrait(p);
const category=p=>`<small class="tag k-${p.k}">${types[p.k]}</small>`;
const row=p=>btn('person:'+p.id,portrait(p)+`<span class="who"><b>${esc(p.name)}</b>${category(p)}</span>`+icon('right'),'person');
const quick=id=>byId.has(id)?btn('quick:'+id,esc(byId.get(id).name),'link'):'';
const search=()=>`<label class="search">${icon('search')}<input type="search" aria-label="Поиск" placeholder="Имя или история" value="${esc(state.query)}"></label>`;
function results(query){
  const terms=norm(query).split(/\s+/);
  const match=s=>terms.every(t=>norm(s).includes(t));
  const persons=people.filter(p=>match([p.name,p.alias,p.roman].join(' ')));
  const stories=facts.filter(x=>match(x.title+' '+x.fact));
  return (persons.length?'<h2>Персонажи · '+persons.length+'</h2>'+persons.map(row).join(''):'')+
    (stories.length?'<h2>Истории · '+stories.length+'</h2>'+stories.slice(0,state.count||20).map(story).join('')+(stories.length>(state.count||20)?btn('more','Показать ещё','text'):''):'')||
    '<p>Совпадений нет. Попробуйте другое имя или выберите все книги.</p>';
}
function startButton(){
  return btn('start',icon('train')+(answered?'Повторить':'Начать тренировку')+icon('arrow'),'primary');
}
function home(){
  const athena=byId.get('athena');
  const fact=facts.find(x=>x.key==='m43d')||facts.find(x=>x.people.includes('athena'))||facts[0];
  const last=recent.map(id=>byId.get(id)).filter(Boolean);
  const daily=btn('person:athena',portrait(athena)+`<span><small>Персонаж дня</small><strong>Афина</strong><span>${esc(athena.role)}</span></span>`,'daily');
  const news=fact?`<section class="feature"><small>Факт дня · ${B[fact.book]}</small>
    <h2>${esc(fact.title)}</h2><p>${esc(fact.fact)}</p>${btn('story:'+fact.key,'К истории '+icon('arrow'),'text')}</section>`:'';
  const viewed=last.length?`<section><h2>Недавние</h2><div class="recent">${last.map(row).join('')}</div></section>`:'';
  const progress=`<section><h2>Мои знания</h2><p>${answered?'Верных ответов · '+correct+' из '+answered:'Начните с первого раунда из '+limit+' вопросов.'}</p></section>`;
  const launch=v===0?startButton():v===1?`<div class="edition"><small>Мифы Древней Греции</small>${startButton()}</div>`:
    `<div class="hero">${daily}${startButton()}</div>`;
  return search()+'<div id="results">'+(state.query?results(state.query):launch+
    [viewed+news+daily,news+daily+viewed,viewed+news][v]+progress)+'</div>';
}
function directory(){
  const sorted=[...people].sort((a,b)=>a.name.localeCompare(b.name,'ru'));
  const pictured=art.map(id=>byId.get(id)).filter(Boolean);
  const all=state.filter==='art'?pictured:pictured.concat(sorted.filter(p=>!art.includes(p.id)))
    .filter(p=>!state.filter||p.k===state.filter);
  const filters=[['','Все персонажи'],['art','С иллюстрациями'],...Object.entries(types)];
  const select='<select aria-label="Категория">'+filters.map(([key,title])=>
    `<option value="${key}" ${key===state.filter?'selected':''}>${title}</option>`).join('')+'</select>';
  return '<h1>Справочник</h1>'+search()+'<div id="results">'+(state.query?results(state.query):
    '<div class="line filter">'+select+'<small>'+all.length+'</small></div><div class="directory">'+all.map(row).join('')+'</div>')+'</div>';
}
function back(){return btn('back',icon('back')+'Назад','text')}
function person(p){
  const related=facts.filter(x=>x.people.includes(p.id));
  const starred=favorites.has(p.id);
  return `<div class="line">${back()}${btn('star:'+p.id,icon('star'),starred?'saved square':'square',starred?'Убрать из избранного':'В избранное')}</div>
    <div class="bio">${artwork(p)}<div>${category(p)}<h1>${esc(p.name)}</h1>${esc(p.role)}</div></div>
    <p>${esc(p.note)}</p>${p.roman?'<p>Римское имя · '+esc(p.roman)+'</p>':''}
    ${btn('family:'+p.id,icon('tree')+'Древо родства','primary')}
    ${p.parents.length?'<h2>Родители</h2>'+p.parents.map(quick).join(''):''}
    ${related.length?'<h2>Истории · '+related.length+'</h2>'+related.map(story).join(''):''}`;
}
function family(p){
  const branch=(title,ids)=>ids.length?'<h2>'+title+'</h2>'+ids.map(id=>btn('family:'+id,esc(byId.get(id).name),'link')).join(''):'';
  return back()+'<h1>Древо</h1><div class="family">'+branch('Родители',p.parents)+
    btn('person:'+p.id,portrait(p)+'<b>'+esc(p.name)+'</b>','root')+
    branch('Супруги и возлюбленные',p.partners)+branch('Дети',p.kids)+'</div>';
}
function story(x){
  const p=x.people.map(id=>byId.get(id)).find(o=>o&&art.includes(o.id));
  return `<details data-key="${esc(x.key)}" ${state.id===x.key?'open':''}><summary>${v===2&&p?portrait(p):''}<span><small>${B[x.book]} · ${esc(x.topic)}</small><b>${esc(x.title)}</b></span>${icon('down')}</summary>
    <p>${esc(x.fact)}</p>${x.people.map(quick).join('')}<p class="source">${esc(x.ref.c)} · абз. ${x.ref.p}</p></details>`;
}
function stories(){
  const list=state.id?facts.filter(x=>x.key===state.id):facts;
  return (state.id?back():'')+'<h1>Истории</h1>'+search()+'<div id="results">'+(state.query?results(state.query):
    list.slice(0,state.count||30).map(story).join('')+(list.length>(state.count||30)?btn('more','Показать ещё','text'):'')||
    '<p>Отметьте прочитанную главу в настройках.</p>')+'</div>';
}
function training(){
  if(!round)return '<h1>Тренировка</h1><p>'+limit+' вопросов · '+(B[book]||'Все книги')+'</p>'+
    (tasks.length?startButton():'<p>Для тренировки отметьте прочитанные главы.</p>'+btn('settings','Настройки','text'));
  const q=round.list[round.index];
  if(!round.list.length){round=null;return training()}
  if(!q)return '<small>Итоги раунда</small><h1>Верно · '+round.score+' из '+round.list.length+'</h1>'+startButton();
  const actor=q.people.map(id=>byId.get(id)).find(p=>p&&art.includes(p.id)&&!q.choices.some(c=>norm(c).includes(norm(p.name))));
  const banner=v===2&&actor?`<div class="question-art">${portrait(actor)}<small>${esc(q.topic)}<br>${B[q.book]}</small></div>`:'';
  return `<div class="line"><small>Вопрос ${round.index+1} / ${round.list.length}</small>${btn('stop','Завершить','text')}</div>
    <progress value="${round.index+1}" max="${round.list.length}"></progress>${banner}
    <h2>${esc(q.question)}</h2>${round.options.map((a,i)=>btn('answer:'+i,esc(a),'answer '+(round.pick==null?'':a===q.choices[0]?'right':i===round.pick?'wrong':''))).join('')}
    ${round.pick==null?'':'<p role="status"><b>'+(round.options[round.pick]===q.choices[0]?'Верно':'Стоит повторить')+'</b></p><p>'+esc(q.why)+'</p>'+btn('next',round.index+1===round.list.length?'Итоги':'Дальше','primary')}`;
}
function render(){
  chrome();
  main.innerHTML=({home,people:directory,stories,train:training,person:()=>person(byId.get(state.id)),tree:()=>family(byId.get(state.id||'athena'))})[state.page]();
  for(const detail of main.querySelectorAll('details'))if(state.open?.includes(detail.dataset.key))detail.open=true;
  main.scrollTop=state.scroll||0;
  if(state.focus)Array.from(main.querySelectorAll('button')).find(b=>b.dataset.do===state.focus)?.focus({preventScroll:true});
  if(round?.pick!=null)main.querySelectorAll('.answer').forEach(button=>button.disabled=true);
}
function visit(page,id,remember=false){
  if(remember)historyStack.push({...state,scroll:main.scrollTop,focus:document.activeElement.dataset.do,
    open:Array.from(main.querySelectorAll('details[open]'),el=>el.dataset.key)});
  else historyStack=[];
  state={page,id};
  if(page==='person')recent=[id,...recent.filter(k=>k!==id)].slice(0,3);
  render();
  main.focus({preventScroll:true});
}
function popup(title,body){
  dialog.innerHTML='<div class="line"><h2 id="modalTitle">'+esc(title)+'</h2>'+btn('close',icon('close'),'square','Закрыть')+'</div>'+body;
  if(!dialog.open)dialog.showModal();
}
function library(){
  popup('Библиотека',[['','Все книги'],...Object.entries(B)].map(([key,title])=>
    btn('book:'+key,(key===book?'✓ ':'')+title,'answer')).join(''));
}
function preferences(){
  const chapters=new Map();
  for(const x of catalog.facts)if(!book||x.book===book)chapters.set(x.chapters[0],B[x.book]+' · '+x.ref.c);
  popup('Настройки',`<details open><summary>Оформление</summary>
    ${btn('dark',settings.dark?'Светлая тема':'Тёмная тема','link')}
    ${btn('large',settings.large?'Обычный текст':'Крупный текст','link')}
    ${btn('mixed',settings.mixed?'MNEMYTH':'MneMyth','link')}</details>
    <details><summary>Прочитанное · ${done.size}</summary>
    <label><input id="safe" type="checkbox" ${safe?'checked':''}> Без спойлеров в историях и заданиях</label>
    ${[...chapters].map(([key,title])=>`<label><input type="checkbox" value="${esc(key)}" ${done.has(key)?'checked':''}>${esc(title)}</label>`).join('')}</details>
    <details><summary>Тренировки</summary>${[3,5,10].map(n=>btn('limit:'+n,(n===limit?'✓ ':'')+n,'link')).join('')} вопросов</details>
    ${btn('books','Книги · '+(B[book]||'Все книги'),'text')}
    <details><summary>Данные и копии</summary><p>Данные примера хранятся до перезагрузки. Копии приложения не затрагиваются.</p>
    ${btn('empty','Показать пустой профиль','text')}</details>
    <details><summary>О приложении</summary><p>MNEMYTH · Личный справочник по греческой мифологии. Прототип ${'АБВ'[v]}.</p></details>`);
}
function refreshScope(){
  prepare();round=null;historyStack=[];
  if(state.page==='person'||state.page==='tree'||state.id)state={page:'home'};
  render();
}
function setOptions(options){
  settings={...settings,...options};
  chrome();
}
dialog.onchange=e=>{
  const box=e.target;
  if(box.id==='safe')safe=box.checked;
  else if(box.checked)done.add(box.value);else done.delete(box.value);
  refreshScope();
};
main.onchange=e=>{
  if(e.target.tagName!=='SELECT')return;
  state.filter=e.target.value;
  state.focus=null;state.scroll=0;
  render();
  main.querySelector('select').focus({preventScroll:true});
};
main.oninput=e=>{
  if(e.target.type!=='search')return;
  state.count=undefined;state.query=e.target.value;
  const output=document.getElementById('results');
  if(norm(state.query))output.innerHTML=results(state.query);
  else{
    state.scroll=0;state.focus=null;state.query='';
    render();
    main.querySelector('input').focus();
  }
};
document.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button)return;
  const [action,...parts]=button.dataset.do.split(':');
  const id=parts.join(':');
  if(action==='close'){dialog.close();return}
  if(action==='settings'){preferences();return}
  if(action==='books'){library();return}
  if(action==='favorites'){
    popup('Избранное',[...favorites].filter(k=>byId.has(k)).map(k=>row(byId.get(k))).join('')||'<p>Нажмите звезду в карточке персонажа.</p>');
    return;
  }
  if(action==='zoom'){
    const p=byId.get(id);
    popup(p.name,'<div class="enlarged">'+portrait(p)+'</div>'+category(p)+'<p>'+esc(p.role)+'</p>');
    return;
  }
  if(action==='quick'){
    const p=byId.get(id);
    popup(p.name,portrait(p)+'<p>'+esc(p.note||p.role)+'</p>'+btn('person:'+id,'Открыть карточку','primary'));
    return;
  }
  if(['dark','mixed','large'].includes(action)){
    setOptions({[action]:!settings[action]});preferences();return;
  }
  if(action==='limit'){limit=+id;round=null;dialog.close();visit('train');return}
  if(dialog.open)dialog.close();
  if(screens.includes(action)){visit(action);return}
  switch(action){
    case 'empty': recent=[];favorites.clear();answered=correct=0;done.clear();safe=false;prepare();round=null;visit('home');break;
    case 'book':book=id;refreshScope();break;
    case 'person':visit('person',id,true);break;
    case 'family':visit('tree',id,true);break;
    case 'story':visit('stories',id,true);break;
    case 'back':state=historyStack.pop()||{page:'home'};render();break;
    case 'star':
      if(favorites.has(id))favorites.delete(id);else favorites.add(id);
      button.classList.toggle('saved',favorites.has(id));
      button.setAttribute('aria-label',favorites.has(id)?'Убрать из избранного':'В избранное');
      break;
    case 'more':
      state.count=(state.count||30)+30;
      state.scroll=main.scrollTop;
      render();break;
    case 'start': {
      if(!tasks.length){visit('train');break}
      const list=tasks.slice(0,limit);
      round={list,index:0,score:0,options:mix(list[0].choices)};
      visit('train');break;
    }
    case 'answer':{
      if(round.pick!=null)return;
      round.pick=+id;answered++;
      if(round.options[+id]===round.list[round.index].choices[0]){round.score++;correct++}
      render();main.querySelector('[role=status]').scrollIntoView({block:'nearest'});break;
    }
    case 'next':
      round.index++;round.pick=null;round.options=mix(round.list[round.index]?.choices||[]);render();break;
    case 'stop':round.list.length=round.index+(round.pick==null?0:1);round.index=round.list.length;render();break;
  }
});
window.addEventListener('message',e=>{
  if(e.source!==parent||parent===window)return;
  if(e.data.settings)setOptions(e.data.settings);
  if(Number.isInteger(e.data.screen)){
    dialog.close();
    if(e.data.screen===5){
      visit('people');state.filter='art';render();return;
    }
    const page=['home','people','person','stories','train'][e.data.screen];
    if(page==='train')round=null;
    if(page)visit(page,page==='person'?'athena':undefined);
  }
});
prepare();render();
