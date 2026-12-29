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

function showChronology({feed,filters,el,button,note,choose,edition,openEpisode,openFacts,safe,timelines}){
  if(!timelines.length){
    feed.append(note('Нет доступных сюжетов. Проверь книгу и отметки глав.'));
    return;
  }
  const cycle=timelines.find(t=>t.id===filters.cycle);
  const choices=timelines.map(t=>[t.id,t.title]).sort((a,b)=>a[1].localeCompare(b[1],'ru'));
  const select=choose('Сюжет',[['','Все сюжеты · '+choices.length],...choices],cycle?.id||'',
    id=>openFacts({plots:true,cycle:id}));
  feed.append(el('h2','Хронология'),select,note('События идут по порядку внутри каждого сюжета. Версии книг показаны отдельно.'));
  for(const story of cycle?[cycle]:timelines){
    const section=el('section',null,'mnem-panel plot');
    section.append(el('h2',story.title));
    if(story.era&&!safe)section.append(note(story.era));
    for(const branch of story.branches){
      section.append(el('h3',edition(branch[0].version.book)));
      let list;
      for(const {episode,version,period,gap} of branch){
        if(gap)section.append(note('Часть событий скрыта'));
        if(!list||gap){list=el('ol');section.append(list)}
        const item=el('li');
        const link=button(episode.title,()=>openEpisode(episode.id,false,version.id));
        link.dataset.plot=version.id;
        if(period)item.append(note(period));
        item.append(link);
        list.append(item);
      }
    }
    feed.append(section);
  }
}

function showStoryGallery({feed,filters,el,button,row,note,openFacts,preview}){
  const allowed=new Set(directory.candidates().map(p=>p.id));
  const ids=art.filter(id=>allowed.has(id));
  if(!ids.length){
    feed.append(note('Нет доступных иллюстраций. Проверь книгу и отметки глав.'));
    return;
  }
  if(!ids.includes(filters.picture)){
    const grid=el('div',null,'story-grid');
    for(const id of ids){
      const tile=button('',()=>openFacts({gallery:true,picture:id}),'tile');
      tile.dataset.picture=id;
      tile.innerHTML=portrait(D[id]);
      tile.append(el('b',D[id].name));
      grid.append(tile);
    }
    feed.append(el('h2','Иллюстрации · '+ids.length),grid);
    return;
  }
  const viewer=el('section',null,'picture-viewer');
  const frame=el('div',null,'picture-frame');
  frame.tabIndex=0;
  frame.setAttribute('role','img');
  const title=el('h2');
  title.setAttribute('aria-live','polite');
  const count=el('small');
  const card=button('О персонаже',e=>preview(filters.picture,e.currentTarget),'control quick-person');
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
  // A fresh visit through the bottom bar can have a different previous screen.
  const toGrid=()=>filters.depth===depth?previousScreen():openFacts({gallery:true});
  viewer.append(row(title,count),frame,tools,row(button('К галерее',toGrid),card));
  feed.prepend(viewer);
  function scale(value,x=filters.x||0,y=filters.y||0){
    const zoom=Math.max(1,Math.min(4,value)),limit=(zoom-1)*50;
    const clamp=n=>Math.max(-limit,Math.min(limit,n));
    Object.assign(filters,{zoom,x:clamp(x),y:clamp(y)});
    frame.firstElementChild.style.transform='translate('+filters.x+'%,'+filters.y+'%) scale('+zoom+')';
    reset.textContent=Math.round(zoom*100)+'%';
    minus.disabled=zoom===1;
    plus.disabled=zoom===4;
  }
  function turn(delta){
    const index=(ids.indexOf(filters.picture)+delta+ids.length)%ids.length;
    filters.picture=ids[index];
    const person=D[filters.picture];
    title.textContent=person.name;
    count.textContent=(index+1)+' из '+ids.length;
    frame.setAttribute('aria-label',person.name);
    frame.innerHTML=portrait(person);
    previous.disabled=next.disabled=ids.length===1;
    scale(delta?1:filters.zoom||1);
  }
  turn(0);
  viewer.onkeydown=e=>{
    const actions={ArrowLeft:()=>turn(-1),ArrowRight:()=>turn(1),'+':()=>plus.click(),
      '-':()=>minus.click(),'0':()=>reset.click(),Escape:toGrid};
    if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&actions[e.key]){e.preventDefault();actions[e.key]()}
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
