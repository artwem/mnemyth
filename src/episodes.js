'use strict';

// Resolve the editorial keys once. A version is the boundary for all story links.
function createEpisodes(records,catalog,stories={cycles:[]}){
  const facts=new Map(catalog.facts.map(f=>[f.key,f]));
  const questions=new Map(catalog.questions.map(q=>[q.key,q]));
  const episodes=records.map(record=>{
    const versions=record.versions.map(v=>{
      const items=v.facts.map(key=>facts.get(key));
      const local=new Map(items.map(item=>[item.key,item]));
      const relations=(v.relations||[]).map(r=>{
        const ref={...local.get(r.source).ref,p:r.p};
        local.set(r.id,{ref});
        return {...r,ref};
      });
      const links=(v.links||[]).map(link=>{
        if(!local.has(link.source)||!local.has(link.target))throw Error('Связь вне версии '+v.id);
        return {...link,refs:[local.get(link.source).ref,local.get(link.target).ref]};
      });
      const people=[...new Set([...v.people,...relations.flatMap(r=>[r.subject,r.object])])];
      return {...v,people,items,relations,links};
    });
    return {...record,versions};
  });
  function select(book,done,safe){
    const read=new Set(done);
    const allowed=item=>(!book||item.book===book)&&
      (!safe||item.chapters?.length>0&&item.chapters.every(key=>key&&read.has(key)));
    const byId=new Map(),fact=new Map(),question=new Map(),person=new Map(),cycle=new Map();
    function index(map,key,episode){
      if(!map.has(key))map.set(key,[]);
      map.get(key).push(episode);
    }
    for(const record of episodes){
      const versions=record.versions.filter(v=>v.items.every(allowed));
      if(!versions.length)continue;
      const keys=new Set(versions.flatMap(v=>v.facts));
      const taskSources=new Map(record.questions.filter(q=>q.sources.every(key=>keys.has(key)))
        .map(q=>[q.key,q.sources]));
      const tasks=[...taskSources.keys()].map(key=>questions.get(key)).filter(allowed);
      const people=[...new Set(versions.flatMap(v=>v.people))];
      const episode={id:record.id,title:record.title,cycles:record.cycles,versions,people,tasks,taskSources};
      if(versions.length>1&&versions.length===record.versions.length)episode.difference=record.difference;
      byId.set(record.id,episode);
      for(const key of keys)index(fact,key,episode);
      for(const q of tasks)index(question,q.key,episode);
      for(const id of people)index(person,id,episode);
      for(const id of record.cycles)index(cycle,id,episode);
    }
    const timelines=[],transitions=new Map();
    for(const story of stories.cycles){
      const nodes=new Map();
      for(const episode of cycle.get(story.id)||[]){
        for(const version of episode.versions)nodes.set(version.id,{episode,version});
      }
      const branches=[];
      for(const steps of story.branches){
        const branch=[];
        let previous;
        for(const step of steps){
          const current=nodes.get(step.version);
          // Never bridge a gap left by a hidden chapter.
          if(!current){previous=null;continue}
          if(previous){
            const edge={from:previous,to:current,kind:step.kind,reason:step.reason};
            for(const node of [previous,current]){
              const id=node.version.id;
              if(!transitions.has(id))transitions.set(id,[]);
              transitions.get(id).push(edge);
            }
          }
          branch.push({...current,gap:!previous&&branch.length>0,period:previous||step===steps[0]?step.period:''});
          previous=current;
        }
        if(branch.length)branches.push(branch);
      }
      if(branches.length)timelines.push({id:story.id,title:story.title,era:story.era,branches});
    }
    return {byId,fact,question,person,cycle,timelines,transitions};
  }
  return {select};
}
if(typeof module!=='undefined')module.exports=createEpisodes;
