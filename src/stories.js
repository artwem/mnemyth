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
