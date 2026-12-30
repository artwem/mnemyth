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
  const side=(dir,title)=>`<div class="lineage lineage-${dir}"><h3>${title}</h3>
    ${o[dir].length?lineageContent(o.id,dir,[o.id]):'<p class="muted">Нет записей в справочнике.</p>'}</div>`;
  return `<div class="familydiagram pedigree">
    ${mode!=='kids'?side('parents','Предки'):''}
    ${node(o.id,true)}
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
    const roots=$('branchRoots');
    roots.hidden=directory.restricted();
    roots.innerHTML=roots.hidden?'':groups.map(([id,title])=>{
      const first=bygroup[id].find(o=>!o.parents.some(p=>D[p].group===id))||bygroup[id][0];
      return `<button data-group="${id}" aria-pressed="${branch===id}">${portrait(first)}${esc(title)}</button>`;
    }).join('');
    roots.onclick=e=>{
      const b=e.target.closest('button');
      if(b){menu.value=b.dataset.group;menu.onchange()}
    };
    const current=roots.querySelector('[aria-pressed=true]');
    if(current)roots.scrollLeft=current.offsetLeft-roots.offsetLeft;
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
  const nameOrder=new Intl.Collator('ru',{numeric:true});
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

  function attachZoom(content){
    const frame=el('div',null,'zoom-window'),controls=el('div',null,'zoom-controls');
    content.before(controls,frame);
    frame.append(content);
    frame.tabIndex=0;
    frame.setAttribute('role','region');
    frame.setAttribute('aria-label','Схема родства');
    const nav=el('div',null,'tree-nav'),jump=el('select',null,'control');
    jump.setAttribute('aria-label','Перейти к имени на схеме');
    function pageButton(symbol,label,direction){
      const step=button(symbol,()=>window.scrollBy(0,direction*pageHeight()*.85));
      step.setAttribute('aria-label',label);
      step.title=label;
      return step;
    }
    const up=pageButton('↑','На экран вверх',-1),down=pageButton('↓','На экран вниз',1);
    nav.hidden=true;
    nav.append(jump,up,down);
    const viewport=el('div',null,'tree-viewport');
    frame.before(viewport);
    viewport.append(nav,frame);
    let scale=1,gesture,drag,scheduled=false,targets=[];
    function pageHeight(){
      return Math.max(100,innerHeight-document.querySelector('.primary-nav').offsetHeight-52);
    }
    jump.onchange=()=>{
      const item=targets[jump.value];
      jump.selectedIndex=0;
      if(!item)return;
      item.focus({preventScroll:true});
      item.scrollIntoView({block:'center',inline:'center'});
    };
    function refreshNavigation(){
      scheduled=false;
      if(!frame.clientWidth)return;
      const vertical=frame.clientHeight>pageHeight();
      targets=[...content.querySelectorAll('.personnode')].filter(item=>!item.closest('details:not([open])')&&item.getClientRects().length);
      nav.hidden=!targets.length||(!vertical&&frame.scrollWidth<=frame.clientWidth+1);
      if(nav.hidden){jump.replaceChildren();return}
      up.hidden=down.hidden=!vertical;
      const names=targets.map(item=>item.querySelector('b').textContent);
      const counts=new Map();
      for(const name of names)counts.set(name,(counts.get(name)||0)+1);
      const seen=new Map();
      const options=names.map((name,i)=>{
        const n=(seen.get(name)||0)+1;
        seen.set(name,n);
        return new Option(counts.get(name)>1?name+' · '+n:name,String(i));
      });
      options.sort((a,b)=>nameOrder.compare(a.text,b.text));
      jump.replaceChildren(new Option('Перейти к имени…',''),...options);
    }
    function invalidate(){
      if(!scheduled){scheduled=true;requestAnimationFrame(refreshNavigation)}
    }
    frame.onkeydown=e=>{
      if(e.target!==frame)return;
      if(e.key==='+'||e.key==='=')zoom(scale+.15);
      else if(e.key==='-')zoom(scale-.15);
      else if(e.key==='0')zoom(1);
      else return;
      e.preventDefault();
    };
    function anchor(x,y){
      return {x:(frame.scrollLeft+x)/scale,y:(y-frame.getBoundingClientRect().top)/scale};
    }
    function zoom(value,x=frame.clientWidth/2,y=Math.max(frame.getBoundingClientRect().top,innerHeight/2),point=anchor(x,y)){
      scale=Math.max(.55,Math.min(2.5,value));
      content.style.width=frame.clientWidth+'px';
      content.style.zoom=scale;
      reset.textContent=Math.round(100*scale)+'%';
      frame.scrollLeft=point.x*scale-x;
      if(point.y>0)window.scrollBy(0,frame.getBoundingClientRect().top+point.y*scale-y);
      invalidate();
    }
    const reset=button('100%',()=>zoom(1));
    controls.append(button('−',()=>zoom(scale-.15)),reset,button('+',()=>zoom(scale+.15)));
    ['Уменьшить древо','Исходный масштаб','Увеличить древо'].forEach((name,i)=>controls.children[i].setAttribute('aria-label',name));
    addTreeLegend(controls,viewport);
    frame.restoreZoom=value=>{
      zoom(value,0,frame.getBoundingClientRect().top);
      refreshNavigation();
    };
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
      zoom(scale*Math.exp(-e.deltaY*.003),e.clientX-r.left,e.clientY);
    };
    function pinch([a,b]){
      const r=frame.getBoundingClientRect();
      return {x:(a.clientX+b.clientX)/2-r.left,y:(a.clientY+b.clientY)/2,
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
      if(e.pointerType==='mouse'&&e.button===0)drag={x:e.clientX,y:e.clientY,left:frame.scrollLeft,top:window.scrollY};
    };
    frame.onpointermove=e=>{
      if(!drag||!(e.buttons&1))return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.active&&Math.hypot(dx,dy)<6)return;
      drag.active=true;
      frame.setPointerCapture(e.pointerId);
      frame.scrollLeft=drag.left-dx;
      window.scrollTo(0,drag.top-dy);
    };
    frame.onpointercancel=frame.onpointerup=()=>{drag=null};
    if(frame.clientWidth)zoom(1);
  }
  window.attachZoom=attachZoom;
  window.restoreDiagram=(root,state)=>{
    const frame=root.querySelector('.zoom-window');
    if(!frame)return;
    frame.restoreZoom(Number(state.scale)||1);
    frame.scrollLeft=state.left||0;
  };
  attachZoom($('branchcontent'));
  attachZoom($('overviewcontent'));
}
