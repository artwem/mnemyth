'use strict';

function installHistory({el,button,load,resolve,openMaterial}){
  const local=userStorage.local;
  function get(key){
    try{return local.getItem(key)}catch{return null}
  }
  const enabled=()=>get('mnem-history-enabled')!=='0';
  function read(key){
    try{
      const data=JSON.parse(get(key));
      if(Array.isArray(data))return data;
    }catch{}
    return [];
  }
  const people=()=>read('mnem-recent').filter(key=>typeof key==='string');
  const dated=key=>read(key).filter(v=>typeof v?.key==='string'&&Number.isFinite(v.at));
  const visits=()=>dated('mnem-visits');
  // Older profiles derive fact history from training. Detach it on the first edit
  // or pause, so clearing history never writes to seen or factViews.
  function facts(){
    if(get('mnem-history-facts')!==null)return dated('mnem-history-facts');
    const state=load('learning',{});
    return [...(state.seen||[])].reverse().map(key=>({key,at:state.factViews?.[key]?.at||0}));
  }
  function write(changes){
    const previous=[];
    try{
      for(const [key,value] of Object.entries(changes)){
        const before=local.getItem(key);
        local.setItem(key,JSON.stringify(value));
        previous.push([key,before]);
      }
      return true;
    }catch{
      for(const [key,value] of previous.reverse()){
        if(value===null)local.removeItem(key);
        else local.setItem(key,value);
      }
      return false;
    }
  }
  function renderRecent(){
    const visible=enabled()&&!directory.restricted()?people().filter(id=>D[id]):[];
    $('recent').hidden=!visible.length;
    $('recentList').innerHTML=chips(visible);
  }
  window.trackVisit=(type,key,version='')=>{
    if(!enabled())return;
    const at=Date.now();
    if(type==='fact'){
      if(get('mnem-history-facts')!==null)
        write({'mnem-history-facts':[{key,at},...facts().filter(f=>f.key!==key)]});
      return;
    }
    const changes={'mnem-visits':[{type,key,version,at},...visits().filter(v=>v.type!==type||v.key!==key)].slice(0,60)};
    if(type==='person')changes['mnem-recent']=[key,...people().filter(id=>id!==key)].slice(0,12);
    write(changes);
    if(type==='person')renderRecent();
  };
  window.trackRecent=id=>{if(D[id])window.trackVisit('person',id)};

  function entries(){
    const list=visits(),recent=people();
    const seen=new Set(list.filter(v=>v.type==='person').map(v=>v.key));
    return [...list,...recent.filter(key=>!seen.has(key)).map(key=>({type:'person',key,at:0})),
      ...facts().map(({key,at})=>({type:'fact',key,at}))].sort((a,b)=>b.at-a.at);
  }
  const identity=({type,key})=>JSON.stringify([type,key]);
  let snapshot=[];
  function render(list,limit,more,matches=()=>true,prior){
    let visitsNow=entries();
    if(prior){
      // A return should keep the selected row in place, even after a new visit.
      const current=new Set(visitsNow.map(identity));
      visitsNow=prior.filter(item=>current.has(identity(item)));
    }
    const rows=resolve(visitsNow).filter(matches);
    snapshot=rows.map(({type,key,version,at})=>({type,key,version,at}));
    const controls=el('div',null,'learn-row');
    const error=el('p');error.role='alert';error.hidden=true;
    function apply(changes){
      if(!write(changes)){
        error.hidden=false;
        error.textContent='Не удалось сохранить историю. Проверьте свободное место.';
        return false;
      }
      renderRecent();
      if(list.isConnected){
        list.replaceChildren();
        render(list,limit,more,matches);
      }
      return true;
    }
    const toggle=button(enabled()?'Отключить историю':'Включить историю',()=>{
      const changes={'mnem-history-enabled':enabled()?0:1};
      if(get('mnem-history-facts')===null)changes['mnem-history-facts']=facts();
      if(apply(changes))$('historyToggle').focus();
    });
    toggle.id='historyToggle';
    const clear=button('Очистить историю',()=>{
      if(!confirm('Очистить историю просмотров по всем книгам, включая скрытые записи? Избранное, коллекции и знания сохранятся.'))return;
      if(apply({'mnem-history-facts':[],'mnem-visits':[],'mnem-recent':[]}))$('historyToggle').focus();
    });
    clear.id='historyClear';
    controls.append(toggle,clear);
    list.append(controls,error);
    if(!enabled())list.append(el('p','Новые просмотры не записываются. Прежние записи остаются здесь.','muted'));
    if(!rows.length)list.append(el('p','Нет доступных просмотров.','muted'));
    const day=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'});
    let previous;
    for(const item of rows.slice(0,limit)){
      const date=item.at&&Number.isFinite(new Date(item.at).getTime())?day.format(item.at):'Без даты';
      if(previous!==date)list.append(el('h3',date));
      previous=date;
      const person=item.type==='person';
      const row=el('div',null,person?'saved-person':'mnem-row');
      const link=button(item.title,()=>openMaterial(item,link));
      link.id='visit-'+item.type+'-'+encodeURIComponent(item.key);
      link.dataset.historyType=item.type;
      if(person){
        link.dataset.savedPerson=item.key;
        link.className='person-row';
        link.innerHTML=portrait(D[item.key]);
        link.append(el('b',item.title));
      }
      const remove=button('×',()=>{
        const changes={},restore={};
        function omit(key,values,keep){
          const index=values.findIndex(v=>!keep(v));
          if(index<0)return;
          restore[key]=()=>{
            const current=read(key);
            if(current.every(keep))current.splice(index,0,values[index]);
            return current;
          };
          changes[key]=values.filter(keep);
        }
        if(person)omit('mnem-recent',people(),key=>key!==item.key);
        if(item.type==='fact')omit('mnem-history-facts',facts(),f=>f.key!==item.key);
        else omit('mnem-visits',visits(),v=>identity(v)!==identity(item));
        if(!apply(changes))return;
        window.savedNavigation.notice('Запись удалена из истории',null,'Отменить',()=>{
          const before=Object.fromEntries(Object.entries(restore).map(([key,get])=>[key,get()]));
          if(apply(before))$(link.id)?.focus();
        });
      });
      remove.setAttribute('aria-label','Удалить из истории · '+item.title);
      row.append(link,remove);
      list.append(row);
    }
    if(rows.length>limit)list.append(button('Показать ещё',more));
  }
  return {render,renderRecent,rows:()=>enabled()?resolve(entries()):[],snapshot:()=>snapshot};
}
