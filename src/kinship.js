'use strict';

const kinship=(()=>{
  // Walk only towards parents. A shared child does not prove common ancestry.
  function ancestors(start,people){
    const paths=new Map([[start,[start]]]);
    for(const [id,path] of paths){
      for(const parent of people.get(id).parents){
        if(!people.has(parent)||paths.has(parent))continue;
        paths.set(parent,[...path,parent]);
      }
    }
    return paths;
  }
  function path(people,a,b){
    if(!people.has(a)||!people.has(b)||a===b)return null;
    const left=ancestors(a,people),right=ancestors(b,people);
    let best=null;
    for(const [ancestor,up] of left){
      const other=right.get(ancestor);
      if(!other)continue;
      const ids=up.concat(other.slice(0,-1).reverse());
      if(!best||ids.length<best.ids.length)best={ids,up:up.length-1,down:other.length-1};
    }
    return best;
  }
  const versions=new Map();
  function graph(book){
    if(!versions.has(book))versions.set(book,new Map(peopleForBook(book).map(p=>[p.id,p])));
    return versions.get(book);
  }
  function explain({ids,up,down}){
    if(!up||!down)return (ids.length===2?'Родитель и ребёнок':'Прямое родство')+' · '+D[ids[up]].name+' — '+(ids.length===2?'родитель':'предок');
    const label=up===1&&down===1?'Братья или сёстры. ':
      up===2&&down===2?'Двоюродные братья или сёстры. ':'';
    return label+'Общий предок — '+D[ids[up]].name+'.';
  }
  function render(a,b,index,openEvent){
    const box=document.createElement('section');
    box.className='kinship';
    function line(tag,text){
      const element=document.createElement(tag);
      element.textContent=text;
      box.append(element);
      return element;
    }
    line('h3','Родство');
    const routes=new Map();
    for(const book of bookScope?[bookScope]:Object.keys(B)){
      const found=path(graph(book),a,b);
      if(!found)continue;
      const key=JSON.stringify(found);
      if(!routes.has(key))routes.set(key,{...found,books:[]});
      routes.get(key).books.push(B[book]);
    }
    if(!routes.size)line('p','В пределах одной книги общего предка найти не удалось.');
    for(const route of routes.values()){
      line('h4',route.books.join(' · '));
      line('p',explain(route));
      const list=line('ol','');
      route.ids.forEach((id,i)=>{
        const item=document.createElement('li');
        if(i)item.append(i<=route.up?'К родителю → ':'К ребёнку → ');
        const link=document.createElement('button');
        link.type='button';
        link.className='control';
        link.dataset.person=id;
        link.dataset.act='tree';
        link.textContent=D[id].name;
        item.append(link);
        list.append(item);
      });
    }
    line('h3','Общие события');
    let count=0;
    for(const e of index.person.get(a)||[]){
      const shared=e.versions.filter(v=>v.people.includes(a)&&v.people.includes(b));
      if(!shared.length)continue;
      count++;
      box.append(openEvent(e));
      for(const version of shared){
        line('p',B[version.book]+' · '+version.summary);
        for(const r of version.relations){
          if([a,b].includes(r.subject)&&[a,b].includes(r.object))
            line('p',D[r.subject].name+' → '+D[r.object].name+' · '+r.text);
        }
      }
    }
    if(!count)line('p','Совместных эпизодов в доступных версиях пока нет.');
    return box;
  }
  // Generations relative to the selected group. Leave cycles unnumbered.
  function generations(members){
    const waiting=new Set(members.map(o=>o.id)),rows=[];
    while(waiting.size){
      const next=members.filter(o=>waiting.has(o.id)&&!o.parents.some(id=>waiting.has(id)));
      if(!next.length)break;
      rows.push(next);
      for(const o of next)waiting.delete(o.id);
    }
    return rows;
  }
  function questions(){
    const {key,child,knownParent,distractors,versions,question}=DATA.tree;
    return versions.map(({book,rid,answer})=>{
      const ref=DATA.sourceLocations[rid],people=graph(book);
      const name=id=>people.get(id).name.split(' (')[0];
      const choices=[answer,...distractors].map(name);
      return {key:key+':'+book,kind:'tree',book,ref,
        chapters:[chapterKey(book,ref.f,ref.anchor)],people:[child,knownParent,answer],
        episode:key,level:2,topic:'Восстановить древо',question:'«'+B[book]+'». '+question,
        child:name(child),known:name(knownParent),choices,
        why:'«'+B[book]+'» · '+name(child)+'. Родители — '+name(knownParent)+' и '+name(answer)+'.'};
    });
  }
  return {path,graph,render,generations,questions};
})();
