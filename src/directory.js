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
  const featured={
    '':['zeus','athena','achilles','hera','heracles','odysseus'],
    k:['heracles','zeus','perseus','theseus','prometheus','odysseus'],
    m:['zeus','hera','prometheus','gaia','cronus','rhea'],
    h:['perseus','heracles','theseus','jason','medea','atalanta'],
    t:['achilles','hector','odysseus','paris','patroclus','agamemnon']
  };
  const order=$('directorySort'),letter=$('letter');
  order.onchange=renderCards;
  letter.onchange=()=>{
    if(!letter.value)return;
    const target=$('out').querySelector('[data-person="'+letter.value+'"]');
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'center'});
    letter.selectedIndex=0;
  };
  const views=$('directoryViews'),preference='mnem-directory-view';
  let view='gallery';
  try{
    const saved=userStorage.local.getItem(preference);
    if(saved==='list'||saved==='cards')view='list';
  }catch{}
  for(const b of views.children)b.onclick=()=>{
    view=b.dataset.view;
    try{userStorage.local.setItem(preference,view)}catch{}
    renderCards();
  };
  function entries(people){
    const describe=!restricted();
    const items=people.map(o=>{
      if(view==='gallery')return tile(o);
      const role=describe&&o.role?`<span class="entry-role">${esc(o.role)}</span>`:'';
      return `<button class="tile" data-person="${o.id}">${portrait(o)}
        <b>${esc(personName(o))}</b>${role}${glyph(6)}</button>`;
    });
    return `<div class="entries-${view}">${items.join('')}</div>`;
  }
  function filteredCards(policy=mode()){
    const limited=policy!=='all',verify=$('verify').value,group=$('group').value;
    const terms=norm($('q').value).split(/\s+/).filter(Boolean);
    return candidates(policy).filter(o=>{
      if(!on.has(o.k))return false;
      if(limited)return terms.every(w=>norm(personName(o,true)).includes(w));
      if(group&&group!==o.group)return false;
      if(verify&&!({parents:o.fryCheck==='parents',refs:o.refs.length,previous:o.fryCheck==='previous',none:!o.refs.length})[verify])return false;
      if(!terms.length)return true;
      const text=norm([o.name,o.roman,o.alias,o.role,K[o.k],...(o.nameForms||[]).map(x=>x.name)].join(' '));
      return terms.every(w=>DATA.readerForms[w]?.includes(o.id)||text.includes(w));
    });
  }
  function emptyResults(){
    const out=$('out');
    if(readOnly()&&!candidates().length){
      out.replaceChildren(el('p','В отмеченных главах пока нет доступных персонажей.','noresults'),
        button('Отметить главы',()=>{
          $('settings').click();
          $('readingSettings').querySelector(bookScope?'[data-book="'+bookScope+'"]':'button').focus();
        }));
    }else{
      out.replaceChildren(el('p','Совпадений нет.','noresults'),button('Сбросить поиск и фильтры',()=>{
        resetFilters();
        renderCards();
        $('q').focus();
      }));
    }
  }
  function renderEntries(){
    const limited=restricted();
    $('group').hidden=$('verify').hidden=order.querySelector('[value=group]').hidden=limited;
    if(limited){
      $('group').value=$('verify').value='';
      if(order.value==='group')order.value='featured';
    }
    const choice=policy(false);
    $('directoryPolicy').replaceChildren(choice);
    $('recent').hidden=limited||!$('recentList').querySelector('[data-person]');
    $('q').placeholder=limited?'Имя':'Имя или роль';
    for(const b of views.children)b.setAttribute('aria-pressed',String(b.dataset.view===view));
    const people=filteredCards();
    refreshFilters(people.length);
    const count=$('count');
    count.hidden=!(norm($('q').value)||on.size<Object.keys(K).length||$('group').value||$('verify').value);
    count.textContent=count.hidden?'':'Найдено · '+people.length;
    letter.hidden=order.value!=='alpha'||!people.length;
    letter.replaceChildren(new Option('К букве…',''));
    if(!people.length)return emptyResults();
    const name=o=>personName(o,limited);
    people.sort((a,b)=>name(a).localeCompare(name(b),'ru'));
    if(order.value==='featured'){
      const priority=new Map(featured[bookScope].map((id,i)=>[id,i]));
      const query=norm($('q').value);
      const rank=o=>{
        if(!query)return priority.get(o.id)??priority.size;
        if(norm(name(o))===query||!limited&&(norm(o.roman)===query||DATA.readerForms[query]?.includes(o.id)))return 0;
        return norm(name(o)).startsWith(query)?1:2;
      };
      people.sort((a,b)=>rank(a)-rank(b));
    }else if(!letter.hidden){
      const seen=new Set();
      for(const o of people){
        const initial=name(o)[0].toUpperCase();
        if(!seen.has(initial))letter.add(new Option(initial,o.id));
        seen.add(initial);
      }
    }
    if(order.value!=='group')$('out').innerHTML=entries(people);
    else $('out').innerHTML=groups.map(([id,title])=>{
      const members=people.filter(o=>o.group===id);
      return members.length?`<section><h2>${esc(title)} <small>· ${members.length}</small></h2>${entries(members)}</section>`:'';
    }).join('');
  }

  function policy(immediate=true){
    const select=visibility.cloneNode(true);
    select.removeAttribute('id');
    select.setAttribute('aria-label','Сведения в справочнике');
    select.value=mode();
    select.options[0].disabled=!!settings().safe;
    if(immediate)select.onchange=()=>{
      visibility.value=select.value;
      visibility.dispatchEvent(new Event('change',{bubbles:true}));
    };
    return select;
  }
  function candidates(policy=mode()){
    if(policy!=='read'&&!settings().safe)return L;
    const chapters=new Set(done());
    const known=new Set(catalog.facts.filter(f=>(!bookScope||bookScope===f.book)&&
      f.chapters?.length&&f.chapters.every(key=>chapters.has(key))).flatMap(f=>f.people));
    return L.filter(p=>known.has(p.id)||p.refs.some(r=>chapters.has(chapterKey(r.b,r.f,r.anchor))));
  }
  function personName(p,limited=restricted()){
    return limited?p.name.split(' (')[0]:p.name;
  }
  function attributes(o,full=false){
    const indexed=(source.attributes[o.id]||[]).map(a=>({...a,ref:DATA.sourceLocations[a.rid]}));
    return [...profileRoles(o.id),...indexed].filter(({ref:r})=>{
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
      entry.append(eventButton(e,v.id),summary);
      if(e.difference&&e.versions[0]===v)entry.append(el('p',e.difference,'muted'));
      section.append(entry);
    }
    box.append(section);
  }
  function historyOfGroup(root,group){
    if(restricted())return;
    const rows=kinship.generations(bygroup[group]);
    if(rows.length<2)return;
    const index=episodes(),panel=el('details',null,'tree-lookup');
    panel.append(el('summary','Поколения · '+G[group]),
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
      const input=el('input'),select=el('select'),face=el('div',null,'pair-face');
      input.type='search';
      input.placeholder=label==='Первый персонаж'?'Первое имя':'Второе имя';
      input.setAttribute('aria-label','Поиск · '+label);
      select.setAttribute('aria-label',label);
      function filter(){
        const q=norm(input.value),matches=people.filter(p=>norm(p.name).includes(q)||DATA.readerForms[q]?.includes(p.id));
        matches.sort((a,b)=>Number(norm(b.name)===q)-Number(norm(a.name)===q));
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
      controls.append(face,input,select);
      function restore({query,id}){
        input.value=query;
        filter();
        select.value=id;
      }
      restore({query:'',id:value});
      function showFace(){
        const person=D[select.value];
        face.innerHTML=person?portrait(person):'<span aria-hidden="true">?</span>';
      }
      return {select,restore,showFace,snapshot:()=>({query:input.value,id:select.value})};
    }
    const first=picker('Первый персонаж',selected),second=picker('Второй персонаж','');
    function update(saved){
      result.replaceChildren();
      first.showFace();
      second.showFace();
      const a=first.select.value,b=second.select.value;
      if(!a||!b)result.append(el('p','Выбери двух персонажей, чтобы увидеть их связь.','muted'));
      else if(a===b)result.append(el('p','Выбери двух разных персонажей.'));
      else result.append(pairResult(a,b,episodes(),{el,button,eventButton,openRef,
        differences:()=>comparison(D[a],D[b],true,null,false)},saved));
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
  function citation(ref,prefix=''){
    return button(prefix+B[ref.b]+' · § '+ref.p,()=>showPassage(ref),'control source-link');
  }
  function comparison(a,b,interactive=false,saved,withConnections=true){
    const box=el('section',null,'comparison');
    const people=[a,b];
    const index=episodes();
    const fields=people.map(o=>{
      const data=new Map();
      function add(label,value,ref,episode){
        if(!value)return;
        if(!data.has(label))data.set(label,[]);
        data.get(label).push({value,ref,episode});
      }
      for(const attr of attributes(o)){
        add(attr.label,attr.value,attr.ref);
      }
      if(!restricted()){
        if(!data.has('Роль'))add('Роль',o.role);
        if(!data.has('Отец')&&!data.has('Мать'))add('Родители',names(o.parents));
        add('Римское имя',o.roman);
        add('Группа',G[o.group]);
      }
      for(const e of index.person.get(o.id)||[]){
        for(const v of e.versions)if(v.people.includes(o.id))add('События',e.title,v.items[0].ref,{event:e,version:v.id});
      }
      return data;
    });
    const heading=el('div',null,'pair-values');
    for(const o of people)heading.append(button(personName(o),e=>previewPerson(o.id,e.currentTarget)));
    box.append(heading);
    const labels=new Set(fields.flatMap(data=>[...data.keys()]));
    function field(label,host=box){
      const entries=fields.map(data=>data.get(label)||[]);
      const [left,right]=entries.map(items=>[...new Set(items.map(item=>item.value))].sort().join('\n'));
      const different=left&&right&&left!==right;
      const row=el('div',null,'pair-values');
      if(host===box)host.append(el('h4',different?'Различие · '+label.toLowerCase():label));
      for(const items of entries){
        const column=el('div');
        if(!items.length)column.append(el('span','Нет сведений','muted'));
        for(const {value,ref,episode} of items){
          if(interactive&&episode){
            const link=eventButton(episode.event,episode.version);
            link.textContent=value+' · '+B[ref.b];
            column.append(link);
            continue;
          }
          const line=el('div');
          line.append(el(different?'strong':'span',value));
          if(ref&&interactive)line.append(citation(ref));
          else line.append(el('small',ref?' («'+B[ref.b]+'»)':' · Общая традиция','muted'));
          column.append(line);
        }
        row.append(column);
      }
      host.append(row);
    }
    if(labels.has('Роль'))field('Роль');
    if(withConnections&&!restricted()){
      const connections=el('details');
      connections.append(el('summary','Родство и общие события'));
      function render(){
        if(!connections.querySelector('.kinship'))
          connections.append(pairResult(a.id,b.id,index,{el,button,eventButton,openRef},saved));
      }
      connections.ontoggle=()=>{if(connections.open)render()};
      if(saved)render();
      box.append(connections);
    }
    for(const label of labels)if(label!=='Роль'&&label!=='События')field(label);
    if(labels.has('События')){
      const events=el('details');
      events.append(el('summary','События'));
      box.append(events);
      field('События',events);
    }
    if(!labels.size)box.append(el('p','В выбранном режиме нет сведений для сравнения.','muted'));
    return box;
  }
  function comparisonState(){
    const box=$('profile').querySelector('.manual-compare[open]');
    if(box)return {query:box.querySelector('input').value,id:box.querySelector('select').value,pair:box.querySelector('.kinship')?.snapshot()};
  }
  function restoreComparison(saved){
    const box=$('profile').querySelector('.manual-compare');
    if(!box||!saved)return;
    const input=box.querySelector('input'),options=box.querySelector('select');
    input.value=saved.query;
    input.oninput();
    options.value=saved.id;
    options.onchange(null,saved.pair);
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
    options.onchange=(_,saved)=>{
      result.replaceChildren();
      if(options.value){
        result.append(comparison(o,D[options.value],true,saved));
        if(box.open&&document.activeElement===options)options.scrollIntoView({block:'start'});
      }
    };
    query.oninput=filter;
    box.ontoggle=()=>{
      if(box.open&&!options.length)filter();
    };
    box.append(el('summary','Сравнить с другим персонажем'),query,options,result);
    return box;
  }
  // Priority only within the versions already selected for this person.
  const highlights={
    achilles:['briseis-envoys','hector-last-stand','paris-arrow','styx-heel','scamander-fire'],
    odysseus:['escape-polyphemus','siren-song','bow-contest','horse-building'],
    theseus:['theseus-road','labyrinth-thread','black-sails','asterion-horn','white-sail'],
    heracles:['nemean-cave','hydra-fire','cerberus-terms','nemean-grip','extra-labours','heracles-divine'],
    zeus:['zeus-cave','cronus-cup','zeus-justice','brothers-lots'],
    athena:['athena-axe','athens-olive','athena-olive','medusa-shield']
  };
  function mainEvents(o,events){
    const priority=highlights[o.id]||[];
    const rank=e=>{
      const i=priority.indexOf(e.id);
      if(i>=0)return i;
      // Prefer a small cast and the leading participant in the editorial list.
      return priority.length+Math.min(...e.versions.filter(v=>v.people.includes(o.id))
        .map(v=>v.people.length+v.people.indexOf(o.id)));
    };
    return [...events].sort((a,b)=>rank(a)-rank(b)).slice(0,3);
  }
  function differences(attrs){
    const groups=new Map();
    for(const a of attrs){
      if(!groups.has(a.label))groups.set(a.label,[]);
      groups.get(a.label).push(a);
    }
    return [...groups.values()].filter(items=>new Set(items.map(a=>a.value)).size>1);
  }
  function showVariants(box,groups){
    for(const items of groups){
      box.append(el('h4',items[0].label+' · версии'));
      for(const a of items){
        box.append(button(B[a.ref.b]+' · '+a.value+' · § '+a.ref.p,()=>showPassage(a.ref)));
      }
    }
  }
  function important(box,links,withSources){
    if(!links.length)return;
    box.append(el('h3','Главные связи'));
    for(const {id,label,refs} of links){
      box.insertAdjacentHTML('beforeend',personRow(D[id],label));
      if(withSources){
        const evidence=el('div',null,'profile-evidence');
        evidence.append(...refs.map(r=>citation(r)));
        box.append(evidence);
      }
    }
  }
  function mount(o,box,quick=false){
    let revealed=false;
    const events=mode()==='names'?[]:episodes().person.get(o.id)||[];
    const refs=mode()==='names'?[]:o.refs.filter(readable);
    const visibleAttrs=mode()==='names'?[]:attributes(o);
    const variants=differences(visibleAttrs);
    const notes=restricted()?[]:o.bookNotes||[];
    const sections=new Map();
    const picks=profileHighlights(o.id,bookScope,restricted());
    if(!restricted())sections.set('family','Связи');
    else if(mode()==='read')sections.set('compare','Сравнить');
    if(events.length)sections.set('stories','Все истории');
    if(notes.length||variants.length)sections.set('versions','Версии');
    if(refs.length||visibleAttrs.length||(!restricted()&&auditOn))sections.set('books','Источники');
    if(!restricted()&&(o.parents.length||o.kids.length))sections.set('pedigree','Древо');
    if(!quick&&!sections.has(profileTab))profileTab='card';
    function draw(){
      const full=!restricted()||revealed;
      const attrs=revealed?attributes(o,true):visibleAttrs;
      const role=attrs.find(a=>a.label==='Роль');
      const controls=el('div',null,'learn-row');
      if(!quick)controls.append(policy());
      else if(restricted())controls.append(el('span',visibility.querySelector('[value="'+mode()+'"]').textContent,'muted'));
      if(restricted()&&(quick||profileTab==='card'))controls.append(button(revealed?'Снова скрыть':'Раскрыть эту карточку',()=>{
        revealed=!revealed;
        draw();
        box.querySelector('.learn-row button').focus({preventScroll:true});
      }));
      box.replaceChildren();
      if(!quick&&profileTab!=='card'){
        const title=el('h3',sections.get(profileTab));
        title.dataset.section=profileTab;
        box.append(title);
        if(profileTab==='compare')box.append(manual(o));
        if(profileTab==='family'){
          box.append(button('Как связан с…',()=>openPair(o.id)),manual(o));
          important(box,picks,true);
          box.append(el('h3','Родство по справочнику'));
          box.insertAdjacentHTML('beforeend',familyList(o));
        }
        if(profileTab==='books')bookDetails(o,box,attrs,refs,full);
        if(profileTab==='stories')biography(o,box,events);
        if(profileTab==='versions'){
          showVariants(box,variants);
          for(const n of [...(o.noteRef?[{...o.noteRef,note:o.note}]:[]),...notes]){
            box.append(el('h4',B[n.b]+' · § '+n.p));
            box.insertAdjacentHTML('beforeend',`<p class="note">${linkedNote({...o,note:n.note,noteRef:n})}</p>`);
          }
        }
        box.append(controls);
        return;
      }
      if(full||role){
        box.append(el('p',role?.value||o.role,'card-role'));
        if(!role&&o.role)box.append(el('small','Роль · общая традиция','muted'));
      }
      if(full&&o.note)box.insertAdjacentHTML('beforeend',`<p class="note">${revealed?esc(o.note):linkedNote(o)}</p>`);
      if(!full)box.append(el('p',mode()==='names'?'Показано только имя.':'Сведения без подтверждения в прочитанных главах скрыты.','muted'));
      if(role&&visibleAttrs.includes(role)){
        box.append(citation(role.ref,'Роль · '));
      }
      if(full&&o.note){
        const original=bookScope?DATA.people.find(p=>p.id===o.id):o;
        const book=original.bookNotes?.find(n=>n.b===bookScope)?.b||original.noteRef?.b;
        box.append(el('p',book?'Описание · '+B[book]:'Общая традиция','muted'));
      }
      if(restricted())box.append(controls);
      if(quick){
        if(events.length)box.append(eventButton(mainEvents(o,events)[0]));
        return;
      }
      if(sections.size){
        const links=el('div',null,'profile-links');
        for(const [key,title] of sections){
          const link=el('button',title,'control');
          link.dataset.person=o.id;
          link.dataset.act=key;
          links.append(link);
        }
        box.append(links);
      }
      if(picks.length)important(box,picks,false);
      else if(!restricted())box.insertAdjacentHTML('beforeend',nearestFamily(o));
      showVariants(box,variants);
      if(events.length){
        box.append(el('h3','Эпизоды'));
        for(const e of mainEvents(o,events)){
          const version=e.versions.find(v=>v.people.includes(o.id));
          box.append(eventButton(e,version.id));
        }
      }
      if(full){
        if(o.roman)box.append(el('p','Римское имя · '+o.roman));
        if(o.alias)box.append(el('p','Также · '+o.alias,'muted'));
        box.append(el('p',K[o.k]+' · '+G[o.group],'muted'));
      }
      if(!restricted())box.append(controls);
    }
    draw();
  }
  function bookDetails(o,box,attrs,refs,full){
    if(attrs.length){
      const list=el('dl',null,'attributes');
      for(const a of attrs){
        const value=el('dd',a.value);
        value.append(citation(a.ref,'По тексту · '));
        list.append(el('dt',a.label),value);
      }
      box.append(list);
    }
    if(full)box.insertAdjacentHTML('beforeend',proof(o));
    if(refs.length&&(!full||!auditOn)){
      const references=el('details');
      references.append(el('summary','Упоминания в книгах · '+refs.length),
        el('p','Отсылка к имени подтверждает только упоминание.','muted'));
      o.refs.forEach((r,i)=>{
        if(!full&&!readable(r))return;
        const label=B[r.b]+' · '+r.c+' · § '+r.p;
        references.append(button(label,()=>showRef(r.rid,o.id,i)));
      });
      box.append(references);
    }
  }
  return {personName,restoreView:value=>{view=value},olive:saved=>renderOlive(saved,el,button),mount,comparisonState,restoreComparison,restricted,mode,done,candidates,renderEntries,filteredCards,comparison,treeTools,renderKin,historyOfGroup};
}
