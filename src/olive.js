'use strict';

// The olive is ornament. Only the coloured lines encode relationships.
function paintOlive(canvas){
  const c=canvas.getContext('2d');
  canvas.width=canvas.height=3000;
  c.scale(3,3);
  let seed=147;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const bg=c.createRadialGradient(490,400,20,500,450,535);
  bg.addColorStop(0,'#2c5346');bg.addColorStop(.7,'#0d3431');bg.addColorStop(1,'#041e1e');
  c.fillStyle=bg;c.fillRect(0,0,1000,1000);
  const tau=Math.PI*2;
  function circle(x,y,r){
    c.beginPath();c.arc(x,y,r,0,tau);
  }
  for(let i=0;i<920;i++){
    c.fillStyle='rgba(255,221,152,'+rand()*.53+')';
    circle(rand()*1000,rand()*1000,rand()**5*1.6+.35);c.fill();
  }
  c.save();
  c.translate(500,475);
  for(const r of [425,433,467]){
    c.strokeStyle='#e7c38450';c.lineWidth=1;
    circle(0,0,r);c.stroke();
  }
  for(let i=0;i<120;i++){
    c.rotate(tau/120);c.fillStyle='#ffe2a872';
    if(i%10)c.fillRect(0,434,1,i%5?5:13);
    else c.fill(new Path2D('M0 435 L5 450 L0 465 L-5 450Z'));
  }
  c.restore();

  // An olive sprig has paired, lance-shaped leaves with a lighter folded edge.
  const leaf=new Path2D('M0 0 Q12 -10 32 0 Q11 9 0 0');
  const fold=new Path2D('M0 0 Q12 -10 32 0 Q17 -2 0 0');
  const greens=['#315b46','#4f704c','#688052','#859056','#a59b5e'];
  function sprig(x,y,angle,scale){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
    c.strokeStyle='#bba566';c.lineWidth=1.3;
    c.stroke(new Path2D('M0 0 Q33 10 69 -8'));
    for(let i=0;i<9;i++){
      const t=i/9;
      c.save();c.translate(66*t+3*t*t,20*t-28*t*t);
      c.rotate(.28-.77*t+(i%2?1:-1)*(.5+rand()*.68));
      const s=.68+rand()*.6;c.scale(s,s);
      c.fillStyle=greens[Math.floor(rand()*greens.length)];c.fill(leaf);
      c.fillStyle='#eee2a338';c.fill(fold);
      c.restore();
    }
    if(rand()<.38){
      c.fillStyle='#292e29';c.strokeStyle='#a79657';
      c.beginPath();c.ellipse(20,9,6,4,.65,0,tau);c.fill();c.stroke();
      c.fillStyle='#e3c781';circle(18,7,1.3);c.fill();
    }
    c.restore();
  }

  // The width at each end follows the tangent of the cubic. Grain and rim
  // follow the same curve as the wood, including on the long twisting roots.
  function wood(x,y,a,b,d,e,u,v,w,end=0){
    const l=Math.hypot(b-y,a-x),r=Math.hypot(v-e,u-d);
    const nx=(y-b)/l,ny=(a-x)/l,mx=(e-v)/r,my=(u-d)/r;
    function edge(t,reverse=false){
      const p=[x+nx*w*t,y+ny*w*t],q=[u+mx*end*t,v+my*end*t];
      const A=[a+nx*w*t*.85,b+ny*w*t*.85],B=[d+mx*(w*.22+end*.78)*t,e+my*(w*.22+end*.78)*t];
      if(reverse){c.lineTo(...q);c.bezierCurveTo(...B,...A,...p)}
      else{c.moveTo(...p);c.bezierCurveTo(...A,...B,...q)}
    }
    c.beginPath();edge(-.5);edge(.5,true);c.fillStyle='#55442d';c.fill();
    for(const [t,f,color] of [[-.35,.25,'#916438'],[.32,.26,'#342f24'],[-.44,.065,'#d7ad64'],[.07,.08,'#b48447']]){
      c.beginPath();edge(t-f/2);edge(t+f/2,true);c.fillStyle=color;c.fill();
    }
  }
  function twig(x,y,angle,len,w,depth){
    const u=x+len*Math.cos(angle),v=y+len*Math.sin(angle);
    const bow=(rand()-.5)*len*.6;
    wood(x,y,x+(u-x)*.34-bow*Math.sin(angle),y+(v-y)*.34+bow*Math.cos(angle),
      x+(u-x)*.68,y+(v-y)*.68,u,v,w,w*.45);
    if(depth){
      for(const side of [-1,1])twig(u,v,angle+side*(.35+rand()*.72),len*(.56+.22*rand()),w*.56,depth-1);
    }else{
      for(const side of [-1,1])sprig(u,v,angle+side*rand(),.58+rand()*.36);
    }
  }
  // Place the main boughs by hand so the crown stays inside the medallion.
  const crown=[
    [467,570,403,456,222,606,155,466,54],
    [408,530,334,485,292,485,273,392,28],
    [490,484,390,362,269,478,184,337,58],
    [340,410,258,379,350,330,268,266,25],
    [505,457,439,384,445,267,361,204,53],
    [447,344,421,309,372,337,348,282,22],
    [521,364,566,298,431,243,477,147,31],
    [498,428,561,337,546,247,625,183,46],
    [570,280,564,234,532,220,555,166,19],
    [521,517,586,373,757,490,819,337,59],
    [657,421,685,380,652,318,731,258,31],
    [756,400,769,361,735,358,770,317,15],
    [540,585,648,506,739,631,849,473,53],
    [664,550,735,535,710,458,778,453,25]
  ];
  c.save();
  c.translate(500,460);c.scale(.87,.86);c.translate(-500,-460);
  for(const [x,y,a,b,d,e,u,v,w] of crown){
    wood(x,y,a,b,d,e,u,v,w,9);
    const direction=Math.atan2(v-e,u-d);
    for(const k of [-1,0,1])twig(u,v,direction+k*1.07,43+rand()*18,9,2);
  }

  c.restore();

  wood(483,531,480,451,398,417,282,387,38);
  wood(521,517,505,398,709,497,770,343,37);
  wood(523,537,470,434,599,401,619,217,27);
  wood(468,469,462,407,409,293,376,239,21);
  // Broad roots, with a second tier of fine, sweeping tips.
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const x=500+side*(85+i*50),y=911-i*32-rand()*12;
      const base=505+side*(20+i*3);
      wood(base,707,base+side*(45+i*9),828-i*10,x-side*67,y-36,x,y,72-i*5);
    }
  }
  // Continuous ridges sweep across the trunk from the crown into the roots.
  function ridge(path,fill){
    c.fillStyle=fill;c.fill(new Path2D(path));
  }
  ridge('M228 830 C532 771 387 721 418 597 C432 542 494 486 397 425 Q460 441 492 473 Q507 411 566 352 Q516 431 536 489 Q572 426 672 423 C559 455 567 531 538 581 Q565 546 645 542 C457 635 579 778 775 817 Q603 766 541 802 Q501 835 507 931 Q442 809 416 808 Q342 793 228 830','#483b29');
  ridge('M125 773 C330 741 406 806 476 724 C511 682 502 629 436 585 C502 613 550 671 487 750 C396 833 291 751 125 773','#966838');
  ridge('M186 789 C349 734 422 807 492 715 Q457 820 314 782 Q276 774 186 789','#bf9553');
  ridge('M360 888 C581 753 291 632 542 425 C377 635 600 709 360 888','#a6743e');
  ridge('M330 894 C524 746 337 679 478 497 C371 689 560 747 330 894','#d1aa60');
  ridge('M690 852 C608 812 489 775 475 704 C455 601 585 502 496 373 C617 492 493 623 517 713 Q547 785 690 852','#76502f');
  ridge('M740 850 C531 787 427 710 594 555 C486 679 541 782 740 850','#ba8849');
  ridge('M623 846 Q509 792 518 700 Q527 788 623 846','#d4ac66');
  ridge('M532 870 C521 789 445 805 440 666 C425 779 502 814 532 870','#886739');
  ridge('M500 929 C488 822 409 790 445 740 Q439 786 490 816 Q517 846 500 929','#a37740');
  ridge('M500 899 Q494 828 463 804 Q508 822 500 899','#d1a353');
  ridge('M354 856 Q455 774 457 717 Q484 804 354 856','#62492e');
  ridge('M518 541 Q535 445 668 423 Q561 451 518 541','#c19353');
  ridge('M437 668 C474 526 690 527 800 503 C694 563 498 510 437 668','#946b3e');
  ridge('M434 694 Q455 555 662 543 Q465 566 434 694','#cda059');
  ridge('M463 635 C484 494 337 586 202 475 C343 558 488 484 463 635','#986639');
  ridge('M456 599 C422 502 336 588 221 490 C347 564 422 493 456 599','#d5a25c');
  ridge('M464 557 Q483 448 339 372 Q515 427 464 557','#ae8147');
  ridge('M493 576 C454 477 558 424 570 278 C597 426 481 490 493 576','#835932');
  ridge('M493 533 Q500 477 562 378 Q536 452 493 533','#d5b16b');
  ridge('M424 781 C431 690 394 656 431 584 Q409 643 428 680 Q448 731 424 781','#c69953');
  ridge('M455 736 C478 633 377 620 486 484 Q424 580 451 642 Q469 710 455 736','#382e21');
  ridge('M537 751 Q477 653 561 589 Q495 653 537 751','#3b3124');
  ridge('M420 815 Q493 753 460 692 Q504 758 420 815','#2b3021');
  ridge('M549 704 C589 811 707 742 854 780 Q658 769 614 800 Q556 786 549 704','#886239');
  ridge('M547 727 C611 815 765 724 863 793 C749 741 614 841 547 727','#ce9f57');
  ridge('M496 906 C522 796 427 776 496 693 Q458 752 497 793 Q529 831 496 906','#432f20');
  ridge('M519 511 Q535 443 656 429 Q550 453 519 511','#cfab6e');
  ridge('M487 513 Q428 404 290 400 Q433 397 487 513','#d9af62');
  ridge('M459 619 C444 521 301 590 212 492 Q270 546 373 543 Q465 545 459 619','#5b4127');
  ridge('M558 465 C685 399 617 372 726 267 C640 364 716 403 558 465','#6e4d2e');
  ridge('M570 451 Q664 411 668 351 Q668 420 570 451','#cba467');
  ridge('M524 488 Q587 407 616 245 Q576 395 524 488','#775133');
  ridge('M459 588 Q435 552 257 523 Q430 534 459 588','#9d713b');
  for(const side of [-1,1]){
    twig(500+side*221,533,side===1 ? .36 : 2.86,60,8,1);
    sprig(500+side*241,536,side===1 ? .98 : 2.2,.83);
  }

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

// Build once per tree, using only the cards available in this book.
function oliveNameSearch(people){
  const key=value=>norm(value).replace(/([а-я])э/g,'$1е');
  const rows=people.map(person=>{
    const name=key(person.name);
    const variants=key([person.roman,person.alias,...person.nameForms.map(f=>f.name)].join(' '));
    return {person,name,variants,words:new Set(variants.split(/[\s,()]+/))};
  });
  const forms=new Map();
  for(const [form,ids] of Object.entries(DATA.readerForms)){
    const text=key(form);
    if(!forms.has(text))forms.set(text,new Set());
    for(const id of ids)forms.get(text).add(id);
  }
  return query=>{
    const text=key(query);
    if(!text)return [];
    const exact=forms.get(text);
    const hits=[];
    for(const {person,name,variants,words} of rows){
      // An inflection of the person's own name beats a mention in another title.
      const rank=name===text?0:name.startsWith(text)?1:
        words.has(text)||exact?.has(person.id)?2:name.includes(text)?3:variants.includes(text)?4:5;
      if(rank<5)hits.push({person,rank});
    }
    return hits.sort((a,b)=>a.rank-b.rank||sort(a.person,b.person)).map(hit=>hit.person);
  };
}

let oliveHintShown=false;
function renderOlive(saved,el,button){
  const root=$('v-great');
  root.innerHTML=`<div class="olive-search"><input type="search" placeholder="Найти имя" aria-label="Найти на Великом Древе">
    <button class="control" aria-label="На весь экран">${glyph(21)}</button>
    <button class="control olive-layers" aria-haspopup="dialog">Слои</button><div class="olive-hits" hidden></div></div>
    <dialog class="olive-options" aria-label="Слои">
      <div class="olive-key" role="group" aria-label="Легенда связей"><label><input type="checkbox">Все связи</label></div>
      <p>Пара может означать брак или любовную связь. Роль уточняется по источникам выбранной книги.</p>
      <button class="control">Готово</button>
    </dialog>
    <div class="olive-map"><div class="olive-port" tabindex="0" aria-label="Великое Древо. Стрелки перемещают карту, плюс и минус меняют масштаб">
      <div class="olive-title" hidden>Великое древо</div><canvas aria-hidden="true"></canvas><svg class="olive-lines" aria-hidden="true"></svg><div class="olive-nodes"></div>
      <div class="olive-mini" hidden><i></i></div>
      <div class="olive-actions"><button aria-label="Отдалить">−</button><button>Целиком</button><button aria-label="Приблизить">+</button></div>
    </div>
    <aside class="olive-detail" hidden></aside></div>`;
  const q=s=>root.querySelector(s),port=q('.olive-port'),canvas=q('canvas'),lines=q('.olive-lines'),
    layer=q('.olive-nodes'),mini=q('.olive-mini'),detail=q('.olive-detail'),key=q('.olive-key');
  const nodes=olivePositions(L),state={x:.5,y:.5,z:1,id:null,...saved};
  const defaults=[true,true,true,true,false];
  state.layers=saved?.layers?.slice()||defaults.slice();
  const options=q('.olive-options'),layers=q('.olive-layers');
  layers.onclick=()=>{hits.hidden=true;options.showModal()};
  options.querySelector('button').onclick=()=>options.close();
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
    for(const id of o.partners)add(id,1,partnerRole(o.id,id,bookScope));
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
  root.snapshot=()=>({...state,query:input.value,hitsHidden:hits.hidden,layers:[...state.layers],scroll:detail.scrollTop});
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
    const scale=size/canvas.width;
    canvas.style.transform='translate('+left+'px,'+top+'px) scale('+scale+')';
    // The SVG uses screen coordinates, so scale overview strokes with the canvas.
    const clarity=Math.max(0,Math.min(1,(scale-.145)/(.32-.145)));
    lines.style.strokeWidth=current?'':String(4*scale);
    lines.style.opacity=current?'1':String(.22+.63*clarity);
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
      // Fitted branches also expose every relative in the full-size family list.
      const d=current?Math.min(n.o.id===state.id?55:46,Math.max(12,current.step*size/current.side-(n.o.id===state.id?5:10))):Math.min(54,Math.max(44,Math.min(w,h)*.11+state.z*1.6));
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
    // Keep landmarks in their original places behind the highlighted group.
    for(const n of landmarks){
      const x=left+n.x*size,y=top+n.y*size;
      if(!current||current.points.has(n)||x<0||x>w||y<0||y>h){
        n.ghost?.remove();
        continue;
      }
      if(!n.ghost){
        n.ghost=el('div',null,'olive-ghost');
        n.ghost.setAttribute('aria-hidden','true');
        n.ghost.innerHTML=portrait(n.o);
      }
      n.ghost.style.cssText='left:'+x+'px;top:'+y+'px';
      if(!n.ghost.isConnected)port.insertBefore(n.ghost,lines);
    }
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
      for(const [n,k] of links){
        connect(nodes.get(state.id),n,k);
        if(state.via?.id===n.o.id&&state.via.kind===k)lines.lastChild.classList.add('olive-route');
      }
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
  function select(id,move=true,via=null){
    const n=nodes.get(id);
    if(move)state.via=via;
    layout=null;
    if(move||!n){
      state.compact=false;
      state.fitting=!!n&&move==='fit';
    }
    if(!n&&state.id){state.x=state.y=.5;state.z=1}
    state.id=n?id:null;
    links=[];linked.clear();roles.clear();detail.replaceChildren();detail.hidden=!n;
    if(n){
      q('.olive-hint')?.remove();
      const o=n.o;
      if(move&&!state.fitting){state.center=true;state.z=Math.max(2.4,state.z)}
      const head=el('div',null,'olive-head');
      head.innerHTML=portrait(o)+'<div><b>'+esc(o.name)+'</b><small>'+esc(o.role)+'</small></div>';
      head.append(button('×',()=>select(null)));
      head.lastChild.setAttribute('aria-label','Снять выделение');
      const compact=button(o.name,showBrief,'olive-reopen');
      head.insertBefore(compact,head.lastChild);
      detail.append(head);
      const body=el('div',null,'olive-body');
      detail.append(body);
      const list=el('div',null,'olive-family');
      const choices=[],multiple=new Set();
      for(const [target,k,label] of relations(o)){
        const other=nodes.get(target);
        if(!state.layers[k]||!other)continue;
        links.push([other,k]);linked.add(other);
        choices.push([target,k,label]);
        if(roles.has(other))multiple.add(target);
        roles.set(other,roles.has(other)?roles.get(other)+', '+label:label);
      }
      choices.sort(([a],[b])=>Number(multiple.has(b))-Number(multiple.has(a)));
      for(const [target,k,label] of choices){
        const other=nodes.get(target);
        const row=button(other.o.name,()=>{
          select(target,true,{id,kind:k});
          port.focus({preventScroll:true});
        });
        row.style.setProperty('--tone',kinds[k][1]);
        if(state.via?.id===target&&state.via.kind===k)row.setAttribute('aria-current','true');
        row.append(el('small',label));
        list.append(row);
      }
      compact.textContent+=' · '+linked.size;
      const summary=el('div',null,'olive-summary');
      const jump=button('Связи · '+linked.size+' ↓',()=>{
        detail.scrollTop=list.offsetTop;
        list.firstChild?.focus({preventScroll:true});
      });
      jump.disabled=!linked.size;
      const compare=button('Как связаны',()=>openPair(id,state.via?.id),'olive-compare');
      compare.id='oliveCompare';
      summary.append(jump,compare,button('Полная карточка ↗',()=>go(id),'olive-card'));
      body.append(summary);
      if(o.note)body.append(el('p',o.note,'olive-brief'));
      body.append(list);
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
    const changed=state.layers.some((value,i)=>value!==defaults[i]);
    layers.textContent=changed?'Слои · '+state.layers.filter(Boolean).length:'Слои';
    layers.setAttribute('aria-label',changed?'Слои изменены, включено '+state.layers.filter(Boolean).length:'Слои');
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
  const searchNames=oliveNameSearch(L);
  function find(id){
    input.value='';hits.hidden=true;select(id,'fit');
    port.focus({preventScroll:true});
  }
  input.oninput=()=>{
    hits.replaceChildren();
    const text=norm(input.value);
    hits.hidden=!text;
    if(!text)return;
    const found=searchNames(text);
    for(const o of found.slice(0,7))hits.append(button(o.name+' · '+K[o.k],()=>find(o.id)));
    if(!found.length)hits.textContent='Имя не найдено';
  };
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!hits.hidden)hits.querySelector('button')?.click();
    if(e.key==='Escape'&&!hits.hidden){hits.hidden=true;e.preventDefault();e.stopPropagation()}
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
  const full=q('.olive-search button'),landmarks=[...nodes.values()].filter(n=>n.anchor);
  function fullscreen(active){
    state.full=active;
    root.classList.toggle('olive-full',active);
    full.setAttribute('aria-label',active?'Выйти из полноэкранного режима':'На весь экран');
    full.innerHTML=active?'×':glyph(21);layout=null;paint();
  }
  full.onclick=()=>{
    if(state.full)return history.back();
    saveScreen();
    fullscreen(true);
    depth++;
    saveScreen(true);
  };
  root.exitFull=()=>{
    fullscreen(false);
    full.focus({preventScroll:true});
  };
  root.onkeydown=e=>{if(e.key==='Escape'&&!options.open&&state.full)full.click()};
  const observer=new ResizeObserver(()=>{layout=null;paint()});
  observer.observe(port);
  root.dispose=()=>{observer.disconnect();root.classList.remove('olive-full');root.replaceChildren();root.snapshot=root.dispose=root.onkeydown=root.exitFull=null};
  if(state.full)fullscreen(true);
  select(state.id,false);
  detail.scrollTop=saved?.scroll||0;
  if(!oliveHintShown&&!state.id){
    q('.olive-actions').append(el('span','Портрет откроет связи','olive-hint'));
    oliveHintShown=true;
  }
  if(saved?.query){
    input.value=saved.query;
    input.oninput();
    hits.hidden=saved.hitsHidden;
  }
}
