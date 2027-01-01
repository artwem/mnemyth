'use strict';

function installSaved({el,button,load,learning,update,renderMarks,timeline,openMaterial}){
  const root=$('v-favorites');
  const sections={stars:'Избранное',history:'История',collections:'Коллекции',marks:'Закладки'};
  let view='stars',limit=24,expanded=[],query='',historyRows;
  let message;
  document.addEventListener('keydown',event=>{
    if(event.key==='Tab'&&!event.shiftKey&&message&&event.composedPath().includes(message.source)){
      event.preventDefault();
      message.querySelector('button').focus();
    }
  },true);
  function dismiss(){
    message?.remove();
    message=null;
  }
  document.addEventListener('click',event=>{
    if(message&&!event.composedPath().includes(message))dismiss();
  },true);
  window.addEventListener('popstate',dismiss);
  function notice(text,source,label,action,sourceY=0){
    dismiss();
    const bar=message=el('div',null,'saved-notice');
    const control=button(label,()=>{
      dismiss();
      source?.focus({preventScroll:true});
      action();
    });
    const close=button('×',()=>{
      dismiss();
      source?.focus({preventScroll:true});
    });
    close.setAttribute('aria-label','Закрыть уведомление');
    const status=el('span');
    status.role='status';
    bar.append(status,control,close);
    const anchor=source?.isConnected?source:null;
    bar.source=anchor;
    const dialog=anchor?.closest('dialog[open]')||document.querySelector('dialog[open]');
    (dialog||document.body).append(bar);
    if(bar.showPopover){
      bar.popover='manual';
      bar.showPopover();
    }
    const top=anchor?anchor.getBoundingClientRect().top:sourceY-scrollY;
    if(top>innerHeight/2)bar.classList.add('above');
    status.textContent=text;
    if(!anchor)control.focus({preventScroll:true});
  }
  const contains=(items,ref)=>items.some(i=>i.type===ref.type&&i.key===ref.key&&i.version===ref.version);
  function edit(ref,source,onChange){
    const resolve=learning.materialResolver();
    if(!resolve([ref]).length)return;
    const dialog=el('dialog');
    dialog.id='editCollections';
    const name=el('input');
    name.placeholder='Новая коллекция';name.maxLength=80;
    name.setAttribute('aria-label',name.placeholder);
    const list=el('div'),form=el('form'),status=el('div');
    status.role='status';
    function draw(selected){
      list.replaceChildren();
      for(const group of load('collections',[])){
        if(!resolve(group.items).length)continue;
        const active=contains(group.items,ref);
        const toggle=button((active?'✓ ':'＋ ')+group.name,()=>change(group.name,!active));
        toggle.setAttribute('aria-pressed',active);
        list.append(toggle);
        if(group.name===selected)toggle.focus({preventScroll:true});
      }
    }
    let changed=false;
    async function change(title,add,position){
      if(!title){name.focus();return}
      let removed;
      if(!await update(data=>{removed=materials.toggle(data,ref,add,title,position)}))return;
      changed=true;
      name.value='';
      draw(title);
      status.textContent=add?'Добавлено в «'+title+'»':'Убрано из «'+title+'»';
      if(removed){
        const undo=button('Отменить',()=>change(title,true,removed));
        status.append(undo);
        undo.focus();
      }
    }
    const add=el('button','Добавить','control');
    form.append(name,add);
    form.onsubmit=e=>{e.preventDefault();change(name.value.trim(),true)};
    dialog.append(el('h2','Мои коллекции'),list,form,status,
      el('p','Если убрать последний материал, коллекция исчезнет. Избранное и остальные коллекции сохранятся.','muted'),
      button('Готово',()=>dialog.close()));
    dialog.onclose=()=>{
      dialog.remove();
      source?.focus({preventScroll:true});
      if(changed)onChange?.();
    };
    document.body.append(dialog);draw();dialog.showModal();
  }
  async function toggle(ref,source,onChange){
    if(!learning.materialResolver()([ref]).length)return;
    const add=!contains(load('saved',[]),ref);
    // Removing a filtered item replaces its button and can shorten the page.
    const sourceY=add?0:source.getBoundingClientRect().top+scrollY;
    let removed;
    async function save(value){
      if(!await update(data=>{removed=materials.toggle(data,ref,value,undefined,removed)}))return false;
      onChange?.();
      return true;
    }
    if(!await save(add))return;
    if(add)notice('В избранном',source,'В коллекцию',()=>edit(ref,source,onChange));
    else if(removed)notice('Убрано из избранного. Коллекции сохранены.',source,'Отменить',()=>save(true),sourceY);
  }
  document.querySelector('header [data-tab=favorites]').addEventListener('click',()=>{
    view='stars';limit=24;query='';expanded=[];
  });
  function render(){
    const box=el('section',null,'mnem-panel');
    const back=button('← Назад',previousScreen);back.id='favoritesBack';
    const nav=el('div',null,'saved-tabs');
    for(const [key,title] of Object.entries(sections)){
      const item=button(title,()=>{
        view=key;query='';limit=24;expanded=[];render();
        root.querySelector('[aria-pressed=true]').focus({preventScroll:true});
        scrollTo(0,0);
      });
      item.dataset.saved=key;
      item.setAttribute('aria-pressed',key===view);
      nav.append(item);
    }
    const list=el('div');list.id='favList';
    const head=el('div',null,'home-line');
    head.append(back,el('h2',sections[view]));
    box.append(head,nav,list);
    root.replaceChildren(box);
    const search=el('input');
    search.type='search';search.id='savedSearch';search.value=query;
    search.placeholder='Поиск · '+sections[view];
    search.setAttribute('aria-label',search.placeholder);
    list.before(search);
    search.oninput=()=>{
      query=search.value;limit=24;
      list.replaceChildren();draw(list);
    };
    draw(list);
  }
  function draw(list){
    const match=nameSearch.matcher(query);
    const matches=item=>{
      if(item.type==='person')return Number.isFinite(nameSearch.rank(D[item.key],query));
      return match(item.title,item.people||item.versions?.flatMap(v=>v.people)||[]);
    };
    if(view==='marks'){renderMarks(matches);return}
    const resolve=learning.materialResolver();
    const reference=({type,key,version})=>version?{type,key,version}:{type,key};
    function collectionButton(item){
      const control=button('В коллекцию',()=>edit(reference(item),control,()=>{
        if(view==='collections'){
          expanded=snapshot().expanded;
          render();
          $('savedSearch').focus({preventScroll:true});
        }
      }));
      control.setAttribute('aria-label','В коллекцию · '+item.title);
      return control;
    }
    function removeButton(item){
      const remove=button('×',()=>toggle(reference(item),remove,()=>{
        render();
        const restored=[...root.querySelectorAll('[data-remove-saved]')].find(b=>b.dataset.removeSaved===remove.dataset.removeSaved);
        restored?.focus({preventScroll:true});
      }));
      remove.dataset.removeSaved=JSON.stringify(reference(item));
      remove.setAttribute('aria-label','Убрать из избранного · '+item.title);
      return remove;
    }
    function materialLink(item){
      const kind={person:'Персонаж',plot:'Сюжет',episode:'Событие',place:'Место',fact:'Деталь'};
      const link=button(kind[item.type]+' · '+item.title,()=>{
        if(item.type==='plot')switchSection('facts',{plots:true,cycle:item.key,back:true});
        else openMaterial(item,link);
      });
      const row=el('div',null,'saved-entry');
      link.className='saved-item';
      row.append(link,collectionButton(item));
      if(view==='stars')row.append(removeButton(item));
      return row;
    }
    if(view==='collections'){
      for(const group of load('collections',[])){
        const available=resolve(group.items);
        const rows=matches({title:group.name})?available:available.filter(matches);
        if(!rows.length)continue;
        const label=group.name+' · '+rows.length;
        if(!query&&rows.every(r=>r.type==='fact')){
          list.append(button(label,()=>switchSection('facts',{personal:group.name,saved:true,back:true})));
          continue;
        }
        const section=el('details',null,'fact-groups');
        section.style.overflowWrap='anywhere';
        section.append(el('summary',label),...rows.map(materialLink));
        section.open=!!query||expanded.includes(group.name);
        section.dataset.collection=group.name;
        const train=learning.practiceCollection(group.name,available);
        if(train)section.append(train);
        list.append(section);
      }
      if(!list.children.length)list.append(el('p','Нет доступных коллекций. Нажми «В коллекцию» у сохранённого материала.','muted'));
      list.append(button('Все коллекции с деталями →',learning.collections));
      return;
    }
    if(view==='history'){
      timeline.render(list,limit,()=>{limit+=24;render()},matches,historyRows);
      historyRows=null;
      return;
    }
    const all=resolve(load('saved',[]));
    const saved=all.filter(matches);
    const ids=saved.filter(r=>r.type==='person').map(r=>r.key);
    ids.sort((a,b)=>sort(D[a],D[b]));
    if(ids.length)list.append(el('h3','Персонажи'));
    for(const id of ids){
      const o=D[id],row=el('div',null,'saved-person');
      const open=button('',()=>go(id,'card'),'person-row');
      open.dataset.savedPerson=id;
      open.innerHTML=portrait(o);
      const info=el('span');
      info.append(el('b',directory.personName(o)));
      info.append(el('small',o.role));
      open.append(info);
      row.append(open);
      const tree=button('',()=>go(id,'tree'));
      tree.innerHTML=glyph(15);
      tree.title='Древо · '+o.name;
      tree.setAttribute('aria-label',tree.title);
      row.append(tree);
      const item={type:'person',key:id,title:directory.personName(o)};
      row.append(removeButton(item),collectionButton(item));
      list.append(row);
    }
    for(const item of saved)if(!['person','fact'].includes(item.type))list.append(materialLink(item));
    const facts=saved.filter(r=>r.type==='fact').reverse();
    if(facts.length)list.append(el('h3','Детали · '+facts.length));
    for(const item of facts.slice(0,limit))list.append(materialLink(item));
    if(facts.length>limit)list.append(button('Показать ещё',()=>{limit+=24;render()}));
    if(!list.children.length)list.append(el('p',query?'Ничего не найдено.':'Нет доступных записей. Нажми звезду у нужного материала.','muted'));
    const train=!query&&learning.practiceSaved(all);
    if(train)list.append(train);
  }
  function snapshot(){
    const expanded=[...root.querySelectorAll('[data-collection][open]')].map(d=>d.dataset.collection);
    return {view,limit,query,expanded,historyRows:view==='history'?timeline.snapshot():null};
  }
  return {render,toggle,edit,notice,snapshot,
    history(){query='';view='history';limit=24;switchSection('favorites')},
    restore(saved){
      view=saved.view;query=saved.query||'';historyRows=saved.historyRows;
      limit=saved.limit;expanded=saved.expanded||[];
    }};
}
