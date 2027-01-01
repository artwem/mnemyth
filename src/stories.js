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
function showStoryCatalog({feed,filters,el,button,row,note,choose,edition,openEpisode,openFacts,safe,index,atlasPlaces,practice}){
  const eras=orderedStories(index.timelines);
  const casts=new Map(index.timelines.map(t=>[t,new Set(t.branches.flatMap(b=>b.flatMap(n=>n.version.people)).filter(id=>D[id]))]));
  const era=eras.find(e=>e.title===filters.era);
  const groups=era?[era]:eras;
  const stories=groups.flatMap(e=>e.stories);
  const cycle=stories.find(t=>t.id===filters.cycle);
  const gallery=!!filters.gallery;
  const selection={era:era?.title,cycle:cycle?.id,plots:true,gallery};
  function change(patch){
    openFacts({...selection,plotQuery:search.value,...patch});
    if(patch.picture)return;
    const target='gallery' in patch?'.story-views [aria-pressed=true]':
      'era' in patch?'select[aria-label="Цикл"]':'select[aria-label="Сюжет"]';
    feed.querySelector(target)?.focus({preventScroll:true});
  }
  const search=el('input');
  search.type='search';
  search.placeholder='Поиск по сюжетам и событиям';
  search.setAttribute('aria-label',search.placeholder);
  search.value=filters.plotQuery||'';
  const out=el('div',null,'story-results');
  const views=row();
  views.classList.add('story-views');
  for(const [label,value] of [['Список',false],['Галерея',true]]){
    const view=button(label,()=>{
      if(value===gallery)return;
      const expanded=out.querySelectorAll('.plot[open]:not(.search-match)');
      const current=expanded.length===1?expanded[0].dataset.cycle:cycle?.id;
      change({gallery:value,cycle:current});
    });
    view.setAttribute('aria-pressed',String(value===gallery));
    views.append(view);
  }
  feed.append(views);
  if(!index.byId.size){
    feed.append(note((gallery?'Нет доступных иллюстраций.':'Нет доступных сюжетов.')+' Проверь книгу и отметки глав.'));
    return;
  }
  const themes=choose('Цикл',[['','Все циклы'],...eras.map(e=>[e.title,e.title])],era?.title||'',
    title=>change({era:title,cycle:''}));
  const plots=choose('Сюжет',[['','Все сюжеты · '+stories.length],...stories.map(t=>[t.id,t.title])],
    cycle?.id||'',id=>change({cycle:id}));
  feed.append(search,row(themes,plots),out);

  function showPlot(id){
    openFacts({plots:true,cycle:id});
    feed.querySelector('.selected-plot>summary')?.focus();
  }
  function related(section,story){
    const shared=[];
    for(const [other,cast] of casts){
      if(other===story)continue;
      const people=[...casts.get(story)].filter(id=>cast.has(id));
      if(people.length)shared.push({other,people});
    }
    if(!shared.length)return;
    const box=el('div',null,'plot-related');
    box.append(el('h4','Связанные истории'));
    for(const {other,people} of shared.sort((a,b)=>b.people.length-a.people.length).slice(0,3)){
      const link=button(other.title,()=>showPlot(other.id));
      link.dataset.related=other.id;
      link.append(el('small','В обоих сюжетах · '+people.slice(0,3).map(id=>D[id].name).join(', ')));
      box.append(link);
    }
    section.append(box);
  }
  function introduction(box,branch){
    const versions=branch.map(n=>n.version);
    const intro=el('p',versions[0].summary,'plot-intro');
    const tools=el('div',null,'plot-tools');
    const people=[...new Set(versions.flatMap(v=>v.people))].filter(id=>D[id]);
    if(people.length){
      const participants=el('details',null,'plot-people');
      participants.append(el('summary','Участники · '+people.length));
      const names=row();
      for(const id of people){
        const link=button(D[id].name,()=>preview(id,link));
        link.dataset.participant=id;
        names.append(link);
      }
      participants.append(names);
      tools.append(participants);
    }
    if(!safe){
      atlasPlaces(tools,{versions});
      const points=tools.querySelectorAll('[data-place-ref]');
      if(points.length)points[0].parentElement.querySelector('summary').textContent='Карта · '+points.length;
    }
    box.firstElementChild.after(intro,tools);
  }

  function draw(){
    filters.plotQuery=search.value;
    const q=norm(search.value);
    out.replaceChildren();
    const match=nameSearch.matcher(q);
    const matches=(e,v)=>match([e.title,v.summary,...v.items.map(x=>x.title)].join(' '),v.people);
    const included=new Set(),matchedStories=new Set();
    function eventButton(e,v){
      const link=button('',()=>openEpisode(e.id,false,v?.id),'story-event');
      if(v)link.dataset.plot=v.id;
      else link.dataset.extra=e.id;
      link.innerHTML=episodeArt(e)+'<span>'+esc(e.title)+'</span>';
      return link;
    }
    for(const {title,stories} of groups){
      const group=el('section',null,'story-era');
      group.append(el('h2',title));
      for(const story of stories){
        if(cycle&&story!==cycle)continue;
        const whole=match(title+' '+story.title);
        if(whole)matchedStories.add(story.id);
        const section=el('details',null,'plot');
        section.dataset.cycle=story.id;
        section.open=!!cycle||!whole;
        if(!whole)section.classList.add('search-match');
        if(cycle)section.classList.add('selected-plot');
        const introductions=[];
        let cover;
        for(const branch of story.branches){
          let list,box,previous;
          for(const {episode,version,period,gap} of branch){
            if(!whole&&!match(period)&&!matches(episode,version)){list=null;continue}
            included.add(episode.id);
            if(gallery)continue;
            if(!cover){
              cover=el('summary');
              cover.innerHTML=episodeArt(episode)+'<b>'+esc(story.title)+'</b>'+glyph(6);
              section.append(cover,window.materialStar({type:'plot',key:story.id}));
              if(story.era&&!safe)section.append(note(story.era));
            }
            if(!box){
              box=el('section',null,'plot-branch');
              box.dataset.book=version.book;
              box.append(el('h3',edition(version.book)));
              if(whole)introductions.push(()=>introduction(box,branch));
              section.append(box);
            }
            if(gap)box.append(note('Часть событий скрыта'));
            if(!list||gap){list=el('ol');box.append(list)}
            const item=el('li');
            if(whole&&previous&&!gap){
              const edge=index.transitions.get(version.id)?.find(e=>e.from.version===previous&&e.to.version===version);
              if(edge){
                const label={order:'Порядок событий',cause:'Прямая причина',influence:'Влияние'}[edge.kind];
                const reason=el('p',null,'plot-transition');
                reason.dataset.kind=edge.kind;
                reason.append(el('strong',label),' · '+edge.reason);
                item.append(reason);
              }
            }
            if(period)item.append(note(period));
            item.append(eventButton(episode,version));
            list.append(item);
            previous=version;
          }
        }
        if(cover){
          if(whole){
            // Restore the same controls before history applies detail states and focus.
            const loaded=filters.loadedPlots??=[];
            function expand(){
              if(!loaded.includes(story.id))loaded.push(story.id);
              for(const add of introductions)add();
              related(section,story);
              practice(section,story.branches.flatMap(b=>b.map(n=>n.version)),index,story.title);
            }
            if(section.open||loaded.includes(story.id))expand();
            else cover.addEventListener('click',expand,{once:true});
          }else section.append(button('Весь сюжет',()=>showPlot(story.id)));
          group.append(section);
        }
      }
      if(group.children.length>1)out.append(group);
    }
    // Some editions have illustrations for events outside their editorial sequence.
    const extra=[];
    const candidates=era||cycle?new Set((cycle?[cycle]:stories).flatMap(t=>index.cycle.get(t.id))):index.byId.values();
    for(const e of candidates){
      if(included.has(e.id))continue;
      if(!q||e.cycles.some(id=>matchedStories.has(id))||e.versions.some(v=>matches(e,v))){
        included.add(e.id);
        extra.push(e);
      }
    }
    if(!included.size){
      out.append(note('Ничего не найдено'+(safe?' среди доступных событий.':'.')),
        button('Сбросить поиск',()=>{search.value='';draw();search.focus()}));
    }else if(gallery){
      showGallery(included);
    }else if(extra.length){
      const more=el('section',null,'story-extra');
      more.append(el('h2','Другие события'));
      for(const e of extra)more.append(eventButton(e));
      out.append(more);
    }
  }

  function showGallery(included){
    const items=new Map();
    const order=era||cycle?included:index.byId.keys();
    for(const key of order)if(included.has(key)){
      const e=index.byId.get(key);
      const id='episode-'+e.id;
      items.set(id,{id,name:e.title,episode:e.id});
    }
    if(items.has(filters.picture)){
      const card=button('Открыть эпизод',()=>openEpisode(items.get(filters.picture).episode));
      feed.replaceChildren();
      pictureViewer({feed,filters,el,button,row,items,card,toGrid:previousScreen});
      return;
    }
    const grid=el('div',null,'story-grid');
    for(const [id,item] of items){
      const tile=button('',()=>change({picture:id}),'tile');
      tile.dataset.picture=id;
      tile.innerHTML=portrait(item);
      tile.append(el('b',item.name));
      grid.append(tile);
    }
    out.append(el('h2','Иллюстрации · '+items.size),grid);
  }
  search.oninput=draw;
  draw();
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
  let start,distance,lastTap;
  function span(){
    const [a,b]=points.values();
    return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  }
  frame.onpointerdown=e=>{
    if(e.button!==0)return;
    frame.setPointerCapture(e.pointerId);
    points.set(e.pointerId,e);
    start=points.size===1?e:null;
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
    if(filters.zoom===1&&Math.abs(dx)>Math.max(50,Math.abs(dy)))turn(dx<0?1:-1);
    if(Math.hypot(dx,dy)>10){lastTap=null;return}
    if(lastTap&&e.timeStamp-lastTap.timeStamp<350&&
        Math.hypot(e.clientX-lastTap.clientX,e.clientY-lastTap.clientY)<30){
      scale(filters.zoom===1?2:1);
      lastTap=null;
    }else lastTap=e;
  };
  frame.focus({preventScroll:true});
}
