'use strict';

function createDirectory({learning,load,el,button,openRef,previewPerson,resetSearch}){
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

  function policy(redraw){
    const select=visibility.cloneNode(true);
    select.removeAttribute('id');
    select.setAttribute('aria-label','Сведения в справочнике');
    select.value=mode();
    select.options[0].disabled=!!settings().safe;
    select.onchange=()=>{
      visibility.value=select.value;
      resetSearch();
      redraw();
    };
    return select;
  }
  function candidates(){
    if(!readOnly())return L;
    const known=new Set(catalog.facts.filter(f=>(!bookScope||bookScope===f.book)&&
      f.chapters?.length&&f.chapters.every(key=>done().includes(key))).flatMap(f=>f.people));
    return L.filter(p=>known.has(p.id)||p.refs.some(readable));
  }
  function matchNames(){
    const words=norm($('q').value).split(/\s+/);
    return candidates().filter(p=>on.has(p.k)&&(!$('group').value||p.group===$('group').value)&&
      words.every(w=>norm(p.name).includes(w))).sort(sort);
  }
  function renderEntries(){
    $('directoryPolicy').replaceChildren(policy(renderCards));
    const type=kind.value,box=$('otherEntries');
    $('personEntries').hidden=!!type;
    $('recent').hidden=restricted()||!$('recentList').querySelector('[data-person]');
    $('q').placeholder=restricted()?'Имя':'Имя или роль';
    box.hidden=!type;
    box.replaceChildren();
    if(!type)return false;
    if(type==='g'||type==='m'){
      const people=candidates().filter(o=>o.k===type).sort(sort);
      if(people.length)box.innerHTML='<div class="grid">'+people.map(tile).join('')+'</div>';
    }else if(mode()!=='names'){
      const index=episodes();
      if(type==='events'){
        for(const e of index.byId.values())box.append(eventButton(e));
      }else for(const item of source[type]){
        const available=item.facts.filter(key=>index.fact.has(key));
        if(!available.length)continue;
        const article=el('article',null,'mnem-panel');
        article.append(el('h3',item.name),el('p',item.label+' · '+item.value));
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
    return true;
  }
  function attributes(o,full=false){
    return (source.attributes[o.id]||[]).filter(a=>{
      const r=DATA.sourceLocations[a.rid];
      return (!bookScope||bookScope===r.b)&&(full||readable(r));
    });
  }
  function eventButton(e){
    return button('Эпизод · '+e.title,event=>{
      event.currentTarget.closest('dialog')?.close();
      learning.openEpisode(e.id,readOnly());
    });
  }
  function biography(o,box){
    const events=episodes().person.get(o.id)||[];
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
    $('treeTabs').hidden=restricted();
    if(restricted()){
      root.append(el('p',settings().safe?'Родство скрыто защитой от спойлеров.':'Чтобы увидеть родство, выбери «Всё».','muted'),policy(renderParts));
      return;
    }
    const panel=el('details',null,'tree-lookup'),result=el('div');
    panel.append(el('summary','Найти родство и общие события'));
    panel.id='kinLookup';
    const people=[...L].sort(sort);
    function picker(label,value){
      const select=el('select');
      select.setAttribute('aria-label',label);
      select.add(new Option(label,''));
      for(const p of people)select.add(new Option(p.name,p.id));
      select.value=value;
      panel.append(select);
      return select;
    }
    const first=picker('Первый персонаж',selected),second=picker('Второй персонаж','');
    function update(){
      result.replaceChildren();
      if(!first.value||!second.value)return;
      if(first.value===second.value)result.append(el('p','Выбери двух разных персонажей.'));
      else result.append(kinship.render(first.value,second.value,episodes(),eventButton));
    }
    first.onchange=second.onchange=update;
    panel.append(result);
    root.append(panel);
    learning.treeExercises(root);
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
    for(const o of people)heading.append(button(o.name,e=>previewPerson(o.id,e.currentTarget)));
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
        row.append(el('span',people[i].name+' · '+values[i]));
      }
      box.append(row);
    }
    if(!restricted()){
      const connections=el('details');
      connections.append(el('summary','Родство и общие события'));
      connections.ontoggle=()=>{
        if(connections.open&&!connections.querySelector('.kinship'))
          connections.append(kinship.render(a.id,b.id,index,eventButton));
      };
      box.append(connections);
    }
    if(!labels.size)box.append(el('p','В выбранном режиме нет сведений для сравнения.','muted'));
    return box;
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
      const matches=choices.filter(p=>norm(p.name+' '+(restricted()?'':p.alias)).includes(text));
      options.replaceChildren(new Option(matches.length?'Выбери персонажа':'Совпадений нет',''));
      for(const p of matches)options.add(new Option(p.name,p.id));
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
  function mount(o,box,quick=false){
    let revealed=false;
    function draw(){
      const full=!restricted()||revealed;
      const controls=el('div',null,'learn-row');
      if(!quick)controls.append(policy(()=>show('personal')));
      else if(restricted())controls.append(el('span',visibility.querySelector('[value="'+mode()+'"]').textContent,'muted'));
      if(restricted())controls.append(button(revealed?'Снова скрыть':'Раскрыть эту карточку',()=>{
        revealed=!revealed;
        draw();
        box.querySelector('.learn-row button').focus({preventScroll:true});
      }));
      box.replaceChildren(controls);
      const attrs=attributes(o,full);
      if(!full&&mode()==='names'){
        box.append(el('p','Показано только имя.','muted'));
        return;
      }
      const role=attrs.find(a=>a.label==='Роль');
      if(full||role){
        const line=el('p',role?.value||o.role,'card-role');
        if(role){
          const ref=DATA.sourceLocations[role.rid];
          line.append(button('По тексту · '+B[ref.b]+' · § '+ref.p,()=>showRef(role.rid)));
        }
        box.append(line);
      }
      if(!quick&&mode()!=='names')box.append(manual(o));
      biography(o,box);
      if(attrs.some(a=>a!==role)){
        const list=el('dl',null,'attributes');
        for(const a of attrs){
          if(a===role)continue;
          const r=DATA.sourceLocations[a.rid];
          const value=el('dd',a.value);
          value.append(button('По тексту · '+B[r.b]+' · § '+r.p,()=>showRef(a.rid)));
          list.append(el('dt',a.label),value);
        }
        box.append(list);
      }
      if(!full){
        box.append(el('p','Сведения без подтверждения в прочитанных главах скрыты.','muted'));
        return;
      }
      if(o.refs.length&&!auditOn){
        const references=el('details');
        references.append(el('summary','Упоминания в книгах · '+o.refs.length));
        o.refs.forEach((r,i)=>{
          const label=B[r.b]+' · '+r.c+' · § '+r.p;
          references.append(button(label,()=>showRef(r.rid,o.id,i)));
        });
        box.append(references);
      }
      const extra=el('div');
      extra.innerHTML=detail(o);
      box.append(extra);
    }
    draw();
  }
  return {mount,restricted,candidates,renderEntries,matchNames,comparison,treeTools,historyOfGroup};
}
