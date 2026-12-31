'use strict';

function installSaved({el,button,load,learning,setFavorite,renderMarks,backupPanel,timeline,openMaterial}){
  const root=$('v-favorites');
  const sections={stars:'Избранное',history:'История',collections:'Коллекции',marks:'Закладки'};
  let view='stars',limit=24,expanded=[];
  document.querySelector('header [data-tab=favorites]').addEventListener('click',()=>{
    view='stars';limit=24;
  });
  function render(){
    const box=el('section',null,'mnem-panel');
    const back=button('← Назад',previousScreen);back.id='favoritesBack';
    const nav=el('div',null,'saved-tabs');
    for(const [key,title] of Object.entries(sections)){
      const item=button(title,()=>{
        view=key;limit=24;expanded=[];render();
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
    root.replaceChildren(box,backupPanel('backup'));
    if(view==='marks'){renderMarks();return}
    const resolve=learning.materialResolver();
    function materialLink(item){
      const kind={person:'Персонаж',plot:'Сюжет',episode:'Событие',place:'Место',fact:'Деталь'};
      const link=button(kind[item.type]+' · '+item.title,()=>{
        if(item.type==='plot')switchSection('facts',{plots:true,cycle:item.key,back:true});
        else openMaterial(item,link);
      });
      return link;
    }
    if(view==='collections'){
      for(const group of load('collections',[])){
        const rows=resolve(group.items);
        if(!rows.length)continue;
        const label=group.name+' · '+rows.length;
        if(rows.every(r=>r.type==='fact')){
          list.append(button(label,()=>switchSection('facts',{personal:group.name,saved:true,back:true})));
          continue;
        }
        const section=el('details',null,'fact-groups');
        section.style.overflowWrap='anywhere';
        section.append(el('summary',label),...rows.map(materialLink));
        section.open=expanded.includes(group.name);
        section.dataset.collection=group.name;
        const train=learning.practiceCollection(group.name,rows);
        if(train)section.append(train);
        list.append(section);
      }
      if(!list.children.length)list.append(el('p','Нет доступных личных коллекций. В разделе «Истории» нажми «В коллекцию» у нужного факта.','muted'));
      if(!directory.restricted())list.append(button('Все коллекции →',learning.collections));
      return;
    }
    if(view==='history'){
      const rows=timeline();
      for(const item of rows.slice(0,limit)){
        const link=button(item.title,()=>openMaterial(item,link));
        if(item.type==='person'){
          const row=el('div',null,'saved-person');
          link.dataset.savedPerson=item.key;
          link.className='person-row';
          link.innerHTML=portrait(D[item.key]);
          link.append(el('b',item.title));
          row.append(link);
          list.append(row);
        }else list.append(link);
      }
      if(rows.length>limit)list.append(button('Показать ещё',()=>{limit+=24;render()}));
      if(!rows.length)list.append(el('p','Нет доступных просмотров.','muted'));
      return;
    }
    const saved=resolve(load('saved',[]));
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
      if(!directory.restricted())info.append(el('small',o.role));
      open.append(info);
      row.append(open);
      if(!directory.restricted()){
        const tree=button('',()=>go(id,'tree'));
        tree.innerHTML=glyph(15);
        tree.title='Древо · '+o.name;
        tree.setAttribute('aria-label',tree.title);
        row.append(tree);
      }
      const remove=button('×',async()=>{if(await setFavorite(id,false))render()});
      remove.setAttribute('aria-label','Убрать из избранного · '+directory.personName(o));
      row.append(remove);
      list.append(row);
    }
    for(const item of saved)if(!['person','fact'].includes(item.type))list.append(materialLink(item));
    const facts=saved.filter(r=>r.type==='fact').reverse();
    if(facts.length)list.append(el('h3','Факты · '+facts.length));
    for(const {key,title} of facts.slice(0,limit)){
      list.append(button(title,()=>switchSection('facts',{single:key,saved:true,back:true})));
    }
    if(facts.length>limit)list.append(button('Показать ещё',()=>{limit+=24;render()}));
    if(!list.children.length)list.append(el('p','Нет доступных записей. Нажми звезду в карточке или у факта.','muted'));
  }
  return {render,history(){view='history';limit=24;switchSection('favorites')},
    snapshot:()=>({view,limit,expanded:[...root.querySelectorAll('[data-collection][open]')].map(d=>d.dataset.collection)}),
    restore(saved){view=saved.view;limit=saved.limit;expanded=saved.expanded||[]}};
}
