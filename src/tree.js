'use strict';

function lineageNode(id,dir,path){
  const next=D[id][dir];
  let branch='';
  if(path.includes(id))branch='<span class="muted"> Повтор в этой ветви</span>';
  else if(next.length){
    branch=`<button class="expand" data-expand="${id}" data-dir="${dir}"
      data-path="${[...path,id].join(',')}" aria-expanded="false">+ ${dir==='parents'?'Родители':'Дети'} (${next.length})</button>
      <div class="nested" hidden></div>`;
  }
  return `<li>${node(id)}${branch}</li>`;
}
function lineageContent(id,dir,path){
  const list=ids=>`<ul>${ids.map(i=>lineageNode(i,dir,path)).join('')}</ul>`;
  if(dir==='parents')return list(D[id].parents);
  return kidGroups(D[id]).map(g=>`<div class="branchlabel">${partnerLabel(g)}</div>${list(g.ids)}`).join('');
}
function toggleBranch(button){
  const nested=button.nextElementSibling;
  const {expand,dir,path}=button.dataset;
  if(!nested.childElementCount)nested.innerHTML=lineageContent(expand,dir,path.split(','));
  nested.hidden=!nested.hidden;
  button.setAttribute('aria-expanded',String(!nested.hidden));
  button.textContent=(nested.hidden?'+':'−')+button.textContent.slice(1);
}
for(const root of [$('personaltree'),$('overviewcontent')]){
  root.addEventListener('click',e=>{
    const toggle=e.target.closest('[data-expand]');
    if(toggle)toggleBranch(toggle);
    const choice=e.target.closest('[data-mode]');
    if(!choice||mode===choice.dataset.mode)return;
    mode=choice.dataset.mode;
    renderDiagram();
    root.querySelector('[data-mode][aria-pressed=true]').focus({preventScroll:true});
    saveScreen();
  });
}
function closeFamily(o){
  const siblings=unique(o.parents.flatMap(id=>D[id].kids)).filter(id=>id!==o.id&&D[id].k!=='g');
  function group(title,ids){
    if(!ids.length)return '';
    return `<details class="near-kin" ${ids.length<=4?'open':''}>
      <summary>${title} · ${ids.length}</summary><div class="nodes">${roleNames(ids)}</div></details>`;
  }
  const parents=o.parents.length?`<div class="parentsjoin">${joinNodes(o.parents)}</div><div class="vertical"></div>`:
    `<div class="centerinfo">${blank}</div>`;
  const children=kidGroups(o).map(g=>`<div class="treebranch"><div class="branchlabel">${partnerLabel(g)}</div>
    <div class="nodes">${roleNames(g.ids)}</div></div>`).join('');
  return `<div class="familydiagram">
    <div class="generation"><div class="generationlabel">Родители</div>${parents}${node(o.id,true)}</div>
    ${group('Супруги и возлюбленные',o.partners)}
    ${group('Братья и сёстры, включая неполнородных',siblings)}
    ${children?`<div class="vertical"></div><div class="generationlabel">Дети · ${o.kids.length}</div>
      <div class="treebranches">${children}</div>`:''}</div>`;
}
function pedigree(o){
  const side=(dir,title)=>`<div class="lineage"><h3>${title}</h3>
    ${o[dir].length?lineageContent(o.id,dir,[o.id]):'<p class="muted">Нет записей в справочнике.</p>'}</div>`;
  return `<div class="familydiagram pedigree">${node(o.id,true)}
    ${mode!=='kids'?side('parents','Предки'):''}
    ${mode!=='parents'?side('kids','Потомки'):''}</div>`;
}
function renderDiagram(){
  const o=D[selected],close=profileTab==='close';
  const more=[
    !close&&o.partners.length?box('Супруги и возлюбленные',chips(o.partners,'tree')):'',
    ...o.alt.map(a=>box('Альтернативные родители',chips(a.parents,'tree')+' <span class="muted">'+esc(a.note)+'</span>')),
    o.altKids.length?box('Дети в альтернативных версиях',alternateChildren(o,'tree')):'',
    o.related.length?box('Другие связи',o.related.map(([id,label])=>
      `<div>${chip(id,'tree')} <span class="muted">${esc(label)}</span></div>`).join('')):''
  ].join('');
  const choices=[['family','Обе ветви'],['parents','Предки'],['kids','Потомки']];
  const toolbar=`<div class="toolbar" aria-label="Тип древа">${choices.map(([key,title])=>
    `<button class="control${mode===key?' primary':''}" data-mode="${key}" aria-pressed="${mode===key}">${title}</button>`).join('')}</div>`;
  const root=$('personaltree');
  root.innerHTML=`${close?closeFamily(o):toolbar+pedigree(o)}
    ${more?`<details class="fold"><summary>Дополнительные связи и альтернативы</summary><div class="foldbody">${more}</div></details>`:''}
    <div class="directory"><button data-tab="parts">Род · ${esc(G[o.group])}</button><button data-tab="overview">Все роды</button></div>`;
  window.attachZoom(root.querySelector('.familydiagram'));
}
function families(g){let m=new Map(),none=[];for(let o of bygroup[g]){if(!o.parents.length){none.push(o.id);continue}let key=[...o.parents].sort().join(',');if(!m.has(key))m.set(key,{parents:o.parents,ids:[]});m.get(key).ids.push(o.id)}return {list:[...m.values()],none}}
const unit=f=>`<article class="familyunit"><h3 class="unitheading">${esc(names(f.parents))}</h3><div class="generationlabel">${f.parents.length===1?'Известный родитель / источник происхождения':'Родители'}</div><div class="parentsjoin">${joinNodes(f.parents)}</div><div class="vertical"></div><div class="generationlabel">Дети в этой ветви · ${f.ids.length}</div><div class="childrenline">${roleNames(f.ids)}</div></article>`;
function branchBody(g){const f=families(g);return f.list.map(unit).join('')+(f.none.length?`<article class="familyunit"><h3 class="unitheading">Персонажи без указанных родителей</h3><div class="nodes">${roleNames(f.none)}</div></article>`:'')}
function renderParts(){
  directory.treeTools();
  const menu=$('branchmenu');
  menu.replaceChildren(...groups.map(([id,title])=>new Option(title,id)));
  menu.value=branch;
  function draw(){
    directory.historyOfGroup();
    $('branchcontent').innerHTML=directory.restricted()?'':branchBody(branch);
  }
  menu.onchange=()=>{
    branch=menu.value;
    draw();
    $('branchArea').querySelector('.zoom-window').scrollTo(0,0);
  };
  draw();
}
// Each person belongs to one group. Follow children even when they belong to another.
function loadGroup(panel){
  if(panel.dataset.loaded)return;
  const group=panel.dataset.overview;
  const roots=[],others=[];
  for(const person of bygroup[group]){
    const level=person.parents.some(id=>D[id].group===group)?others:roots;
    level.push(person);
  }
  const rows=(label,list)=>list.length?`<h4>${label}</h4>
    <ul>${list.map(o=>lineageNode(o.id,'kids',[])).join('')}</ul>`:'';
  panel.querySelector('.foldbody').innerHTML=`<div class="lineage">${rows('Начало ветвей',roots)}${rows('Другие персонажи рода',others)}</div>`;
  panel.dataset.loaded='1';
}
function renderOverview(){
  const content=$('overviewcontent');
  content.innerHTML=groups.map(([g,t])=>`<details class="fold" id="ov-${g}" data-overview="${g}">
    <summary>${esc(t)} <small>${bygroup[g].length} записей · ${families(g).list.length} семей</small></summary>
    <div class="foldbody"></div></details>`).join('');
  for(const panel of content.children)panel.ontoggle=()=>{if(panel.open)loadGroup(panel)};
}
$('overviewBack').onclick=()=>previousScreen();
$('collapseAll').onclick=()=>{
  for(const panel of $('overviewcontent').children){
    panel.open=false;
    for(const toggle of panel.querySelectorAll('[data-expand][aria-expanded=true]'))toggleBranch(toggle);
  }
  $('jump').value='';
  $('overviewcontent').parentElement.scrollTo(0,0);
};
$('jump').onchange=()=>{
  const panel=$('ov-'+$('jump').value);
  if(!panel)return;
  loadGroup(panel);
  panel.open=true;
  panel.scrollIntoView({block:'start'});
};

function installTreeControls(el,button){
  let legendOpen=false;
  function addTreeLegend(controls,frame){
    const panel=el('div',null,'tree-legend');
    panel.id='legend-'+frame.closest('[id]').id;
    for(const [key,label] of Object.entries(K)){
      panel.append(el('span',label,'k-'+key));
    }
    if(frame.closest('#personaltree'))panel.append(el('span','Выбранный персонаж','legend-focus'));
    const toggle=button('Легенда',()=>{
      legendOpen=!legendOpen;
      for(const panel of document.querySelectorAll('.tree-legend')){
        panel.hidden=!legendOpen;
        panel.previousElementSibling.querySelector('.legend-toggle').setAttribute('aria-expanded',String(legendOpen));
      }
    },'legend-toggle');
    toggle.setAttribute('aria-expanded',String(legendOpen));
    toggle.setAttribute('aria-controls',panel.id);
    panel.hidden=!legendOpen;
    controls.prepend(toggle);
    frame.before(panel);
  }

  // Keep the map in diagram coordinates. Scrolling moves only the viewport outline.
  function attachZoom(content){
    const frame=el('div',null,'zoom-window'),controls=el('div',null,'zoom-controls');
    content.before(controls,frame);
    frame.append(content);
    frame.tabIndex=0;
    frame.setAttribute('role','region');
    frame.setAttribute('aria-label','Схема родства');
    const map=el('div',null,'tree-map'),canvas=el('canvas'),lens=el('span');
    const marker=el('small');
    marker.setAttribute('aria-hidden','true');
    map.append(canvas,lens,marker);
    map.setAttribute('aria-label','Мини-карта древа. Нажми для перехода или прокрути схему стрелками.');
    map.setAttribute('role','group');
    map.title='Мини-карта · нажми для перехода';
    frame.before(map);
    let scale=1,gesture,drag,scheduled=false,labels=[];
    function track(){
      const w=frame.scrollWidth,h=frame.scrollHeight;
      if(!w||!h)return;
      lens.style.width=100*frame.clientWidth/w+'%';
      const height=Math.max(12,100*frame.clientHeight/h);
      lens.style.height=height+'%';
      lens.style.left=100*frame.scrollLeft/w+'%';
      const first=labels.find(item=>item.bottom>frame.scrollTop);
      const text=first?'Мини-карта · '+first.label:'Мини-карта';
      if(marker.textContent!==text)marker.textContent=text;
      marker.classList.toggle('below',frame.scrollTop<(h-frame.clientHeight)/2);
      lens.style.top=(100-height)*frame.scrollTop/Math.max(1,h-frame.clientHeight)+'%';
    }
    function paint(){
      scheduled=false;
      if(!frame.clientWidth)return;
      const w=canvas.width=map.clientWidth*2,h=canvas.height=map.clientHeight*2;
      const sx=w/frame.scrollWidth,sy=h/frame.scrollHeight;
      const ctx=canvas.getContext('2d'),rect=frame.getBoundingClientRect();
      labels=[];
      for(const item of content.querySelectorAll('.personnode,summary')){
        const r=item.getBoundingClientRect();
        if(!r.width)continue;
        const label=item.querySelector('b')?.textContent||item.firstChild?.textContent;
        labels.push({bottom:r.bottom-rect.top+frame.scrollTop,label});
        const style=getComputedStyle(item);
        ctx.fillStyle=style.getPropertyValue('--c').trim()||style.color;
        ctx.fillRect((r.left-rect.left+frame.scrollLeft)*sx,(r.top-rect.top+frame.scrollTop)*sy,
          r.width*sx,Math.max(1,r.height*sy-1));
      }
      track();
    }
    function invalidate(){
      if(!scheduled){scheduled=true;requestAnimationFrame(paint)}
    }
    frame.onscroll=track;
    frame.onkeydown=e=>{
      if(e.target!==frame)return;
      if(e.key==='+'||e.key==='=')zoom(scale+.15);
      else if(e.key==='-')zoom(scale-.15);
      else if(e.key==='0')zoom(1);
      else return;
      e.preventDefault();
    };
    function locate(e){
      const r=map.getBoundingClientRect();
      frame.scrollTo((e.clientX-r.left)/r.width*frame.scrollWidth-frame.clientWidth/2,
        (e.clientY-r.top)/r.height*frame.scrollHeight-frame.clientHeight/2);
    }
    map.onpointerdown=e=>{
      if(e.button!==0)return;
      map.setPointerCapture(e.pointerId);
      locate(e);
    };
    map.onpointermove=e=>{if(map.hasPointerCapture(e.pointerId))locate(e)};
    function anchor(x,y){
      return {x:(frame.scrollLeft+x)/scale,y:(frame.scrollTop+y)/scale};
    }
    function zoom(value,x=frame.clientWidth/2,y=frame.clientHeight/2,point=anchor(x,y)){
      scale=Math.max(.55,Math.min(2.5,value));
      content.style.width=frame.clientWidth+'px';
      content.style.zoom=scale;
      reset.textContent=Math.round(100*scale)+'%';
      frame.scrollTo(point.x*scale-x,point.y*scale-y);
      invalidate();
    }
    const reset=button('100%',()=>zoom(1));
    controls.append(button('−',()=>zoom(scale-.15)),reset,button('+',()=>zoom(scale+.15)));
    ['Уменьшить древо','Исходный масштаб','Увеличить древо'].forEach((name,i)=>controls.children[i].setAttribute('aria-label',name));
    addTreeLegend(controls,frame);
    frame.restoreZoom=zoom;
    const observer=new ResizeObserver(()=>{
      if(!frame.isConnected){observer.disconnect();return}
      if(frame.clientWidth&&content.style.width!==frame.clientWidth+'px')zoom(scale);
      invalidate();
    });
    observer.observe(frame);
    observer.observe(content);
    new MutationObserver(invalidate).observe(content,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open']});
    frame.onwheel=e=>{
      if(!e.ctrlKey)return;
      e.preventDefault();
      const r=frame.getBoundingClientRect();
      zoom(scale*Math.exp(-e.deltaY*.003),e.clientX-r.left,e.clientY-r.top);
    };
    function pinch([a,b]){
      const r=frame.getBoundingClientRect();
      return {x:(a.clientX+b.clientX)/2-r.left,y:(a.clientY+b.clientY)/2-r.top,
        distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
    }
    frame.addEventListener('touchstart',e=>{
      if(e.touches.length!==2)return;
      const {x,y,distance}=pinch(e.touches);
      gesture={distance,scale,point:anchor(x,y)};
    },{passive:true});
    frame.addEventListener('touchmove',e=>{
      if(e.touches.length!==2||!gesture?.distance)return;
      if(e.cancelable)e.preventDefault();
      const {x,y,distance}=pinch(e.touches);
      zoom(gesture.scale*distance/gesture.distance,x,y,gesture.point);
    },{passive:false});
    for(const type of ['touchend','touchcancel'])frame.addEventListener(type,()=>{gesture=null});
    frame.onpointerdown=e=>{
      if(e.pointerType==='mouse'&&e.button===0)drag={x:e.clientX,y:e.clientY,left:frame.scrollLeft,top:frame.scrollTop};
    };
    frame.onpointermove=e=>{
      if(!drag||!(e.buttons&1))return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.active&&Math.hypot(dx,dy)<6)return;
      drag.active=true;
      frame.setPointerCapture(e.pointerId);
      frame.scrollTo(drag.left-dx,drag.top-dy);
    };
    frame.onpointercancel=frame.onpointerup=()=>{drag=null};
    if(frame.clientWidth)zoom(1);
  }
  window.attachZoom=attachZoom;
  window.restoreDiagram=(root,state)=>{
    const frame=root.querySelector('.zoom-window');
    if(!frame)return;
    frame.restoreZoom(Number(state.scale)||1);
    frame.scrollTo(state.left||0,state.top||0);
  };
  attachZoom($('branchcontent'));
  attachZoom($('overviewcontent'));
}
