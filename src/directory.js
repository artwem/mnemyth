'use strict';

function createDirectory({learning,load,el,button,openRef,previewPerson}){
  const source=DATA.directory;
  const visibility=$('visibility');
  const settings=()=>load('learning',{});
  const mode=()=>settings().safe&&visibility.value==='all'?'read':visibility.value;
  const restricted=()=>mode()!=='all';
  const readOnly=()=>mode()==='read'||settings().safe;
  const done=()=>settings().done||[];
  const readable=r=>!readOnly()||done().includes(chapterKey(r.b,r.f,r.anchor));
  const episodes=()=>learning.episodes.select(bookScope,done(),readOnly());
  const kind=$('entryKind');
  kind.onchange=renderCards;
  const views=$('directoryViews'),preference='mnem-directory-view';
  let view='cards';
  try{
    const saved=localStorage.getItem(preference);
    if([...views.children].some(b=>b.dataset.view===saved))view=saved;
  }catch{}
  for(const b of views.children)b.onclick=()=>{
    view=b.dataset.view;
    try{localStorage.setItem(preference,view)}catch{}
    renderCards();
  };
  $('v-cards').addEventListener('click',e=>{
    const link=e.target.closest('.entries-gallery .tile');
    if(!link||restricted())return;
    e.stopPropagation();
    const tiles=[...link.closest('.entries-gallery').querySelectorAll('[data-person]')];
    const items=new Map(tiles.map(b=>[b.dataset.person,D[b.dataset.person]]));
    const filters={picture:link.dataset.person};
    const dialog=el('dialog',null,'portrait-browser');
    dialog.setAttribute('aria-label','Портреты');
    const row=(...children)=>{const box=el('div',null,'learn-row');box.append(...children);return box};
    const card=button('О персонаже',()=>{
      dialog.close();
      go(filters.picture,'card',link);
    });
    document.body.append(dialog);
    dialog.onclose=()=>dialog.remove();
    dialog.showModal();
    pictureViewer({feed:dialog,filters,el,button,row,items,card,toGrid:()=>dialog.close()});
  });
  function entries(people){
    const describe=view==='cards'&&!restricted();
    const items=people.map(o=>{
      if(view==='gallery')return tile(o);
      const role=describe&&o.role?`<span class="entry-role">${esc(o.role)}</span>`:'';
      return `<button class="tile" data-person="${o.id}">${view==='cards'?portrait(o):''}
        <b>${esc(personName(o))}</b><small class="k-${o.k}">${esc(K[o.k])}</small>${role}${glyph(6)}</button>`;
    });
    return `<div class="entries-${view}">${items.join('')}</div>`;
  }
  function renderPeople(){
    const people=filteredCards();
    if(view==='gallery'&&!alpha&&!norm($('q').value)){
      const position=new Map(art.map((id,i)=>[id,i]));
      people.sort((a,b)=>position.get(a.id)-position.get(b.id));
    }
    refreshFilters(people.length);
    $('count').textContent=`Найдено: ${people.length} из ${L.length}`;
    if(!people.length){
      $('out').replaceChildren(el('p','Ничего не найдено. Попробуйте другое имя или сбросьте фильтры.','noresults'));
    }else if(restricted()||view==='gallery'||alpha||norm($('q').value))$('out').innerHTML=entries(people);
    else $('out').innerHTML=groups.map(([id,title])=>{
      const members=people.filter(o=>o.group===id);
      return members.length?`<section><h2>${esc(title)} <small>· ${members.length}</small></h2>${entries(members)}</section>`:'';
    }).join('');
  }

  function policy(){
    const select=visibility.cloneNode(true);
    select.removeAttribute('id');
    select.setAttribute('aria-label','Сведения в справочнике');
    select.value=mode();
    select.options[0].disabled=!!settings().safe;
    select.onchange=()=>{
      visibility.value=select.value;
      visibility.dispatchEvent(new Event('change',{bubbles:true}));
    };
    return select;
  }
  function candidates(){
    if(!readOnly())return L;
    const known=new Set(catalog.facts.filter(f=>(!bookScope||bookScope===f.book)&&
      f.chapters?.length&&f.chapters.every(key=>done().includes(key))).flatMap(f=>f.people));
    return L.filter(p=>known.has(p.id)||p.refs.some(readable));
  }
  function personName(p){
    return restricted()?p.name.split(' (')[0]:p.name;
  }
  function matchNames(){
    const words=norm($('q').value).split(/\s+/);
    return candidates().filter(p=>on.has(p.k)&&
      words.every(w=>norm(personName(p)).includes(w))).sort(sort);
  }
  function renderEntries(){
    $('group').hidden=$('verify').hidden=$('pictured').closest('label').hidden=restricted();
    $('directoryPolicy').replaceChildren(policy());
    const type=kind.value,box=$('otherEntries');
    $('personResults').hidden=$('personEntries').hidden=!!type;
    $('recent').hidden=restricted()||!$('recentList').querySelector('[data-person]');
    $('q').placeholder=restricted()?'Имя':'Имя или роль';
    box.hidden=!type;
    box.replaceChildren();
    $('v-cards').classList.toggle('portrait-mode',view==='gallery'&&!type);
    views.hidden=!!type&&!['g','m'].includes(type);
    for(const b of views.children)b.setAttribute('aria-pressed',String(b.dataset.view===view));
    if(!type)return renderPeople();
    if(type==='g'||type==='m'){
      const people=candidates().filter(o=>o.k===type).sort(sort);
      if(people.length)box.innerHTML=entries(people);
    }else if(mode()!=='names'){
      const index=episodes();
      if(type==='events'){
        for(const e of index.byId.values()){
          const entry=eventButton(e);
          entry.insertAdjacentHTML('afterbegin',episodeArt(e));
          box.append(entry);
        }
      }else for(const item of source[type]){
        const available=item.facts.filter(key=>index.fact.has(key));
        if(!available.length)continue;
        const article=el('article',null,'mnem-panel');
        article.append(el('h3',item.name));
        if(portraitIndex.has(item.id))article.insertAdjacentHTML('beforeend',artwork(item));
        article.append(el('p',item.label+' · '+item.value));
        const events=new Set();
        for(const key of available){
          const {ref}=catalog.facts.find(f=>f.key===key);
          article.append(button('По тексту · '+B[ref.b]+' · § '+ref.p,()=>openRef(ref)));
          for(const e of index.fact.get(key))events.add(e);
        }
        for(const e of events)article.append(eventButton(e));
        box.append(article);
      }
    }
    if(!box.children.length)box.append(el('p','В этом режиме и выбранных книгах нет доступных записей.','muted'));
  }
  function attributes(o,full=false){
    return (source.attributes[o.id]||[]).filter(a=>{
      const r=DATA.sourceLocations[a.rid];
      return (!bookScope||bookScope===r.b)&&(full||readable(r));
    });
  }
  function eventButton(e,version=''){
    return button('Эпизод · '+e.title,event=>{
      event.currentTarget.closest('dialog')?.close();
      learning.openEpisode(e.id,readOnly(),version);
    });
  }
  function biography(o,box,events){
    const rows=events.flatMap(e=>e.versions.filter(v=>v.people.includes(o.id))
      .map(v=>({e,v,ref:v.items[0].ref})));
    rows.sort((a,b)=>a.v.book.localeCompare(b.v.book)||a.ref.f.localeCompare(b.ref.f,'en',{numeric:true})||a.ref.p-b.ref.p);
    if(!rows.length)return;
    const section=el('section',null,'biography');
    section.append(el('h3','События по книгам'));
    let book;
    for(const {e,v} of rows){
      if(book!==v.book){
        book=v.book;
        section.append(el('h4',B[book]));
      }
      const entry=el('div',null,'event-row');
      const summary=el('details');
      summary.append(el('summary','Краткий пересказ'),el('p',v.summary));
      entry.append(eventButton(e),summary);
      if(e.difference&&e.versions[0]===v)entry.append(el('p',e.difference,'muted'));
      section.append(entry);
    }
    box.append(section);
  }
  function historyOfGroup(){
    const root=$('groupHistory');
    root.replaceChildren();
    if(restricted())return;
    const rows=kinship.generations(bygroup[branch]);
    if(rows.length<2)return;
    const index=episodes(),panel=el('details',null,'tree-lookup');
    panel.append(el('summary','Поколения · '+G[branch]),
      el('p','Отсчёт от старших известных в этом роду. Для каждого поколения показаны связанные эпизоды.','muted'));
    rows.forEach((people,i)=>{
      const events=new Set(),row=el('div',null,'learn-row');
      panel.append(el('h4','Поколение '+(i+1)),row);
      for(const person of people){
        row.append(button(person.name,()=>go(person.id,'tree')));
        for(const e of index.person.get(person.id)||[])events.add(e);
      }
      for(const e of events)panel.append(eventButton(e));
    });
    root.append(panel);
  }
  function treeTools(){
    const root=$('treeTools');
    root.replaceChildren();
    if(depth>0)root.append(button('← Назад',previousScreen));
    if(restricted()&&mode()!=='names')learning.treeExercises(root);
    $('branchmenu').hidden=restricted();
    $('branchArea').hidden=restricted();
    if(restricted()){
      root.append(el('p',settings().safe?'Родство скрыто защитой от спойлеров.':'Родство скрыто. Чтобы увидеть связи, выбери «Все сведения».','muted'),policy());
      return;
    }
    learning.treeExercises(root);
  }
  function renderKin(){
    const root=$('v-kin');
    root.replaceChildren();
    const panel=el('section',null,'tree-lookup'),result=el('div');
    const controls=el('div',null,'pair-search');
    panel.append(controls);
    panel.id='kinLookup';
    const people=[...L].sort(sort);
    function picker(label,value){
      const input=el('input'),select=el('select');
      input.type='search';
      input.placeholder=label==='Первый персонаж'?'Первое имя':'Второе имя';
      input.setAttribute('aria-label','Поиск · '+label);
      select.setAttribute('aria-label',label);
      function filter(){
        const q=norm(input.value),matches=people.filter(p=>norm(p.name).includes(q));
        select.replaceChildren(new Option(matches.length?label:'Совпадений нет',''));
        for(const p of matches)select.add(new Option(p.name,p.id));
        select.disabled=!matches.length;
        if(matches.length===1)select.selectedIndex=1;
      }
      input.oninput=()=>{filter();update()};
      function choosePerson(){
        update();
        if(result.querySelector('.kinship')){
          input.blur();
          panel.scrollIntoView({block:'start'});
        }
      }
      select.onchange=choosePerson;
      input.onkeydown=e=>{
        if(e.key==='Enter'&&select.options.length>1){
          select.selectedIndex=1;
          choosePerson();
        }
      };
      controls.append(input,select);
      function restore({query,id}){
        input.value=query;
        filter();
        select.value=id;
      }
      restore({query:'',id:value});
      return {select,restore,snapshot:()=>({query:input.value,id:select.value})};
    }
    const first=picker('Первый персонаж',selected),second=picker('Второй персонаж','');
    function update(saved){
      result.replaceChildren();
      const a=first.select.value,b=second.select.value;
      if(!a||!b)result.append(el('p','Выбери двух персонажей, чтобы увидеть их связь.','muted'));
      else if(a===b)result.append(el('p','Выбери двух разных персонажей.'));
      else result.append(pairResult(a,b,episodes(),{el,button,eventButton,openRef},saved));
    }
    panel.snapshot=()=>[first.snapshot(),second.snapshot(),result.firstChild?.snapshot?.()];
    panel.restore=([a,b,saved])=>{
      first.restore(a);
      second.restore(b);
      update(saved);
    };
    const swap=button('⇄',()=>panel.restore([second.snapshot(),first.snapshot()]));
    swap.setAttribute('aria-label','Поменять местами');
    swap.title='Поменять местами';
    controls.append(swap);
    panel.append(result,button('← Назад',previousScreen));
    update();
    root.append(panel);
  }
  function comparison(a,b){
    const box=el('section',null,'comparison');
    const people=[a,b];
    const index=episodes();
    const fields=people.map(o=>{
      const data=new Map();
      function add(label,value,book){
        if(!value)return;
        if(!data.has(label))data.set(label,[]);
        data.get(label).push({value,book});
      }
      for(const attr of attributes(o)){
        const ref=DATA.sourceLocations[attr.rid];
        add(attr.label,attr.value,ref.b);
      }
      if(!restricted()){
        if(!data.has('Роль'))add('Роль',o.role);
        if(!data.has('Отец')&&!data.has('Мать'))add('Родители',names(o.parents));
        add('Римское имя',o.roman);
        add('Группа',G[o.group]);
      }
      for(const e of index.person.get(o.id)||[])add('События',e.title);
      return data;
    });
    const heading=el('div',null,'pair-values');
    for(const o of people)heading.append(button(personName(o),e=>previewPerson(o.id,e.currentTarget)));
    box.append(heading);
    const labels=new Set(fields.flatMap(data=>[...data.keys()]));
    for(const label of labels){
      const entries=fields.map(data=>data.get(label));
      const values=entries.map(items=>items?.map(({value,book})=>book?value+' («'+B[book]+'»)':value).join('\n'));
      const [left,right]=entries.map(items=>items?.map(item=>item.value).sort().join('\n'));
      const different=left&&right&&left!==right;
      const row=el('div',null,'pair-values');
      box.append(el('h4',different?'Различие · '+label.toLowerCase():label));
      if(values.every(Boolean)){
        for(const value of values)row.append(el(different?'strong':'span',value));
      }else{
        const i=values.findIndex(Boolean);
        row.className='pair-single';
        row.append(el('span',personName(people[i])+' · '+values[i]));
      }
      box.append(row);
    }
    if(!restricted()){
      const connections=el('details');
      connections.append(el('summary','Родство и общие события'));
      connections.ontoggle=()=>{
        if(connections.open&&!connections.querySelector('.kinship'))
          connections.append(pairResult(a.id,b.id,index,{el,button,eventButton,openRef}));
      };
      box.append(connections);
    }
    if(!labels.size)box.append(el('p','В выбранном режиме нет сведений для сравнения.','muted'));
    return box;
  }
  function comparisonState(){
    const box=$('profile').querySelector('.manual-compare[open]');
    if(box)return {query:box.querySelector('input').value,id:box.querySelector('select').value};
  }
  function restoreComparison(saved){
    const box=$('profile').querySelector('.manual-compare');
    if(!box||!saved)return;
    const input=box.querySelector('input'),options=box.querySelector('select');
    input.value=saved.query;
    input.oninput();
    options.value=saved.id;
    options.onchange();
  }
  function manual(o){
    const box=el('details',null,'manual-compare');
    const query=el('input'),options=el('select'),result=el('div');
    query.type='search';
    query.placeholder='Имя второго персонажа';
    query.setAttribute('aria-label',query.placeholder);
    options.setAttribute('aria-label','С кем сравнить');
    const choices=candidates().filter(p=>p.id!==o.id).sort(sort);
    function filter(){
      const text=norm(query.value);
      const matches=choices.filter(p=>norm(personName(p)+' '+(restricted()?'':p.alias)).includes(text));
      options.replaceChildren(new Option(matches.length?'Выбери персонажа':'Совпадений нет',''));
      for(const p of matches)options.add(new Option(personName(p),p.id));
      options.disabled=!matches.length;
      result.replaceChildren();
      if(matches.length===1){
        options.value=matches[0].id;
        options.onchange();
      }
    }
    options.onchange=()=>{
      result.replaceChildren();
      if(options.value)result.append(comparison(o,D[options.value]));
    };
    query.oninput=filter;
    box.ontoggle=()=>{
      if(box.open&&!options.length)filter();
    };
    box.append(el('summary','Сравнить с другим персонажем'),query,options,result);
    return box;
  }
  function profileTabs(o,box,hasBooks){
    const tabs=[['card','Кратко']];
    if(!restricted()){
      if(o.parents.length||o.kids.length||o.alt.length||o.altKids.length||o.partners.length||o.related.length)
        tabs.push(['family','Связи']);
      if(o.parents.length||o.kids.length)tabs.push(['pedigree','Древо']);
    }
    if(mode()!=='names'&&(hasBooks||(!restricted()&&auditOn)))
      tabs.push(['books','В книгах']);
    if(!tabs.some(([key])=>key===profileTab))profileTab='card';
    if(tabs.length>1){
      const bar=el('div',null,'profile-tabs');
      for(const [key,title] of tabs){
        const tab=el('button',title);
        tab.dataset.person=o.id;
        tab.dataset.act=key;
        tab.setAttribute('aria-pressed',String(profileTab===key));
        bar.append(tab);
      }
      box.append(bar);
    }
  }
  function mount(o,box,quick=false){
    let revealed=false;
    const events=mode()==='names'?[]:episodes().person.get(o.id)||[];
    const refs=readOnly()?o.refs.filter(readable):o.refs;
    const visibleAttrs=attributes(o);
    function draw(){
      const full=!restricted()||revealed;
      const attrs=revealed?attributes(o,true):visibleAttrs;
      const role=attrs.find(a=>a.label==='Роль');
      const controls=el('div',null,'learn-row');
      if(!quick)controls.append(policy());
      else if(restricted())controls.append(el('span',visibility.querySelector('[value="'+mode()+'"]').textContent,'muted'));
      if(restricted())controls.append(button(revealed?'Снова скрыть':'Раскрыть эту карточку',()=>{
        revealed=!revealed;
        draw();
        box.querySelector('.learn-row button').focus({preventScroll:true});
      }));
      box.replaceChildren();
      if(!quick)profileTabs(o,box,events.length||refs.length||visibleAttrs.length);
      if(controls.childElementCount)box.append(controls);
      if(!quick&&profileTab==='family'){
        box.insertAdjacentHTML('beforeend',familyList(o));
        return;
      }
      if(!quick&&profileTab==='pedigree')return;
      if(!full&&mode()==='names'){
        box.append(el('p','Показано только имя.','muted'));
        return;
      }
      if(!quick&&profileTab==='books'){
        bookDetails(o,box,attrs,events,full?o.refs:refs,full);
        return;
      }
      if(full||role){
        const line=el('p',role?.value||o.role,'card-role');
        if(role){
          const ref=DATA.sourceLocations[role.rid];
          line.append(button('По тексту · '+B[ref.b]+' · § '+ref.p,()=>showRef(role.rid)));
        }
        box.append(line);
      }
      if(!quick&&mode()!=='names')box.append(manual(o));
      if(full){
        if(!quick)box.insertAdjacentHTML('beforeend',detail(o));
        else if(o.note)box.insertAdjacentHTML('beforeend',`<p class="note">${linkedNote(o)}</p>`);
      }else box.append(el('p','Сведения без подтверждения в прочитанных главах скрыты.','muted'));
      if(events.length&&(quick||(!role&&!full)))box.append(eventButton(events[0]));
      if(!quick&&revealed)bookDetails(o,box,attrs,events,o.refs,true);
    }
    draw();
  }
  function bookDetails(o,box,attrs,events,refs,full){
    if(attrs.length){
      const list=el('dl',null,'attributes');
      for(const a of attrs){
        const r=DATA.sourceLocations[a.rid];
        const value=el('dd',a.value);
        value.append(button('По тексту · '+B[r.b]+' · § '+r.p,()=>showRef(a.rid)));
        list.append(el('dt',a.label),value);
      }
      box.append(list);
    }
    if(full)box.insertAdjacentHTML('beforeend',proof(o));
    if(refs.length&&(!full||!auditOn)){
      const references=el('details');
      references.append(el('summary','Упоминания в книгах · '+refs.length));
      o.refs.forEach((r,i)=>{
        if(!full&&!readable(r))return;
        const label=B[r.b]+' · '+r.c+' · § '+r.p;
        references.append(button(label,()=>showRef(r.rid,o.id,i)));
      });
      box.append(references);
    }
    biography(o,box,events);
  }
  return {personName,restoreView:value=>{view=value},olive:saved=>renderOlive(saved,el,button),mount,comparisonState,restoreComparison,restricted,candidates,renderEntries,matchNames,comparison,treeTools,renderKin,historyOfGroup};
}
