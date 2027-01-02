'use strict';
const intervals=[0,1,3,7,14,30,60,120];
function recordReview(previous,correct,help,now=Date.now(),hard=false){
  const old=previous?.stage||0;
  const early=previous?.due>now&&!previous.failed;
  const stage=!correct?Math.max(0,old-2):help||early?old:Math.min(7,old+1);
  const delay=86400000*intervals[Math.max(1,stage)];
  const due=!correct?now:early?previous.due:now+(hard?delay/2:delay);
  return {...previous,stage,due,failed:!correct,history:[...(previous?.history||[]),[now,correct,help]]};
}
function confusionPairs(review){
  return review?.confusions??(review?.confusion?[review.confusion]:[]);
}
function rememberConfusion(review,pair){
  const [correct,chosen]=pair;
  if(!correct||!chosen||correct===chosen)return;
  const others=confusionPairs(review).filter(([a,b])=>a!==correct||b!==chosen);
  if(others.length<confusionPairs(review).length){
    const repeated=review.repeatedConfusions||[];
    if(!repeated.some(([a,b])=>a===correct&&b===chosen))review.repeatedConfusions=[...repeated,pair];
  }
  review.confusions=[pair,...others];
  review.confusion=pair;
}
function frequentConfusions(items,reviews){
  const seen=new Set(),frequent=new Map();
  for(const q of items){
    const review=reviews[q.key];
    const unique=new Map(confusionPairs(review).map(pair=>[JSON.stringify(pair),pair]));
    for(const pair of unique.values()){
      const key=JSON.stringify([...pair].sort());
      if(seen.has(key)||review.repeatedConfusions?.some(([a,b])=>a===pair[0]&&b===pair[1]))frequent.set(key,pair);
      seen.add(key);
    }
  }
  return [...frequent.values()];
}
function recentResults(items,reviews,now=Date.now()){
  const days=new Map();
  let independent=0,helped=0,forgotten=0,attempts=0;
  for(const q of items)for(const [at,ok,help] of reviews[q.key]?.history||[]){
    if(at<=now-7*86400000||at>now)continue;
    if(!help)attempts++;
    if(!ok)forgotten++;
    else if(help)helped++;
    else independent++;
    const date=new Date(at).setHours(0,0,0,0);
    const day=days.get(date)||{total:0,independent:0};
    day.total++;
    if(ok&&!help)day.independent++;
    days.set(date,day);
  }
  return {independent,helped,forgotten,attempts,days};
}
function knowledge(items,reviews){
  let answered=0,correct=0,independent=0,latest=0,mastered=0;
  const weak=[];
  for(const q of items){
    const r=reviews[q.key];
    if(!r?.history.length)continue;
    answered++;
    const [,ok,help]=r.history[0];
    if(ok)correct++;
    if(ok&&!help)independent++;
    if(r.history.at(-1)[1])latest++;
    if(learningStatus(r)==='Освоен')mastered++;
    if(r.failed||r.stage===0)weak.push(q);
  }
  const percent=(n,total)=>total?100*n/total:null;
  return {total:items.length,answered,correct,independent,latest,mastered,weak,
    coverage:percent(answered,items.length),accuracy:percent(correct,answered)};
}
// A correction is another attempt, not a second scheduled review.
function correction(previous,correct,now){
  const review=recordReview(previous,correct,true,now);
  if(previous){
    review.stage=previous.stage;
    if(!correct||!previous.failed)review.due=previous.due;
  }
  return review;
}
function dailyQueue(items,reviews,limit=5,now=Date.now()){
  const groups={due:[],wrong:[],fresh:[],link:[],early:[]};
  const seen=new Set();
  for(const q of mix(items)){
    if(seen.has(q.key))continue;
    seen.add(q.key);
    const r=reviews[q.key];
    const link=q.kind==='link'||q.kind==='tree'||q.category==='family';
    const group=r?.failed?'wrong':r?r.due<=now?'due':'early':link?'link':'fresh';
    groups[group].push(q);
  }
  for(const group of [groups.due,groups.wrong,groups.early])group.sort((a,b)=>reviews[a.key].due-reviews[b.key].due);
  const motive=q=>Number(/почему|зачем|к чему|причин|последств|для чего/i.test(q.question));
  groups.fresh.sort((a,b)=>motive(b)-motive(a));
  const slots=['due','fresh','due','link','wrong','fresh','due','fresh','wrong','due'];
  const selected=[],used=new Set();
  const episodes=q=>q.episodes||[q.episode??q.key];
  const format=q=>q.kind||q.category||'choice';
  // Для сопоставлений учитываем все эпизоды. Вопросы из занятых
  // эпизодов откладываем один раз даже в непрерывном занятии.
  const priority=Object.keys(groups);
  const deferred=Object.fromEntries(priority.map(name=>[name,[]]));
  const n=Math.min(seen.size,limit);
  for(let i=0;i<n;i++){
    const slot=slots[i%slots.length];
    const group=[slot,...priority].find(name=>groups[name].length||deferred[name].length);
    const pool=groups[group],later=deferred[group],prev=selected.at(-1);
    const different=q=>!prev||format(q)!==format(prev);
    let j=0;
    while(j<pool.length){
      if(episodes(pool[j]).some(id=>used.has(id)))later.push(pool.splice(j,1)[0]);
      else if(different(pool[j]))break;
      else j++;
    }
    let q;
    if(pool.length)q=pool.splice(j<pool.length?j:0,1)[0];
    else{
      const last=episodes(prev);
      const separate=item=>!episodes(item).some(id=>last.includes(id));
      let index=later.findIndex(item=>different(item)&&separate(item));
      if(index<0)index=later.findIndex(separate);
      if(index<0)index=later.findIndex(different);
      q=later.splice(Math.max(0,index),1)[0];
    }
    for(const id of episodes(q))used.add(id);
    selected.push(q);
  }
  return selected;
}
function learningStatus(r){
  return !r?'Новый':r.failed?'Повторить':r.stage>=5?'Освоен':r.stage>=2?'Знаком':'Изучаю';
}
function mix(items){
  const a=items.slice();
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
function checkSelection(q,picked){
  if(q.kind==='list'){
    const selected=new Set(picked);
    return picked.length===q.answers.length&&q.answers.every(item=>selected.has(item));
  }
  return picked.length===q.choices.length&&picked.every((item,i)=>item===q.choices[i]);
}
function chapterKey(b,file,anchor){return [b,file.replace(/^OPS\//,''),anchor||''].join(':')}
function availableStory(item,scope,done,safe){
  return (!scope||scope===item.book)&&(!safe||item.chapters?.length>0&&item.chapters.every(c=>done.includes(c)));
}
const storyHints=Object.create(null);
function nameMask(answer){
  return answer.split(' (')[0].replace(/^(?:От|К|С|Со|На|В|Во|Для|Про|Из|У|За|О|Об|Под|По|Через|Над) /,'')
    .split(' ').map(word=>word[0]+' _'.repeat(word.length-1)).join('  ·  ');
}
function referenceCandidates(x,pool,card){
  const family=x.category==='family',person=D[x.id];
  const pairs=[card.parents,...card.alt.map(a=>a.parents),...Object.values(card.parentsByBook||{})];
  const peers=romanPeers(x.id);
  const candidates=new Map();
  for(const y of pool){
    if(y.category!==x.category||y.answer===x.answer||x.exclude?.includes(y.answer))continue;
    const other=D[y.id];
    let score=0;
    if(family){
      // Сверяем участников, а не порядок имён или доступность версии в фильтре.
      if(other.parents.includes(x.id)||pairs.some(pair=>pair.length===2&&pair.every(id=>other.parents.includes(id))))continue;
      if(other.parents.some(id=>person.parents.includes(id)))score+=4;
      if(other.group===person.group)score+=2;
    }else{
      if(peers.includes(y.id))score+=4;
      if(romanFeminine.has(x.id)===romanFeminine.has(y.id))score+=2;
    }
    if(other.k===person.k)score++;
    candidates.set(y.answer,Math.max(score,candidates.get(y.answer)||0));
  }
  return candidates;
}
function legacyBank(){
  const pool=quizPool();
  const cards=new Map(DATA.people.map(o=>[o.id,o]));
  return pool.map(x=>{
    const candidates=referenceCandidates(x,pool,cards.get(x.id));
    const wrong=mix([...candidates]).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([answer])=>answer);
    const key=x.key||x.category+':'+x.id+':'+x.answer;
    const family=x.category==='family';
    const hints=family
      ?D[x.id].parents.map((id,i)=>(i?'Другой родитель':'Один из родителей')+' — '+parentHints[id]+'.')
      :(bookScope==='k'&&kunRomanHints[x.id])||romanHints[x.id];
    return {...x,key,hints,mask:family?null:nameMask(x.answer),people:[x.id],episode:x.id,episodes:[x.id,x.category+':'+x.answer],topic:({family:'Родство',roman:'Римские имена'})[x.category],
      choices:[x.answer,...wrong],why:x.fact};
  });
}
function makePilot(chapters,rows,extra,previous=[]){
  const facts=[],questions=[];
  for(const row of rows.trim().split('\n')){
    const [meta,title,fact,question,...choices]=row.split('|');
    const [id,chapter,p,group,level,...people]=meta.split(' ');
    const [book,f,anchor,c]=chapters[chapter];
    const ref={b:book,f,anchor,p:+p,path:[c],c};
    const item={key:id,book,ref,chapters:[chapterKey(book,f,anchor)],people,title,fact,episode:chapter+group,topic:topics[group]};
    facts.push(item);
    questions.push({...item,key:id.startsWith('old:')?id:'q-'+id,source:id,question,choices,why:fact,level:+level});
  }
  // Сопоставления могут ссылаться на старые карточки без повторной выдачи их в каталоге.
  const byKey=new Map(facts.map(f=>[f.key,f]));
  for(const block of previous)for(const fact of block.facts)byKey.set(fact.key,fact);
  for(const row of extra.trim().split('\n')){
    const [meta,question,...parts]=row.split('|');
    const [id,kind,level,...ids]=meta.split(' ');
    const sources=ids.map(k=>byKey.get(k)),first=sources[0];
    const why=parts.pop();
    const q={...first,key:id,source:first.key,kind,level:+level,question,why,
      refs:sources.map(x=>x.ref),episodes:[...new Set(sources.map(x=>x.episode))],
      chapters:[...new Set(sources.flatMap(x=>x.chapters))],people:[...new Set(sources.flatMap(x=>x.people))]};
    if(kind==='hint')q.hints=parts.splice(0,2);
    if(kind==='match'){q.labels=parts.map(p=>p.split('~')[0]);q.choices=parts.map(p=>p.split('~')[1])}
    else q.choices=parts;
    if(kind==='link')q.topic='Связи между мифами';
    if(sources.some(x=>x.book!==first.book))q.book='all';
    questions.push(q);
  }
  return {facts,questions};
}
function backupChanges(data){
  const check=ok=>{if(!ok)throw Error('Неверные данные')};
  const strings=a=>Array.isArray(a)&&a.every(x=>typeof x==='string');
  const obj=o=>o&&typeof o==='object'&&!Array.isArray(o);
  const book=key=>typeof key==='string'&&Object.hasOwn(B,key);
  const position=p=>obj(p)&&book(p.b)&&typeof p.file==='string'&&p.file.trim().length>0
    &&typeof p.anchor==='string'&&Number.isSafeInteger(p.p)&&p.p>0
    &&(p.offset===undefined||Number.isFinite(p.offset)&&p.offset>=0&&p.offset<=1)
    &&(!Object.hasOwn(p,'chapter')||typeof p.chapter==='string');
  const {version,favorites,positions,bookmarks,learning,font,links,theme,bookScope}=data;
  check([1,2,3,4].includes(version)&&strings(favorites)&&obj(positions)&&Object.entries(positions).every(([k,p])=>position(p)&&p.b===k));
  check(Array.isArray(bookmarks)&&bookmarks.every(p=>position(p)&&typeof p.label==='string'));
  if(version===1)return {favorites,positions,bookmarks};
  check(Number.isFinite(font)&&font>=15&&font<=30&&typeof links==='boolean'&&[null,'light','dark'].includes(theme));
  check(bookScope===''||book(bookScope));
  if(learning!==null){
    check(learning?.intro===undefined||typeof learning.intro==='boolean');
    check(obj(learning)&&strings(learning.done)&&strings(learning.seen)&&strings(learning.stars)&&typeof learning.safe==='boolean'&&obj(learning.reviews));
    if(learning.factViews!==undefined){
      check(obj(learning.factViews));
      for(const view of Object.values(learning.factViews)){
        check(obj(view)&&Number.isSafeInteger(view.at)&&view.at>=0&&Number.isSafeInteger(view.count)&&view.count>0);
      }
    }
    for(const r of Object.values(learning.reviews)){
      check(obj(r)&&Number.isInteger(r.stage)&&r.stage>=0&&r.stage<=7&&Number.isFinite(r.due)&&typeof r.failed==='boolean');
      const pair=p=>strings(p)&&p.length===2;
      if(r.confusion!==undefined)check(pair(r.confusion));
      if(r.confusions!==undefined)check(Array.isArray(r.confusions)&&r.confusions.every(pair));
      if(r.repeatedConfusions!==undefined)check(Array.isArray(r.repeatedConfusions)&&r.repeatedConfusions.every(pair));
      check(Array.isArray(r.history)&&r.history.every(h=>Array.isArray(h)&&Number.isFinite(h[0])&&typeof h[1]==='boolean'&&typeof h[2]==='boolean'));
    }
  }
  const result={favorites,positions,bookmarks,learning,font,links,theme,bookScope};
  if(version>=3){
    const {collections,lastBook}=data;
    check(lastBook===''||book(lastBook));
    check(Array.isArray(collections)&&collections.every(c=>obj(c)&&typeof c.name==='string'&&
      c.name.trim()===c.name&&c.name.length>0&&c.name.length<=80&&strings(c.facts)&&
      new Set(c.facts).size===c.facts.length));
    check(new Set(collections.map(c=>c.name)).size===collections.length);
    Object.assign(result,{collections:version===3?collections.map(({name,facts})=>({name,facts})):collections,lastBook});
  }
  if(version===4){
    const {saved,local,practice:r}=data;
    check(materials.valid(data)&&obj(local)&&userStorage.validLocal(local));
    Object.assign(result,{saved,local,practice:null});
    if(r===null)return result;
    const natural=n=>Number.isSafeInteger(n)&&n>=0;
    const bool=v=>typeof v==='boolean';
    const text=v=>typeof v==='string';
    check(obj(r)&&natural(r.token)&&r.token<Number.MAX_SAFE_INTEGER/2&&text(r.key)&&!!r.key&&(r.scope===''||book(r.scope)));
    check(strings(r.queue)&&strings(r.wrong)&&strings(r.order)&&strings(r.picked)&&
      (r.selection===null||strings(r.selection))&&natural(r.hint)&&r.free===false&&
      ['recall','self','choices'].includes(r.view)&&bool(r.retry)&&bool(r.hard)&&bool(r.guessed));
    check(Array.isArray(r.mistakes)&&r.mistakes.every(m=>Array.isArray(m)&&m.length===2&&text(m[0])&&strings(m[1])));
    check(Array.isArray(r.answers)&&r.answers.every(a=>obj(a)&&text(a.key)&&bool(a.ok)&&bool(a.hard)&&bool(a.help)));
    check(r.n===r.answers.length&&r.score===r.answers.filter(a=>a.ok).length);
    const answered=r.answers.map(a=>a.key);
    const keys=[...answered,...r.queue];
    if(r.result===null){check(r.at===null);keys.push(r.key)}
    else check(bool(r.result)&&answered.at(-1)===r.key&&r.answers.at(-1).ok===r.result&&natural(r.at));
    check(new Set(keys).size===keys.length&&keys.every(Boolean)&&
      r.wrong.every(k=>answered.includes(k))&&r.mistakes.every(([k])=>answered.includes(k)));
    // Validate in the saved edition, independently of the importing page's filters.
    const people=peopleForBook(r.scope);
    const byId=new Map(people.map(p=>[p.id,p.name]));
    const pool=quizPool(people,r.scope,ids=>ids.map(id=>byId.get(id)).join(' и '));
    const bank=new Map([...catalog.questions,...kinship.questions()]
      .filter(q=>!r.scope||!q.book||r.scope===q.book).map(q=>[q.key,q]));
    for(const q of pool)bank.set(q.key||q.category+':'+q.id+':'+q.answer,q);
    check(keys.every(k=>bank.has(k)));
    const question=bank.get(r.key);
    const choices=question.choices||pool.filter(q=>q.category===question.category).map(q=>q.answer);
    const {order,picked}=familyRoundLabels(r,bank);
    check(order.includes(question.choices?.[0]??question.answer)&&order.every(v=>choices.includes(v))&&
      picked.every(v=>order.includes(v))&&new Set(order).size===order.length&&
      (!question.choices||r.order.length===choices.length));
    for(const a of r.answers)check(learning?.reviews[a.key]?.history.length);
    if(r.result!==null)check(learning.reviews[r.key].history.some(([at,ok])=>at===r.at&&ok===r.result));
    if(r.previous!=null)backupChanges({...data,version:2,learning:{...learning,reviews:{previous:r.previous}}});
    const settings=r.settings;
    check(obj(settings)&&strings(settings.excluded)&&[5,10,20,'all'].includes(settings.limit)&&
      ['Все','Только новые','Ошибки','Пора повторить'].includes(settings.mode)&&
      [settings.level,settings.topic,settings.format].every(text));
    let focus=settings.focus;
    if(focus!==null){
      check(obj(focus)&&text(focus.key)&&text(focus.label));
      if(focus.key==='tasks'){
        check(strings(focus.value));
        focus={...focus,value:new Set(focus.value)};
      }else check(text(focus.value));
    }
    result.practice={...r,order,picked,selection:r.selection&&new Set(r.selection),settings:{...settings,focus,
      limit:settings.limit==='all'?Infinity:settings.limit,excluded:new Set(settings.excluded)}};
  }
  return result;
}
