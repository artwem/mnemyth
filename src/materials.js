'use strict';

// Keep established fact and person keys readable by the existing controls.
// Never resolve IDs against the current book or access policy during a write.
const materials=(()=>{
  const identity=({type,key,version})=>JSON.stringify([type,key,version]);
  function reference(item){
    if(!item||typeof item!=='object')return false;
    const {type,key,version}=item;
    return ['person','fact','episode','plot','place'].includes(type)&&
      typeof key==='string'&&!!key.trim()&&
      (version===undefined||type==='episode'&&typeof version==='string'&&!!version.trim())&&
      Object.keys(item).every(k=>['type','key','version'].includes(k));
  }
  function keys(items,type){
    return items.filter(item=>item.type===type).map(item=>item.key);
  }
  function validList(items,people,facts){
    if(!Array.isArray(items)||!items.every(reference)||new Set(items.map(identity)).size!==items.length)return false;
    const same=(type,list)=>{
      const actual=keys(items,type);
      return Array.isArray(list)&&actual.length===list.length&&actual.every((id,i)=>id===list[i]);
    };
    return (people===null||same('person',people))&&same('fact',facts);
  }
  function valid(data){
    return validList(data.saved,data.favorites,data.learning?.stars||[])&&
      Array.isArray(data.collections)&&data.collections.every(c=>c&&validList(c.items,null,c.facts));
  }
  function sync(data){
    const refs=(type,list)=>list.map(key=>({type,key}));
    if(!validList(data.saved,data.favorites,data.learning?.stars||[])){
      data.favorites=[...new Set(data.favorites)];
      if(data.learning)data.learning.stars=[...new Set(data.learning.stars)];
      data.saved=[...refs('person',data.favorites),...refs('fact',data.learning?.stars||[]),
        ...(data.saved||[]).filter(r=>r.type!=='person'&&r.type!=='fact')];
    }
    for(const c of data.collections??=[]){
      if(!validList(c.items,null,c.facts)){
        c.facts=[...new Set(c.facts)];
        c.items=[...refs('fact',c.facts),...(c.items||[]).filter(r=>r.type!=='fact')];
      }
    }
    return data;
  }
  function toggle(data,item,add,name,position){
    if(!reference(item))throw Error('Неверная ссылка');
    const collection=name!==undefined;
    let group;
    if(collection){
      if(typeof name!=='string'||!name.trim()||name.trim()!==name||name.length>80)throw Error('Неверное имя');
      group=data.collections.find(c=>c.name===name);
      if(!group){
        if(!add)return;
        group={name,items:[],facts:[]};
        data.collections.splice(position?.group??data.collections.length,0,group);
      }
    }
    const list=collection?group.items:data.saved;
    const index=list.findIndex(r=>identity(r)===identity(item));
    // Undo inserts just this reference into the latest profile, preserving other edits.
    const removed=!add&&index>=0?{index,group:data.collections.indexOf(group)}:null;
    if(add&&index<0)list.splice(position?.index??list.length,0,{...item});
    if(!add&&index>=0)list.splice(index,1);
    if(collection){
      group.facts=keys(list,'fact');
      if(!list.length)data.collections.splice(data.collections.indexOf(group),1);
    }else if(item.type==='person')data.favorites=keys(list,'person');
    else if(item.type==='fact'){
      data.learning??={stars:[],done:[],seen:[],reviews:{},safe:false};
      data.learning.stars=keys(list,'fact');
    }
    return removed;
  }
  return {migrate:sync,sync,valid,toggle};
})();
if(typeof window!=='undefined')window.materials=materials;
if(typeof module!=='undefined')module.exports=materials;
