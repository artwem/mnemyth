'use strict';

function openPair(a,b){
  if(!D[a]||(b&&!D[b]))return;
  // A search overlay can start above an existing comparison.
  switchSection('kin');
  $('kinLookup').restore([{query:'',id:a},{query:'',id:b||''}]);
  saveScreen();
}

function pairSearch(query){
  const words=norm(query).replace(/^как связаны\s+/,'').replace(/\?$/,'')
    .replace(/[,;+&]|\sи\s/g,' ').split(/\s+/).filter(Boolean);
  if(words.length<2||words.length>10)return;
  function resolve(name){
    const ids=nameSearch.lookup(name);
    return L.filter(p=>ids.includes(p.id));
  }
  const pairs=[];
  for(let i=1;i<words.length;i++){
    const a=resolve(words.slice(0,i).join(' ')),b=resolve(words.slice(i).join(' '));
    for(const left of a)for(const right of b){
      if(left===right)continue;
      // Offer a named comparison for homonyms only with a unique, explicit link.
      if(a.length>1||b.length>1){
        if(!left.partners.includes(right.id)&&!left.related.some(([id])=>id===right.id))continue;
      }
      pairs.push({a:left,b:right});
    }
  }
  if(pairs.length===1)return pairs[0];
}

// Coordinates describe generations. Supporting parents never replace a selected endpoint.
function pairLayout(route){
  const {ids,up,down,context=[],steps}=route;
  const nodes=new Map(),edges=[];
  const place=(id,x,y)=>{if(id)nodes.set(id,{x,y})};
  const edge=(from,to,kind='family')=>{if(from&&to)edges.push({from,to,kind})};
  const a=ids[0],b=ids.at(-1);
  if(steps){
    ids.forEach((id,i)=>place(id,i%2?1:0,ids.length===2?0:i));
    for(const s of steps)edge(s.from,s.to,s.kind);
  }else if(ids.length===2){
    const p=ids[up],child=up?a:b;
    place(p,0,0);place(context[0],1,0);place(child,context.length ? .5 : 0,1);
    edge(p,child);edge(context[0],child);
  }else if(up===1&&down===1){
    const parent=ids[1];
    if(route.common.length>1){
      place(parent,0,0);place(context[0],1,0);
      place(a,0,1);place(b,1,1);
      for(const p of [parent,context[0]]){edge(p,a);edge(p,b)}
    }else{
      place(parent,1,0);place(context[0],0,0);place(context[1],2,0);
      place(a,context[0] ? .5 : 0,1);place(b,context[1]?1.5:2,1);
      edge(context[0],a);edge(parent,a);edge(parent,b);edge(context[1],b);
    }
  }else{
    ids.forEach((id,i)=>{
      place(id,!up||!down?0:i===up ? .5 : i<up?0:1,Math.abs(i-up));
      if(i)edge(ids[i-1],id);
    });
  }
  return {nodes,edges};
}

function drawPair(host,route,el,button,saved){
  const {nodes,edges}=pairLayout(route);
  const pts=[...nodes.values()];
  const width=120+Math.max(...pts.map(p=>p.x))*120;
  const height=128+Math.max(...pts.map(p=>p.y))*136;
  const port=el('div',null,'pair-port'),world=el('div',null,'pair-world');
  port.tabIndex=0;
  port.setAttribute('aria-label','Схема связей. Стрелки перемещают, плюс и минус меняют масштаб.');
  world.style.width=width+'px';world.style.height=height+'px';
  const lines=document.createElementNS('http://www.w3.org/2000/svg','svg');
  lines.setAttribute('aria-hidden','true');
  world.append(lines);
  for(const [id,p] of nodes){
    p.x=p.x*120+60;p.y=p.y*136+47;
    const endpoint=id===route.ids[0]||id===route.ids.at(-1);
    const link=el('button',null,'pair-node'+(endpoint?' endpoint':''));
    link.dataset.person=id;link.dataset.act='tree';
    link.style.left=p.x+'px';link.style.top=p.y+'px';
    link.innerHTML=portrait(D[id])+'<span>'+esc(D[id].name)+'</span>';
    link.title=D[id].name;
    world.append(link);
  }
  for(const e of edges){
    const from=nodes.get(e.from),to=nodes.get(e.to);
    const [u,v]=from.y<to.y?[from,to]:[to,from];
    const path=document.createElementNS(lines.namespaceURI,'path');
    const y=u.y+81;
    const split=route.half&&u.x===180?(v.x<u.x?-9:9):0;
    path.setAttribute('d',route.steps?`M${u.x} ${u.y} L${v.x} ${v.y}`:
      `M${u.x+split} ${u.y} V${y} H${v.x} V${v.y}`);
    path.setAttribute('class','edge-'+e.kind);
    lines.append(path);
  }
  const state={zoom:1,x:.5,y:.5,...saved};
  // Restore the space above source links before history restores scrollY.
  if(state.height)port.style.height=state.height;
  const toolbar=el('div',null,'pair-actions');
  const minus=button('−',()=>scale(state.zoom/1.35));
  const plus=button('+',()=>scale(state.zoom*1.35));
  const reset=button('Вписать',()=>{Object.assign(state,{x:.5,y:.5,zoom:1});paint()});
  minus.setAttribute('aria-label','Уменьшить схему');
  plus.setAttribute('aria-label','Увеличить схему');
  toolbar.append(minus,reset,plus);
  port.append(world);
  const controls=el('div',null,'zoom-controls pair-tools');
  const legend=el('details',null,'pair-legend');
  legend.append(el('summary','Легенда'),el('span','Выбранная пара','pair-endpoints'));
  for(const [kind,label] of [['family','Родство'],['pair','Пара'],['related','Другие связи']])
    legend.append(el('span',label,'edge-'+kind));
  controls.append(legend,toolbar);
  host.append(port,controls);
  let base=1;
  function paint(){
    const w=port.clientWidth,h=port.clientHeight;
    if(!w||!h)return;
    base=Math.min(w/width,h/height,1.2);
    const z=base*state.zoom;
    const bound=(x,r)=>r>=.5 ? .5 : Math.min(1-r,Math.max(r,x));
    state.x=bound(state.x,w/(width*z*2));state.y=bound(state.y,h/(height*z*2));
    world.style.transform=`translate(${w/2-width*state.x*z}px,${h/2-height*state.y*z}px) scale(${z})`;
    minus.disabled=state.zoom<=1;plus.disabled=state.zoom>=Math.max(3,2/base);
    port.style.touchAction=state.zoom===1?'pan-y':'none';
  }
  function scale(value,x=0,y=0){
    const next=Math.min(Math.max(3,2/base),Math.max(1,value));
    state.x+=x/width/base*(1/state.zoom-1/next);
    state.y+=y/height/base*(1/state.zoom-1/next);
    state.zoom=next;paint();
  }
  function pan(dx,dy){
    state.x-=dx/width/base/state.zoom;
    state.y-=dy/height/base/state.zoom;
    paint();
  }
  const points=new Map();
  let dragged=false,start;
  function gesture(){
    const [a,b=a]=points.values();
    return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
      distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
  }
  port.onpointerdown=e=>{
    if(e.button)return;
    if(!points.size){dragged=false;start=e}
    points.set(e.pointerId,e);
    if(points.size>1)dragged=true;
    e.target.setPointerCapture(e.pointerId);
  };
  port.onpointermove=e=>{
    if(!points.has(e.pointerId))return;
    if(!dragged&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<5)return;
    dragged=true;
    const before=gesture();
    points.set(e.pointerId,e);
    const now=gesture(),r=port.getBoundingClientRect();
    pan(now.x-before.x,now.y-before.y);
    if(before.distance)scale(state.zoom*now.distance/before.distance,now.x-r.left-r.width/2,now.y-r.top-r.height/2);
  };
  port.onpointerup=port.onpointercancel=e=>points.delete(e.pointerId);
  port.addEventListener('click',e=>{if(e.detail&&dragged)e.stopPropagation()},true);
  port.onwheel=e=>{
    if(!e.ctrlKey&&state.zoom===1)return;
    e.preventDefault();
    const r=port.getBoundingClientRect();
    scale(state.zoom*Math.exp(-e.deltaY*.002),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
  };
  port.onkeydown=e=>{
    const action={ArrowLeft:()=>pan(55,0),ArrowRight:()=>pan(-55,0),ArrowUp:()=>pan(0,55),
      ArrowDown:()=>pan(0,-55),'+':plus.onclick,'=':plus.onclick,'-':minus.onclick,Home:reset.onclick,'0':reset.onclick}[e.key];
    if(action){e.preventDefault();action()}
  };
  const observer=new ResizeObserver(()=>{
    if(!port.isConnected){observer.disconnect();return}
    const h=Math.min(height*1.12,port.clientWidth*height/width,Math.max(260,innerHeight*.44));
    if(!port.clientWidth)return;
    state.height=Math.round(h)+'px';
    port.style.height=state.height;
    paint();
  });
  observer.observe(port);
  return state;
}

function pairResult(a,b,index,{el,button,eventButton,openRef,differences},saved={}){
  const data=kinship.connections(a,b,index);
  const box=el('section',null,'kinship');
  const controls=el('div',null,'pair-tabs'),body=el('div');
  const state={tab:data.blood.length?'blood':data.other.length?'other':data.shared.length?'shared':'blood',
    blood:0,other:0,...saved};
  const titles={blood:'Родство',other:'Другие связи',shared:'Общие события'};
  const name=id=>D[id].name;
  const direct=new Map(),evidence=new Map(),known=new Set();
  function remember(ref){
    if(ref)evidence.set([ref.b,ref.f,ref.p].join(':'),ref);
  }
  function add(text,book,ref){
    if(!direct.has(text))direct.set(text,new Set());
    direct.get(text).add(book);
    remember(ref);
  }
  // Compare alternative parents directly without introducing them into ancestry paths.
  for(const book of bookScope?[bookScope]:Object.keys(B)){
    const graph=kinship.graph(book);
    for(const [child,parent] of [[a,b],[b,a]]){
      const o=graph.get(child);
      if(!o||o.parents.includes(parent)||!o.alt.some(v=>v.parents.includes(parent)))continue;
      const role=kinship.term(parent,'отец','мать','родитель');
      add('Другая версия · '+name(parent)+' — '+role+', '+name(child)+' — '+
        kinship.term(child,'сын','дочь','ребёнок')+'.',book);
      known.add([book,parent,role].join(':'));
    }
  }
  // Only fold identical statements after resolving the role in each book.
  for(const route of data.blood){
    if(route.up>1||route.down>1)continue;
    for(const book of route.books){
      add(kinship.explain(route),book);
      if(route.up&&route.down){
        for(const id of [a,b])known.add([book,id,kinship.term(id,'брат','сестра')].join(':'));
      }else{
        const parent=route.ids[route.up],child=route.up?a:b;
        known.add([book,parent,kinship.term(parent,'отец','мать')].join(':'));
        known.add([book,child,kinship.term(child,'сын','дочь')].join(':'));
      }
    }
  }
  for(const {left,right,ref} of pairEvidence(a,b,bookScope)){
    if(!known.has([ref.b,a,left].join(':'))){
      const role=term=>term.replace(' близнец','-близнец');
      add(pairNote(a,b)||(left==='друг'&&right==='друг'?name(a)+' и '+name(b)+' — друзья.':
        name(a)+' — '+role(left)+', '+name(b)+' — '+role(right)+'.'),ref.b);
      known.add([ref.b,a,left].join(':'));
      known.add([ref.b,b,right].join(':'));
    }
    remember(ref);
  }
  for(const route of data.other){
    if(route.steps.length!==1)continue;
    const edge=route.steps[0];
    for(const book of route.books){
      if(edge.kind==='pair'&&partnerRole(a,b,book)!=='пара')continue;
      if(edge.kind==='related'){
        if(known.has([book,edge.to,edge.label].join(':')))continue;
        known.add([book,edge.to,edge.label].join(':'));
        if(['ближайший друг','друг'].includes(edge.label))
          for(const id of [a,b])known.add([book,id,'друг'].join(':'));
      }
      add(describe(edge),book,edge.ref);
    }
  }
  for(const [from,to] of [[a,b],[b,a]]){
    for(const link of profileHighlights(from,bookScope,false)){
      if(link.id!==to)continue;
      for(const ref of link.refs){
        const graph=kinship.graph(ref.b);
        if(!graph.has(a)||!graph.has(b))continue;
        if(!known.has([ref.b,to,link.label].join(':')))add(name(to)+' · '+link.label,ref.b);
        remember(ref);
      }
    }
  }
  if(direct.size){
    const answer=el('div',null,'pair-answer');
    const groups=new Map();
    for(const [text,books] of direct){
      const versions=Object.keys(B).filter(k=>books.has(k)).map(k=>B[k]).join(' · ');
      if(!groups.has(versions))groups.set(versions,[]);
      groups.get(versions).push(el('div',text));
    }
    for(const [versions,lines] of groups)answer.append(...lines,el('small',versions));
    box.append(answer);
  }
  box.append(controls,body);
  box.snapshot=()=>state;
  for(const [key,text] of Object.entries(titles)){
    const tab=button(text,()=>{
      if(state.tab===key)return;
      state.tab=key;state.map=null;draw();
    });
    tab.dataset.relation=key;
    controls.append(tab);
  }
  function describe(edge){
    const {from,to,kind,label}=edge;
    if(kind==='family')return kinship.explain({ids:[from,to],up:0,down:1});
    if(kind==='pair')return name(from)+' и '+name(to)+' — пара.';
    if(kind==='event')return name(from)+' → '+name(to)+' · '+label;
    const roles={
      'наставник':['наставник','ученик'],'наставница':['наставница','ученик'],
      'ученик':['ученик','наставник'],'воспитательница':['воспитательница','воспитанник'],
      'приёмный отец':['приёмный отец','приёмный сын'],'приёмная мать':['приёмная мать','приёмный сын']
    };
    if(roles[label]){
      const [role,other]=roles[label];
      const counterpart=label==='ученик'&&from==='demeter'?'наставница':other;
      return name(to)+' — '+role+', '+name(from)+' — '+counterpart+'.';
    }
    if(['ближайший друг','друг'].includes(label))return name(from)+' и '+name(to)+' — друзья.';
    return name(from)+' → '+name(to)+' · '+label;
  }
  function sources(route){
    const details=el('details',null,'pair-sources');
    details.append(el('summary','Источники и упоминания'));
    if(evidence.size){
      details.append(el('h4','Прямые связи'));
      for(const r of evidence.values())details.append(button(B[r.b]+' · '+r.c+' · § '+r.p,()=>showPassage(r)));
    }
    for(const book of route?.books||[]){
      const refs=new Map();
      for(const edge of route.steps||[])if(edge.ref){
        const r=edge.ref;
        const item=button('Связь в эпизоде · '+r.c+' · § '+r.p,()=>openRef(r));
        refs.set(r.f+':'+r.p,item);
      }
      const ids=route.steps?route.ids:route.ids.filter((id,i)=>i!==route.up);
      for(const id of ids){
        const entries=kinship.graph(book).get(id).refs;
        const r=entries.find(x=>x.type.includes('родство'))||entries[0];
        if(!r||refs.has(r.f+':'+r.p))continue;
        const kind=(!route.steps&&r.type.includes('родство')?'Родство · ':'Упоминание · ')+name(id);
        const item=button(kind+' · '+r.c+' · § '+r.p,()=>showRef(r.rid,id,D[id].refs.findIndex(x=>x.rid===r.rid)));
        refs.set(r.f+':'+r.p,item);
      }
      if(refs.size)details.append(el('h4',B[book]),...refs.values());
    }
    details.append(el('p','Схема построена по справочнику. В абзаце с упоминанием персонажа может не быть описания самой связи.','muted'));
    body.append(details);
  }
  function events(host){
    for(const {e,v} of data.shared){
      const link=eventButton(e,v.id);
      link.insertAdjacentHTML('afterbegin',episodeArt(e));
      link.classList.add('pair-event');
      host.append(link,el('p',B[v.book]+' · '+v.summary));
      for(const r of v.relations){
        if([a,b].includes(r.subject)&&[a,b].includes(r.object))
          host.append(el('p',name(r.subject)+' → '+name(r.object)+' · '+r.text));
      }
    }
  }
  function more(route){
    if(differences){
      if(state.tab!=='shared'&&data.shared.length){
        const shared=el('details');
        shared.append(el('summary','Общие события · '+data.shared.length));
        events(shared);
        body.append(shared);
      }
      const compare=el('details');
      compare.append(el('summary','Различия'),differences());
      body.append(compare);
    }
    if(route||evidence.size)sources(route);
  }
  function draw(){
    for(const t of controls.children)t.setAttribute('aria-pressed',String(t.dataset.relation===state.tab));
    body.replaceChildren();
    const rows=data[state.tab];
    if(!rows.length){
      body.append(el('p',{blood:'В пределах одной книги общего предка найти не удалось.',
        other:'Других связей в справочнике не найдено.',
        shared:'Совместных эпизодов в доступных версиях пока нет.'}[state.tab],'muted'));
      more();
      return;
    }
    if(state.tab==='shared'){
      events(body);
      more();
      return;
    }
    const route=rows[state[state.tab]]||rows[0];
    if(rows.length>1){
      const choices=el('select');
      choices.setAttribute('aria-label','Вариант связи');
      rows.forEach((v,i)=>{
        const via=v.steps?(v.steps.length===1?v.steps[0].label:v.ids.slice(1,-1).map(name).join(' → ')):name(v.ids[v.up]);
        choices.add(new Option((i+1)+' / '+rows.length+' · '+via+' · '+v.books.map(k=>B[k]).join(', '),i,false,v===route));
      });
      choices.onchange=()=>{state[state.tab]=Number(choices.value);state.map=null;draw()};
      body.append(choices);
    }
    const caption=route.steps?(route.steps.length===1?describe(route.steps[0]):'Связь через других персонажей'):kinship.explain(route);
    if(!direct.has(caption)&&!(route.steps?.length===1&&route.steps[0].kind==='pair'))
      body.append(el('h3',caption[0].toUpperCase()+caption.slice(1),direct.size?'pair-caption':'pair-answer'));
    state.map=drawPair(body,route,el,button,state.map);
    if(route.steps){
      if(route.steps.length===1){
        const edge=route.steps[0];
        const label={pair:'Супруги или возлюбленные',event:'Связь из эпизода',related:'Связь из справочника'};
        body.append(el('p',label[edge.kind],'pair-step edge-'+edge.kind));
      }else for(const edge of route.steps)body.append(el('p',describe(edge),'pair-step edge-'+edge.kind));
    }else if(route.ids.length>2){
      body.append(el('p',route.ids.map(name).join(' → '),'pair-chain'));
    }
    body.append(el('p',route.books.map(k=>B[k]).join(' · '),'muted'));
    more(route);
  }
  draw();
  return box;
}
