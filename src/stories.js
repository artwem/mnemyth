'use strict';

function storyProgress(questions,state,visible=()=>true){
  const reviews=new Map(),seen=new Set(state.seen),stars=new Set(state.stars);
  for(const q of questions){
    const review=state.reviews[q.key];
    if(!q.source||q.refs?.length>1||!review?.history.length||!visible(q))continue;
    if(!reviews.has(q.source))reviews.set(q.source,[]);
    reviews.get(q.source).push(review);
  }
  function info(key){
    const attempts=reviews.get(key)||[];
    const view=state.factViews?.[key];
    const mastered=attempts.length&&attempts.every(r=>learningStatus(r)==='Освоен');
    return {
      status:mastered?'Освоен':attempts.length?'Проверен':seen.has(key)?'Просмотрен':'Новый',
      last:Math.max(view?.at||0,...attempts.map(r=>r.history.at(-1)[0])),
      count:view?.count||0,failed:attempts.some(r=>r.failed),star:stars.has(key)
    };
  }
  function forgotten(items,now=Date.now()){
    const ranked=[];
    for(const f of items){
      const {last,count,failed,star,status}=info(f.key);
      const age=(now-last)/86400000;
      if(status==='Новый'||(last&&age<7))continue;
      // Undated legacy views remain eligible without assigning them a reading date.
      const score=(last?Math.min(age,365):7)+(failed?30:0)+(star?14:0)-Math.min(count,10);
      ranked.push({f,score});
    }
    return ranked.sort((a,b)=>b.score-a.score).map(row=>row.f);
  }
  return {info,forgotten};
}

function relatedStories(item,list,index,sets){
  const available=new Map(list.map(f=>[f.key,f])),found=new Map();
  function add(key,reason){
    if(key!==item.key&&available.has(key)&&!found.has(key))found.set(key,{fact:available.get(key),reason});
  }
  for(const e of index.fact.get(item.key)||[]){
    for(const v of e.versions.filter(v=>v.facts.includes(item.key))){
      for(const edge of index.transitions.get(v.id)||[]){
        const target=edge.from.version===v?edge.to:edge.from;
        add(target.version.facts[0],edge.reason);
      }
      for(const key of v.facts)add(key,'Тот же эпизод · '+e.title);
    }
  }
  for(const group of sets)if(group.keys.includes(item.key)){
    for(const key of group.keys)add(key,'Общая тема · '+group.title);
  }
  for(const f of list){
    if(found.size>=3)break;
    const person=f.people.find(id=>item.people.includes(id));
    if(person&&D[person])add(f.key,'Общий персонаж · '+D[person].name);
  }
  return [...found.values()].slice(0,3);
}

// Only the most visible text can accrue a view. Re-arm after any scroll or modal.
function watchStories(root,record){
  const pending=new Map(),controller=new AbortController();
  const {signal}=controller;
  let timer;
  function candidate(){
    if(signal.aborted||document.hidden||root.closest('[hidden]')||document.querySelector('dialog[open]'))return;
    const bottom=document.querySelector('.primary-nav').getBoundingClientRect().top;
    let best,area=0;
    for(const node of pending.keys()){
      const r=node.getBoundingClientRect();
      const height=Math.min(bottom,r.bottom)-Math.max(0,r.top);
      if(height>area&&height>=.65*Math.min(bottom,r.height)){best=node;area=height}
    }
    return best;
  }
  function reset(){
    clearTimeout(timer);
    const target=candidate();
    if(!target)return;
    timer=setTimeout(()=>{
      if(target===candidate())record(pending.get(target));
    },3000);
  }
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(e.isIntersecting)pending.set(e.target,e.target.closest('[data-fact]'));
      else pending.delete(e.target);
    }
    reset();
  });
  const dialogs=new MutationObserver(reset);
  dialogs.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open','hidden']});
  window.addEventListener('scroll',reset,{passive:true,signal});
  document.addEventListener('visibilitychange',reset,{signal});
  return {
    add:card=>observer.observe(card.querySelector('.story-text')),
    stop(){controller.abort();clearTimeout(timer);observer.disconnect();dialogs.disconnect()}
  };
}

// The order between eras is editorial. Within a branch the book determines the order.
const storyEras=[
  ['Начало мира и первобоги','uranus-fall'],
  ['Титаны и власть Зевса','honey-prize zeus-rise war-spoils'],
  ['Боги Олимпа','athena-arrival delos-twins smith-return hermes-olympus kore-return semele-oath wine-god'],
  ['Люди и боги','clay-people fire-theft pandora-gift caucasus-punishment flood-survivors io-escape sun-driver ixion-cloud tantalus-feasts sisyphus-tyro sisyphus-death oak-hunger marsyas-music arachne-loom thracian-sisters cephalus-gifts eos-mortal adonis-hunt echo-voice babylon-lovers daphne-flight marble-bride arion-voyage phrygian-guests midas-gold midas-secret psyche-palace psyche-trials'],
  ['Эпоха героев','perseus bellerophon heracles theseus healer-asclepius orpheus atalanta'],
  ['Аргонавты','argonauts'],
  ['Фиванский цикл','europa-search cadmus-foundation harmonia-fate oedipus thebes'],
  ['Троя и Троянская война','troy-founders peleus-wedding paris-ida sparta-oath achilles-youth to-troy achilles-wrath hera-dream achilles-return trojan-war fall-of-troy'],
  ['Возвращение героев','orestes'],
  ['Странствия Одиссея','odyssey telemachus-search ogygia-passage']
];
function orderedStories(timelines){
  const remaining=new Map(timelines.map(t=>[t.id,t]));
  const eras=storyEras.map(([title,keys])=>{
    const stories=[];
    for(const id of keys.split(' '))if(remaining.has(id)){
      stories.push(remaining.get(id));remaining.delete(id);
    }
    return {title,stories};
  });
  if(remaining.size)eras.push({title:'Другие сюжеты',stories:[...remaining.values()]});
  return eras.filter(e=>e.stories.length);
}
function showChronology({feed,filters,el,button,note,choose,edition,openEpisode,openFacts,safe,timelines}){
  if(!timelines.length){
    feed.append(note('Нет доступных сюжетов. Проверь книгу и отметки глав.'));
    return;
  }
  const eras=orderedStories(timelines);
  const cycle=timelines.find(t=>t.id===filters.cycle);
  const choices=eras.flatMap(e=>e.stories.map(t=>[t.id,t.title]));
  const select=choose('Сюжет',[['','Все сюжеты · '+choices.length],...choices],cycle?.id||'',
    id=>openFacts({plots:true,cycle:id}));
  const search=el('input');search.type='search';search.placeholder='Поиск по сюжетам и событиям';
  search.setAttribute('aria-label',search.placeholder);
  const empty=note('Ничего не найдено');
  feed.append(search,select,empty);
  const groups=[];
  for(const {title,stories} of eras){
    if(cycle&&!stories.includes(cycle))continue;
    const group=el('section',null,'story-era');
    group.append(el('h2',title));
    for(const story of cycle?[cycle]:stories){
      const section=el('details',null,'plot');
      section.open=!!cycle;
      section.dataset.cycle=story.id;
      const cover=el('summary');
      cover.innerHTML=episodeArt(story.branches[0][0].episode)+'<b>'+esc(story.title)+'</b>'+glyph(6);
      section.append(cover);
      if(story.era&&!safe)section.append(note(story.era));
      for(const branch of story.branches){
        section.append(el('h3',edition(branch[0].version.book)));
        let list;
        for(const {episode,version,period,gap} of branch){
          if(gap)section.append(note('Часть событий скрыта'));
          if(!list||gap){list=el('ol');section.append(list)}
          const item=el('li');
          const link=button('',()=>openEpisode(episode.id,false,version.id));
          link.dataset.plot=version.id;
          link.innerHTML=episodeArt(episode)+'<span>'+esc(episode.title)+'</span>';
          if(period)item.append(note(period));
          item.append(link);
          list.append(item);
        }
      }
      group.append(section);
    }
    groups.push(group);
    feed.append(group);
  }
  search.value=filters.plotQuery||'';
  search.oninput=()=>{
    filters.plotQuery=search.value;
    const q=norm(search.value);
    for(const group of groups){
      for(const section of group.querySelectorAll('details')){
        const match=norm(group.firstChild.textContent+' '+section.firstChild.textContent).includes(q);
        const events=[...section.querySelectorAll('li')];
        for(const item of events)item.hidden=!match&&!norm(item.textContent).includes(q);
        section.hidden=!events.some(item=>!item.hidden);
        section.open=!!cycle||(!match&&!section.hidden);
      }
      group.hidden=!group.querySelector('details:not([hidden])');
    }
    empty.hidden=groups.some(g=>!g.hidden);
  };
  search.oninput();
  feed.append(note('Эпохи сгруппированы по темам. События внутри сюжета следуют порядку каждой книги.'));
}

function showStoryGallery({feed,filters,el,button,row,note,openFacts,choose,index,openEpisode}){
  const choices=orderedStories(index.timelines).flatMap(e=>e.stories.map(t=>[t.id,t.title]));
  const cycle=choices.some(([id])=>id===filters.cycle)?filters.cycle:'';
  const episodes=cycle?index.cycle.get(cycle):[...index.byId.values()];
  const items=new Map(episodes.map(e=>['episode-'+e.id,{name:e.title,id:'episode-'+e.id,episode:e.id}]));
  if(!items.size){
    feed.append(note('Нет доступных иллюстраций. Проверь книгу и отметки глав.'));
    return;
  }
  if(!items.has(filters.picture)){
    const grid=el('div',null,'story-grid');
    for(const [id,item] of items){
      const tile=button('',()=>openFacts({gallery:true,cycle,picture:id}),'tile');
      tile.dataset.picture=id;
      tile.innerHTML=portrait(item);
      tile.append(el('b',item.name));
      grid.append(tile);
    }
    feed.append(choose('Сюжет',[['','Все сюжеты'],...choices],cycle,id=>openFacts({gallery:true,cycle:id})),
      el('h2','Иллюстрации · '+items.size),grid);
    return;
  }
  const toGrid=()=>filters.depth===depth?previousScreen():openFacts({gallery:true,cycle});
  const card=button('Открыть эпизод',()=>openEpisode(items.get(filters.picture).episode));
  pictureViewer({feed,filters,el,button,row,items,card,toGrid});
}

function pictureViewer({feed,filters,el,button,row,items,card,toGrid}){
  const ids=[...items.keys()];
  const viewer=el('section',null,'picture-viewer');
  const frame=el('div',null,'picture-frame');
  frame.tabIndex=0;
  frame.setAttribute('role','img');
  const title=el('h2');
  title.setAttribute('aria-live','polite');
  const count=el('small');
  function control(label,text,fn){
    const b=button(text,fn);
    b.setAttribute('aria-label',label);
    return b;
  }
  const previous=control('Предыдущая иллюстрация','←',()=>turn(-1));
  const next=control('Следующая иллюстрация','→',()=>turn(1));
  const minus=control('Уменьшить','−',()=>scale(filters.zoom-.5));
  const plus=control('Увеличить','+',()=>scale(filters.zoom+.5));
  const reset=control('Сбросить масштаб','',()=>scale(1));
  const tools=row(previous,minus,reset,plus,next);
  const directions=[
    ['Left','←','влево',25,0],['Up','↑','вверх',0,25],
    ['Down','↓','вниз',0,-25],['Right','→','вправо',-25,0]
  ];
  const pan=row(...directions.map(([key,icon,label,dx,dy])=>{
    const b=control('Сместить область просмотра '+label,icon,
      ()=>scale(filters.zoom,filters.x+dx,filters.y+dy));
    b.setAttribute('aria-keyshortcuts','Shift+Arrow'+key);
    return b;
  }));
  viewer.append(row(title,count),frame,tools,pan,row(button('К галерее',toGrid),card));
  feed.prepend(viewer);
  function scale(value,x=filters.x||0,y=filters.y||0){
    const zoom=Math.max(1,Math.min(4,value)),limit=(zoom-1)*50;
    const clamp=n=>Math.max(-limit,Math.min(limit,n));
    Object.assign(filters,{zoom,x:clamp(x),y:clamp(y)});
    frame.firstElementChild.style.transform='translate('+filters.x+'%,'+filters.y+'%) scale('+zoom+')';
    reset.textContent=Math.round(zoom*100)+'%';
    minus.disabled=zoom===1;
    plus.disabled=zoom===4;
    pan.hidden=zoom===1;
    directions.forEach(([,,,dx,dy],i)=>{
      pan.children[i].disabled=dx?filters.x*Math.sign(dx)>=limit:filters.y*Math.sign(dy)>=limit;
    });
  }
  function turn(delta){
    const index=(ids.indexOf(filters.picture)+delta+ids.length)%ids.length;
    filters.picture=ids[index];
    const person=items.get(filters.picture);
    title.textContent=person.name;
    count.textContent=(index+1)+' из '+ids.length;
    frame.setAttribute('aria-label',person.name);
    frame.innerHTML=portrait(person);
    previous.disabled=next.disabled=ids.length===1;
    scale(delta?1:filters.zoom||1);
  }
  turn(0);
  viewer.onkeydown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.shiftKey&&!pan.hidden){
      const i=directions.findIndex(([key])=>e.key==='Arrow'+key);
      if(i>=0){e.preventDefault();pan.children[i].click();return}
    }
    const actions={ArrowLeft:()=>turn(-1),ArrowRight:()=>turn(1),'+':()=>plus.click(),
      '-':()=>minus.click(),'0':()=>reset.click(),Escape:toGrid};
    if(actions[e.key]){e.preventDefault();actions[e.key]()}
  };
  const points=new Map();
  let start,distance;
  function span(){
    const [a,b]=points.values();
    return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  }
  frame.onpointerdown=e=>{
    if(e.button!==0)return;
    frame.setPointerCapture(e.pointerId);
    points.set(e.pointerId,e);
    start=points.size===1&&filters.zoom===1?e:null;
    if(points.size===2)distance=span();
  };
  frame.onpointermove=e=>{
    const old=points.get(e.pointerId);
    if(!old)return;
    points.set(e.pointerId,e);
    if(points.size===2){
      const d=span();
      if(distance)scale(filters.zoom*d/distance);
      distance=d;
    }else if(points.size===1&&filters.zoom>1){
      const unit=100/frame.clientWidth;
      scale(filters.zoom,filters.x+(e.clientX-old.clientX)*unit,filters.y+(e.clientY-old.clientY)*unit);
    }
  };
  frame.onlostpointercapture=frame.onpointercancel=e=>{if(points.delete(e.pointerId))start=null};
  frame.onpointerup=e=>{
    if(!points.delete(e.pointerId)||!start)return;
    const dx=e.clientX-start.clientX,dy=e.clientY-start.clientY;
    start=null;
    if(Math.abs(dx)>Math.max(50,Math.abs(dy)))turn(dx<0?1:-1);
  };
  frame.focus({preventScroll:true});
}
