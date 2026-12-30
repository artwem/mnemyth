'use strict';

// The olive is ornament. Only the coloured lines encode relationships.
function paintOlive(canvas){
  const c=canvas.getContext('2d');
  canvas.width=canvas.height=3000;
  c.scale(3,3);
  let seed=147;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const bg=c.createRadialGradient(500,435,40,500,500,630);
  bg.addColorStop(0,'#28514a');bg.addColorStop(.6,'#10332f');bg.addColorStop(1,'#021819');
  c.fillStyle=bg;c.fillRect(0,0,1000,1000);
  for(let i=0;i<2200;i++){
    c.fillStyle='rgba(255,215,132,'+rand()*.65+')';
    c.beginPath();c.arc(rand()*1000,rand()*1000,rand()**5*2+.4,0,7);c.fill();
  }
  c.save();
  c.translate(500,460);
  for(let r of [391,405,410,447]){
    c.strokeStyle='#e7c38450';c.lineWidth=1;
    c.beginPath();c.arc(0,0,r,0,7);c.stroke();
  }
  for(let i=0;i<96;i++){
    c.rotate(Math.PI/48);c.fillStyle='#ffe2a894';c.fillRect(0,410,1,i%4?7:22);
  }
  c.restore();
  function limb(x,y,angle,length,w,n,root=false){
    const u=x+Math.sin(angle)*length,v=y-Math.cos(angle)*length;
    const bend=(rand()-.5)*length*.65;
    const a=(x+u)/2+Math.cos(angle)*bend,b=(y+v)/2+Math.sin(angle)*bend;
    c.lineCap='round';
    for(const [color,factor,shift] of [['#46331c',1,0],['#c9934f',.82,0],['#765029',.52,.07],['#f5d490',.13,-.25],['#e3b976',.09,.16]]){
      if(w<2&&factor<.75)continue;
      c.beginPath();c.moveTo(x+w*shift,y);c.quadraticCurveTo(a+w*shift,b,u+w*shift*.5,v);
      c.lineWidth=Math.max(.65,w*factor);c.strokeStyle=color;c.stroke();
    }
    if(n===0){
      if(!root)for(let j=0;j<7;j++){
        c.fillStyle=['#a88a47','#dbb86c','#8d995d','#516e4c','#e4c67f'][Math.floor(rand()*5)];
        c.beginPath();c.ellipse(u+rand()*30-15,v+rand()*22-11,4+rand()*7,1.8,rand()*3,0,7);c.fill();
      }
      return;
    }
    for(const side of [-1,1]){
      const next=angle*.83+side*(.21+rand()*.62)+(root?Math.sign(angle)*.48:0);
      limb(u,v,next,length*(.63+rand()*.2),w*.64,n-1,root);
    }
  }
  for(let i=-4;i<=4;i++)limb(500,792,Math.sign(i||1)*(Math.PI-Math.abs(i)*.35),70,28,5,true);
  for(let i=0;i<36;i++){
    const offset=i*2.7;
    c.lineWidth=6+rand()*5;
    c.strokeStyle=['#7b542c','#bd8743','#edc272','#936638','#e4ab5c'][i%5];
    c.beginPath();c.moveTo(407+offset*2,826+rand()*10);
    c.bezierCurveTo(600-offset,730,363+offset,688,451+offset*.55,589);
    c.stroke();
  }
  for(let i=-4;i<=4;i++)limb(474,605,i*.35,141+rand()*42,34-Math.abs(i)*4,7);
}

function olivePositions(people){
  // Reserve landmarks first, then place families near their generation.
  const fixed={chaos:[15,27],gaia:[8,25],uranus:[22,25],cronus:[4,18],rhea:[26,18],
    zeus:[15,15],poseidon:[4,11],hera:[25,10],athena:[11,6],apollo:[19,5],heracles:[15,2]};
  const slots=[],nodes=new Map(),levels=new Map();
  for(let y=1;y<=29;y++)for(let x=1;x<=29;x++)slots.push([x,y]);
  function level(o,path=[]){
    if(levels.has(o.id))return levels.get(o.id);
    if(path.includes(o.id)||path.length>14)return 0;
    const d=o.parents.length?1+Math.max(...o.parents.map(id=>level(D[id],[...path,o.id]))):
      ({p:0,t:1,o:3,n:4,r:7,h:8,m:5,g:5}[o.k]||0);
    levels.set(o.id,d);
    return d;
  }
  const groups=[...new Set(people.map(o=>o.group))];
  const ordered=[...people].sort((a,b)=>Number(b.id in fixed)-Number(a.id in fixed)||
    b.kids.length-a.kids.length);
  for(const o of ordered){
    const anchor=fixed[o.id];
    const x=anchor?.[0]??(2+26*groups.indexOf(o.group)/groups.length);
    const y=anchor?.[1]??Math.max(1,27-level(o)*3);
    let at=0,best=Infinity;
    slots.forEach(([u,v],i)=>{
      const d=(u-x)**2+4*(v-y)**2;
      if(d<best){at=i;best=d}
    });
    const [u,v]=slots.splice(at,1)[0];
    nodes.set(o.id,{o,x:u/30,y:v/30,anchor:!!anchor});
  }
  return nodes;
}

function renderOlive(saved,el,button){
  const root=$('v-great');
  root.innerHTML=`<div class="olive-search"><input type="search" placeholder="Найти персонажа" aria-label="Найти на Великом Древе">
    <button class="control" aria-label="На весь экран">${glyph(21)}</button><div class="olive-hits" hidden></div></div>
    <div class="olive-key" role="group" aria-label="Легенда связей"><label><input type="checkbox">Все связи</label></div>
    <div class="olive-map"><div class="olive-port" tabindex="0" aria-label="Великое Древо. Стрелки перемещают карту, плюс и минус меняют масштаб">
      <div class="olive-title" hidden>Великое древо</div><canvas aria-hidden="true"></canvas><svg class="olive-lines" aria-hidden="true"></svg><div class="olive-nodes"></div>
      <div class="olive-mini" hidden><i></i></div>
      <div class="olive-actions"><button aria-label="Отдалить">−</button><button>Целиком</button><button aria-label="Приблизить">+</button></div>
    </div>
    <aside class="olive-detail" hidden></aside></div>
    <p class="muted">Выберите портрет, чтобы увидеть его связи. «Вписать связи» покажет всех вместе. Приблизьте древо, чтобы прочитать имена.</p>`;
  const q=s=>root.querySelector(s),port=q('.olive-port'),canvas=q('canvas'),lines=q('.olive-lines'),
    layer=q('.olive-nodes'),mini=q('.olive-mini'),detail=q('.olive-detail'),key=q('.olive-key');
  const nodes=olivePositions(L),state={x:.5,y:.5,z:1,id:null,...saved};
  state.layers=Object.assign([true,true,true,true,false],saved?.layers);
  const kinds=[['Родители и дети','#ffda84'],['Пары','#ff9381'],['Другие связи','#86e5e0'],
    ['Братья и сёстры','#a8d1ff'],['Другие версии родства','#e4bcff']];
  const dash=['','7 4','2 4','10 4 2 4','4 5'];
  // Reverse records in the directory quote the original role, not the target's.
  const inverse={
    eros1:{chaos:'предшествует Эроту, не родитель'},athena:{erichthoniusA:'воспитанник'},
    hephaestus:{pandora:'создана Гефестом'},chiron:{achilles:'ученик',jason:'ученик'},
    amphitryon:{heracles:'воспитанник'},bellerophon:{pegasus:'крылатый конь'},
    polybus:{oedipus:'приёмный сын'},meropeO:{oedipus:'приёмный сын'},
    ganymede:{zeus:'возлюбленный'},patroclus:{achilles:'ближайший друг'}
  };
  function relations(o){
    if(nodes.get(o.id).relations)return nodes.get(o.id).relations;
    const rows=[];
    const add=(id,k,label)=>rows.push([id,k,label]);
    const parent=id=>kinship.term(id,'отец','мать','родитель');
    const child=id=>kinship.term(id,'сын','дочь','ребёнок');
    for(const id of o.parents)add(id,0,parent(id));
    for(const id of o.kids)add(id,0,child(id));
    for(const id of o.partners)add(id,1,'пара');
    for(const {id,label} of kinship.siblings(o))add(id,3,label);
    for(const [id,label] of o.related){
      const reverse=label.startsWith('связанный персонаж: ');
      add(id,2,reverse?inverse[o.id]?.[id]||'другая связь':label);
    }
    const alt=new Set(o.alt.flatMap(a=>a.parents));
    for(const id of alt)if(!o.parents.includes(id))add(id,4,parent(id)+' по другой версии');
    for(const id of o.altKids)if(!o.kids.includes(id))add(id,4,child(id)+' по другой версии');
    nodes.get(o.id).relations=rows;
    return rows;
  }
  root.snapshot=()=>({...state,layers:[...state.layers]});
  paintOlive(canvas);
  const title=q('.olive-title');
  const fit=()=>Math.min(port.clientWidth,port.clientHeight-58);
  const maxZoom=()=>Math.max(1,canvas.width/fit());
  const roles=new Map();
  let links=[],linked=new Set(),size,left,top,centerX,centerY;
  // Keep the map coordinates, separating overlapping portraits only in the selection.
  function focusLayout(w,h){
    const focus=nodes.get(state.id),all=[focus,...linked];
    const xs=all.map(n=>n.x),ys=all.map(n=>n.y);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const side=Math.min(canvas.width,(w-88)/Math.max(.001,x1-x0),(h-88)/Math.max(.001,y1-y0));
    const cx=(x0+x1)/2,cy=(y0+y1)/2;
    if(all.length<=2)return {points:new Map(all.map(n=>[n,n])),cx,cy,side,step:76};
    const points=new Map();
    // A dense branch (Zeus has 50 immediate neighbours) needs room for every portrait.
    // Preserve the direction of each connection where possible.
    const rings=Math.ceil((Math.sqrt(1+4*linked.size/3)-1)/2);
    const step=Math.min(104,(Math.min(w,h)-18)/(2*rings+1));
    points.set(focus,{x:cx,y:cy});
    const angle=n=>Math.atan2(n.y-focus.y,n.x-focus.x);
    const ordered=[...linked].sort((a,b)=>angle(a)-angle(b));
    let remaining=linked.size;
    for(let i=1;i<=rings;i++){
      const count=Math.round(remaining*i/((rings+i)*(rings-i+1)/2));
      const row=[];
      for(let j=count-1;j>=0;j--)row.unshift(ordered.splice(Math.floor(j*remaining/count),1)[0]);
      const offset=angle(row[0]);
      row.forEach((n,j)=>{
        const theta=offset+2*Math.PI*j/count;
        points.set(n,{x:cx+Math.cos(theta)*step*i/side,y:cy+Math.sin(theta)*step*i/side});
      });
      remaining-=count;
    }
    return {points,cx,cy,side,step};
  }
  let layout;
  function paint(){
    const w=port.clientWidth,h=port.clientHeight-58;
    if(w<120||h<120)return;
    detail.classList.toggle('compact',!!state.compact);
    const bottom=state.id&&!state.compact&&detail.offsetWidth===w;
    const freeW=state.id&&!state.compact&&!bottom?w-detail.offsetWidth-12:w;
    const freeH=bottom?h-detail.offsetHeight:state.compact?h-58:h;
    if(layout&&(layout.w!==freeW||layout.h!==freeH))layout=null;
    const current=state.id&&(layout??={...focusLayout(freeW,freeH),w:freeW,h:freeH});
    const min=state.id?Math.min(1,current.side/fit()):1;
    if(state.center&&current){
      const p=current.points.get(nodes.get(state.id));
      state.x=p.x;state.y=p.y;state.center=false;
    }
    if(state.fitting&&current){
      state.x=current.cx;state.y=current.cy;state.z=current.side/fit();
    }
    reset.textContent=state.id?'Вписать связи':'Целиком';
    state.z=Math.max(min,Math.min(state.z,maxZoom()));
    size=fit()*state.z;
    minus.disabled=state.z<=min;
    plus.disabled=state.z>=maxZoom();
    const gap=(h-size)/2;
    title.hidden=!!state.id||gap<64;
    title.style.height=title.hidden?'0':gap+'px';
    const bound=(x,d)=>Math.min(1-Math.min(.5,d/size/2),Math.max(Math.min(.5,d/size/2),x));
    if(!state.id){state.x=bound(state.x,w);state.y=bound(state.y,h)}
    else if(!state.fitting){
      state.x=Math.min(1,Math.max(0,state.x));state.y=Math.min(1,Math.max(0,state.y));
    }
    centerX=freeW/2;centerY=freeH/2+(bottom||state.compact?58:0);
    left=centerX-state.x*size;top=centerY-state.y*size;
    canvas.style.transform='translate('+left+'px,'+top+'px) scale('+size/canvas.width+')';
    mini.hidden=state.z<=1||state.compact;
    Object.assign(mini.firstChild.style,{left:Math.max(0,-left/size*100)+'%',top:Math.max(0,-top/size*100)+'%',
      width:Math.min(100,w/size*100)+'%',height:Math.min(100,h/size*100)+'%'});
    const visible=new Set(),occupied=[];
    const xy=n=>{
      const p=current?current.points.get(n):n;
      return [left+p.x*size,top+p.y*size];
    };
    const order=state.id?current.points.keys():nodes.values();
    for(const n of order){
      if(!n)continue;
      const [x,y]=xy(n);
      if(x< -45||x>w+45||y< -40||y>h+40)continue;
      if(!current&&!n.anchor&&state.z<1.45)continue;
      const d=current?Math.min(n.o.id===state.id?55:46,Math.max(12,current.step*size/current.side-(n.o.id===state.id?5:10))):Math.min(54,Math.max(35,Math.min(w,h)*.11+state.z*1.6));
      if(!current&&occupied.some(([a,b])=>Math.abs(a-x)<Math.max(62,d+10)&&Math.abs(b-y)<d+15))continue;
      occupied.push([x,y]);visible.add(n);
      if(!n.btn){
        const b=button('',()=>state.id===n.o.id?showBrief():select(n.o.id),'olive-node');
        b.dataset.olive=n.o.id;
        b.setAttribute('aria-label',n.o.name);
        b.innerHTML=portrait(n.o)+'<span>'+esc(n.o.name.split(' (')[0])+'</span>';
        n.btn=b;
      }
      const b=n.btn;
      if(!b.isConnected)layer.append(b);
      b.style.cssText='left:'+x+'px;top:'+y+'px;width:'+d+'px;height:'+d+'px';
      b.classList.toggle('small',!!current&&current.step*size/current.side<70);
      const role=roles.get(n);
      if(b.dataset.role!==(role||'')){
        b.dataset.role=role||'';
        const label=b.lastElementChild;
        label.textContent=n.o.name.split(' (')[0];
        if(role)label.append(el('small',role));
        b.title=role?n.o.name+' — '+role:n.o.name;
        b.setAttribute('aria-label',b.title);
      }
      b.setAttribute('aria-pressed',String(n.o.id===state.id));
    }
    for(const b of [...layer.children])if(!visible.has(nodes.get(b.dataset.olive)))b.remove();
    lines.replaceChildren();
    function connect(a,b,k){
      const [x,y]=xy(a),[u,v]=xy(b),mid=(y+v)/2;
      // Spread the exits around the portrait on dense rings.
      const inset=current&&linked.size>10?(u-x)*.24:0;
      const curve=Math.abs(y-v)<1
        ?`Q${(x+u)/2} ${mid-Math.min(size*175/3000,Math.abs(u-x)*.45)}`
        :`C${x+inset} ${mid} ${u-inset} ${mid}`;
      const path=document.createElementNS(lines.namespaceURI,'path');
      path.setAttribute('d',`M${x} ${y} ${curve} ${u} ${v}`);
      path.setAttribute('stroke',kinds[k][1]);
      if(k)path.setAttribute('stroke-dasharray',dash[k]);
      lines.append(path);
    }
    if(current){
      // Keep the entire edge when one end lies outside the viewport.
      for(const [n,k] of links)connect(nodes.get(state.id),n,k);
    }else{
      const seen=new Set();
      for(const a of visible)for(const [id,k] of relations(a.o)){
        if(!state.layers[k])continue;
        const b=nodes.get(id);
        if(!visible.has(b))continue;
        const key=[a.o.id,id].sort().join('|')+'|'+k;
        if(seen.has(key))continue;
        seen.add(key);
        connect(a,b,k);
      }
    }
  }
  function revealSelection(){
    if(root.classList.contains('olive-full'))root.scrollTop=0;
    else root.scrollIntoView({block:'start'});
  }
  function showBrief(){
    select(state.id);
  }
  function select(id,move=true){
    const n=nodes.get(id);
    layout=null;
    if(move||!n)state.fitting=state.compact=false;
    if(!n&&state.id){state.x=state.y=.5;state.z=1}
    state.id=n?id:null;
    links=[];linked.clear();roles.clear();detail.replaceChildren();detail.hidden=!n;
    if(n){
      const o=n.o;
      if(move){state.center=true;state.z=Math.max(2.4,state.z)}
      const head=el('div',null,'olive-head');
      head.innerHTML=portrait(o)+'<div><b>'+esc(o.name)+'</b><small>'+esc(o.role)+'</small></div>';
      head.append(button('×',()=>select(null)));
      head.lastChild.setAttribute('aria-label','Снять выделение');
      const compact=button(o.name,showBrief,'olive-reopen');
      head.insertBefore(compact,head.lastChild);
      detail.append(head);
      const body=el('div',null,'olive-body');
      detail.append(body);
      if(o.note)body.append(el('p',o.note,'olive-brief'));
      body.append(button('Полная карточка ↗',()=>go(id),'olive-card'));
      const list=el('div',null,'olive-family');
      for(const [target,k,label] of relations(o)){
        const other=nodes.get(target);
        if(!state.layers[k]||!other)continue;
        links.push([other,k]);linked.add(other);
        roles.set(other,roles.has(other)?roles.get(other)+', '+label:label);
      }
      for(const [other,label] of roles){
        const row=button(other.o.name,()=>select(other.o.id));
        const [,k]=links.find(([n])=>n===other);
        row.style.setProperty('--tone',kinds[k][1]);
        row.append(el('small',label));
        list.append(row);
      }
      compact.textContent+=' · '+linked.size;
      body.append(el('strong','Связи · '+linked.size),list);
      detail.scrollTop=0;
    }
    canvas.style.opacity=n?'.45':'1';
    paint();
    if(n&&move)revealSelection();
  }
  const all=key.querySelector('input');
  const boxes=kinds.map(([label,color],i)=>{
    const line=el('label',label),check=el('input');
    check.type='checkbox';check.checked=state.layers[i];
    line.insertAdjacentHTML('afterbegin',`<svg width="32" height="8" aria-hidden="true"><path d="M0 4H32" stroke="${color}" stroke-width="3" stroke-dasharray="${dash[i]||'none'}"/></svg>`);
    line.prepend(check);key.append(line);
    return check;
  });
  function syncLayers(){
    all.checked=state.layers.every(Boolean);
    all.indeterminate=!all.checked&&state.layers.some(Boolean);
  }
  syncLayers();
  key.onchange=e=>{
    if(e.target===all)for(const box of boxes)box.checked=all.checked;
    state.layers=boxes.map(box=>box.checked);
    syncLayers();
    select(state.id,false);
  };
  const input=q('.olive-search input'),hits=q('.olive-hits');
  function find(id){
    input.value='';hits.hidden=true;select(id);
    port.focus({preventScroll:true});
  }
  input.oninput=()=>{
    hits.replaceChildren();
    const text=norm(input.value);
    hits.hidden=!text;
    if(!text)return;
    const found=L.filter(o=>norm(o.name+' '+(o.roman||'')).includes(text))
      .sort((a,b)=>Number(norm(b.name).startsWith(text))-Number(norm(a.name).startsWith(text))||sort(a,b));
    for(const o of found.slice(0,7))hits.append(button(o.name+' · '+K[o.k],()=>find(o.id)));
    if(!found.length)hits.textContent='Имя не найдено';
  };
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!hits.hidden)hits.querySelector('button')?.click();
    if(e.key==='Escape'){hits.hidden=true;e.stopPropagation()}
  };
  function zoom(z,x=centerX,y=centerY){
    const min=state.id?Math.min(1,layout.side/fit()):1;
    const next=Math.max(min,Math.min(maxZoom(),z));
    if(state.id&&next<state.z)state.compact=true;
    state.fitting=false;
    state.x+=(x-centerX)/size*(1-state.z/next);
    state.y+=(y-centerY)/size*(1-state.z/next);
    state.z=next;paint();
  }
  function move(dx,dy){state.fitting=false;state.x-=dx/size;state.y-=dy/size;paint()}
  const [minus,reset,plus]=q('.olive-actions').children;
  minus.onclick=()=>zoom(state.z/1.5);
  plus.onclick=()=>zoom(state.z*1.5);
  reset.onclick=()=>{
    if(state.id){state.compact=false;state.fitting=true;paint()}
    else{state.z=1;select(null)}
  };
  port.onkeydown=e=>{
    const action={ArrowLeft:()=>move(70,0),ArrowRight:()=>move(-70,0),ArrowUp:()=>move(0,70),
      ArrowDown:()=>move(0,-70),'+':plus.onclick,'-':minus.onclick,'0':reset.onclick,Home:reset.onclick}[e.key];
    if(action){e.preventDefault();action()}
  };
  port.onwheel=e=>{
    e.preventDefault();
    const r=port.getBoundingClientRect();
    const delta=Math.max(-300,Math.min(300,e.deltaY*(e.deltaMode?16:1)));
    zoom(state.z*Math.exp(-delta*.0025),e.clientX-r.left,e.clientY-r.top);
  };
  const points=new Map();
  let dragged=false,start;
  function span(){
    const [a,b]=points.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  }
  port.onpointerdown=e=>{
    if(e.button||e.target.closest('.olive-actions'))return;
    hits.hidden=true;
    if(!points.size){dragged=false;start=e}
    e.target.setPointerCapture(e.pointerId);
    points.set(e.pointerId,e);
    if(points.size>1)dragged=true;
  };
  port.onpointermove=e=>{
    const prev=points.get(e.pointerId);
    if(!prev)return;
    const old=points.size===2?span():0;
    points.set(e.pointerId,e);
    if(!dragged&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<6)return;
    dragged=true;port.setPointerCapture(e.pointerId);
    if(old){
      const [a,b]=points.values(),r=port.getBoundingClientRect();
      state.x-=(e.clientX-prev.clientX)/(2*size);
      state.y-=(e.clientY-prev.clientY)/(2*size);
      zoom(state.z*span()/old,(a.clientX+b.clientX)/2-r.left,(a.clientY+b.clientY)/2-r.top);
    }else move(e.clientX-prev.clientX,e.clientY-prev.clientY);
  };
  port.onpointerup=port.onpointercancel=e=>points.delete(e.pointerId);
  port.addEventListener('click',e=>{
    if(dragged&&e.detail&&!e.target.closest('.olive-actions'))e.stopPropagation();
    else if(!e.target.closest('button'))select(null);
  },true);
  const full=q('.olive-search button');
  full.onclick=()=>{
    const active=root.classList.toggle('olive-full');
    full.setAttribute('aria-label',active?'Выйти из полноэкранного режима':'На весь экран');
    full.innerHTML=active?'×':glyph(21);layout=null;paint();
  };
  root.onkeydown=e=>{if(e.key==='Escape'&&root.classList.contains('olive-full'))full.click()};
  const observer=new ResizeObserver(()=>{layout=null;paint()});
  observer.observe(port);
  root.dispose=()=>{observer.disconnect();root.classList.remove('olive-full');root.replaceChildren();root.snapshot=root.dispose=root.onkeydown=null};
  select(state.id,false);
}
