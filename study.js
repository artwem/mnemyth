'use strict';
function createStudy({el,button,load,storedRound,updateProfile,openRef,preview}){
  const empty=()=>({done:[],stars:[],seen:[],reviews:{},safe:false});
  let state=load('learning',empty());
  // Apply only this action to the latest snapshot, including other tabs' reviews.
  function persist(change,quiet=false){
    return updateProfile(data=>change(data.learning??=empty()),quiet);
  }
  const chapterQuestions=[...catalog.questions,...kinship.questions()];
  const factByRef=new Map(catalog.facts.map(f=>[f.ref,f]));
  const study=$('v-study'),feed=$('v-facts');
  let scope=null,bank=[],facts=[],filters={plots:true},round=null,stats=false,mode='Все',limit=5,level='',topic='',focus=null,readerOrigin=null;
  let helpSeen=false;
  try{helpSeen=!!userStorage.local.getItem('mnem-help-seen')}catch{}
  let free=false,format='';
  const excluded=new Set();
  function resetPractice(){
    mode='Все';topic=level=format='';focus=null;excluded.clear();
  }
  const namesOnly=()=>$('visibility').value==='names';
  const readOnly=()=>state.safe||$('visibility').value==='read';
  const visible=x=>!namesOnly()&&availableStory(x,bookScope,state.done,readOnly());
  const accessLabel=()=>namesOnly()?'Изменить режим сведений':'Отметить главы';
  function changeAccess(){
    if(namesOnly())return $('bookContext').click();
    openChapterSettings();
  }
  const accessAction=()=>button(accessLabel(),changeAccess);
  const has=(q,k)=>q.chapters?.includes(k);
  const mastered=q=>learningStatus(state.reviews[q.key])==='Освоен';
  const count=qs=>qs.filter(mastered).length+' из '+qs.length;
  const levels=['Все уровни','Лёгкий','Средний','Сложный','Эксперт'];
  const heading=t=>el('h2',t);
  const note=t=>el('p',t,'muted');
  const row=(...children)=>{const box=el('div',null,'learn-row');box.append(...children);return box};
  const action=(t,f)=>button(t,f,'control primary');
  function resetStorySelection(){
    const section=['gallery','plots','collections'].find(key=>filters[key]);
    filters=section?{[section]:true}:{};
  }
  function choose(label,items,value,fn){
    const select=el('select');select.setAttribute('aria-label',label);
    for(const [key,name] of items)select.add(new Option(name,key,false,String(key)===String(value)));
    select.onchange=()=>fn(select.value);return select;
  }
  function refresh(){
    if(scope===bookScope)return;
    currentEpisodes=null;
    resetStorySelection();
    scope=bookScope;round=null;resetPractice();stats=false;readerOrigin=null;
    $('studyReturn')?.remove();
    const old=legacyBank();
    bank=[...chapterQuestions,...old].filter(q=>!scope||!q.book||scope===q.book);
    facts=catalog.facts.filter(x=>!scope||x.book===scope);
    facts.sort((a,b)=>Number(state.seen.includes(a.key))-Number(state.seen.includes(b.key)));
  }
  function safety(){
    if(namesOnly())return button('Только знакомство',openProtection);
    const b=button('Без спойлеров · '+(state.safe?'вкл':'выкл'),()=>persist(next=>{next.safe=!next.safe;delete next.intro}));
    b.setAttribute('aria-pressed',state.safe);
    return b;
  }
  function roundLength(){
    return choose('Длина раунда',[[5,'5 вопросов'],[10,'10 вопросов'],[20,'20 вопросов'],[Infinity,'Непрерывно']],limit,v=>{
      limit=+v;
      if(tab==='study'&&!round)redrawSetup();
      if(tab==='home')show('home');
    });
  }
  function links(x,precise=false){
    const out=row();
    const people=x.category==='family'?[x.id,...D[x.id].parents]:x.people;
    for(const id of people)if(D[id])out.append(button(D[id].name,e=>preview(id,e.currentTarget),'control quick-person'));
    const refs=x.refs||[x.ref].filter(Boolean);
    const samePlace=(a,b)=>a.b===b.b&&a.f===b.f&&a.anchor===b.anchor&&(!precise||a.p===b.p);
    for(const ref of refs.filter((r,i)=>refs.findIndex(v=>samePlace(v,r))===i))out.append(button(
      (precise?edition(ref.b)+' · '+ref.c+' · § '+ref.p:'Книга · '+ref.c)+' ↗',()=>{
      openRef(ref,tab==='study'?'К вопросу':'К фактам');
    }));
    return out;
  }
  function rememberReader(){
    if(tab==='library'&&!$('reader').hidden)readerOrigin={y:scrollY};
  }
  function returnToReader(box){
    if(!readerOrigin)return;
    box.prepend(button('← К тексту',()=>{
      const {y}=readerOrigin;readerOrigin=null;
      show('library');$('reader').hidden=false;scrollTo(0,y);saveScreen();
    }));
  }
  function startSubset(key,value,label){
    if(!replaceRound('Завершить текущий раунд и выбрать другую тренировку?'))return;
    rememberReader();
    resetPractice();
    if(key==='topic')topic=value;
    else focus={key,value,label};
    round=null;stats=false;switchSection('study');
  }
  function subset(q,f){
    if(!f)return true;
    if(f.key==='person')return q.people.includes(f.value);
    if(f.key==='chapter')return has(q,f.value);
    return q[f.key]===f.value;
  }
  function openFacts(f={}){
    rememberReader();
    if(tab==='facts'&&(f.deck||f.collections||f.back))f.parents=(filters.parents||0)+1;
    switchSection('facts',f);
  }
  // History contains only transient controls. Never replay a selection across access changes.
  let accessRevision=0;
  const navigation={
    select(next){refresh();filters={depth,...next}},
    snapshot(){
      return {filters,accessRevision,expanded:[...feed.querySelectorAll('details')].map(d=>d.open)};
    },
    restore(saved){this.select(saved.accessRevision===accessRevision?saved.filters:{plots:true})},
    expand(saved){
      if(saved.accessRevision===accessRevision)
        feed.querySelectorAll('details').forEach((d,i)=>d.open=!!saved.expanded[i]);
    }
  };
  const parallels=new Map();
  for(const [kun,fry,subject] of catalog.parallels){
    parallels.set(kun,{key:fry,subject});
    parallels.set(fry,{key:kun,subject});
  }
  const edition=book=>book==='k'?'Кун':'Фрай · «'+B[book]+'»';
  const episodes=createEpisodes(DATA.episodes,catalog,DATA.stories);
  let currentEpisodes;
  function episodeIndex(){
    return currentEpisodes??=episodes.select(bookScope,state.done,readOnly());
  }
  function episodeButtons(type,key){
    return (episodeIndex()[type].get(key)||[]).map(e=>
      button('Эпизод · '+e.title,()=>openEpisode(e.id)));
  }
  function storyTasks(versions,index){
    const keys=new Set(versions.flatMap(v=>v.facts));
    const tasks=new Map();
    for(const version of versions){
      const episode=index.fact.get(version.facts[0]).find(e=>e.versions.includes(version));
      for(const q of episode.tasks){
        if(visible(q)&&episode.taskSources.get(q.key).every(key=>keys.has(key)))tasks.set(q.key,q);
      }
    }
    return tasks;
  }
  // Resolve only within the current policy. Never cache titles or task lists in the profile.
  function materialResolver(){
    refresh();
    let people,details,atlas;
    function resolve({type,key,version}){
      if(type==='person'){
        people??=new Map(directory.candidates().map(p=>[p.id,p]));
        if(people.has(key))return {title:directory.personName(people.get(key))};
      }else if(namesOnly())return;
      else if(type==='fact'){
        details??=new Map(facts.filter(visible).map(f=>[f.key,f]));
        const f=details.get(key);
        if(f)return {title:B[f.book]+' · '+f.title};
      }else if(type==='episode'){
        const e=episodeIndex().byId.get(key);
        const versions=e?.versions.filter(v=>!version||v.id===version);
        if(versions?.length)return {title:e.title+(version?' · '+edition(versions[0].book):''),versions};
      }else if(type==='plot'){
        const story=episodeIndex().timelines.find(t=>t.id===key);
        if(story)return {title:story.title,versions:story.branches.flatMap(b=>b.map(n=>n.version))};
      }else if(type==='place'&&!directory.restricted()){
        atlas??=Atlas.select(bookScope?[bookScope]:undefined);
        const mentions=atlas.card(key)?.mentions;
        if(mentions?.length)return {title:key,versions:mentions.flatMap(m=>
          episodeIndex().byId.get(m.episode)?.versions.filter(v=>v.id===m.version&&v.book===m.book)||[])};
      }
    }
    return items=>items.flatMap(item=>{
      const current=resolve(item);
      return current?[{...item,...current}]:[];
    });
  }
  function relatedQuestions(rows){
    const people=new Set(),details=new Set(),versions=new Set();
    for(const row of rows){
      if(row.type==='person')people.add(row.key);
      if(row.type==='fact')details.add(row.key);
      for(const v of row.versions||[])versions.add(v);
    }
    const tasks=versions.size&&storyTasks([...versions],episodeIndex());
    return q=>details.has(q.source)||q.refs?.some(ref=>details.has(factByRef.get(ref)?.key))||
      q.people.some(id=>people.has(id))||tasks&&tasks.has(q.key);
  }
  function practiceCollection(name,rows){
    if(bank.filter(visible).some(relatedQuestions(rows)))
      return action('Тренироваться по коллекции',()=>startSubset('collection',name,name));
  }
  function practiceSaved(rows){
    if(bank.filter(visible).some(relatedQuestions(rows)))
      return action('Повторить избранное',()=>startSubset('saved','favorites','Избранные материалы'));
  }
  function practice(container,versions,index,title){
    const tasks=storyTasks(versions,index);
    if(!tasks.size)return;
    const panel=el('details',null,'story-practice');
    panel.append(el('summary','Проверить себя'),
      button('Все вопросы · '+tasks.size,()=>startSubset('tasks',new Set(tasks.keys()),title)));
    for(const q of tasks.values()){
      const link=button(q.question,()=>launchQuestion(q.key));
      link.dataset.task=q.key;
      panel.append(row(link));
    }
    container.append(panel);
  }
  const episodeDialog=el('dialog',null,'person-sheet episode');
  episodeDialog.setAttribute('aria-labelledby','episodeTitle');
  episodeDialog.oncancel=e=>{e.preventDefault();previousScreen()};
  document.body.append(episodeDialog);
  let currentEpisode;
  function episodeState(){
    return episodeDialog.open?currentEpisode():null;
  }
  function restoreEpisode(saved){
    if(saved)openEpisode(saved.id,saved.readChaptersOnly,saved.versionId,saved.trail,saved);
  }
  function openEpisode(id,readChaptersOnly=false,versionId='',trail=[],position=null){
    refresh();
    if(namesOnly())return;
    readChaptersOnly||=readOnly();
    const index=readChaptersOnly?episodes.select(bookScope,state.done,true):episodeIndex();
    const episode=index.byId.get(id);
    if(!episode)return;
    const versions=episode.versions.filter(v=>!versionId||v.id===versionId);
    if(!versions.length)return;
    if(!position)window.trackVisit('episode',id,versionId);
    function snapshot(){
      return {id,versionId,focus:focusState(document.activeElement),top:episodeDialog.scrollTop,
        expanded:[...episodeDialog.querySelectorAll('details')].map(d=>d.open)};
    }
    function resume(saved,history){
      openEpisode(saved.id,readChaptersOnly,saved.versionId,history,saved);
      restoreFocus(saved.focus);
    }
    const bar=el('div',null,'sheet-bar'),body=el('div',null,'sheet-content');
    const title=heading(episode.title);
    title.id='episodeTitle';
    const close=button('×',previousScreen);
    close.setAttribute('aria-label','Закрыть эпизод');
    if(trail.length){
      const back=button('←',()=>resume(trail.at(-1),trail.slice(0,-1)));
      back.setAttribute('aria-label','Назад к эпизоду');
      bar.append(back);
    }
    bar.append(title,close);
    episodeDialog.replaceChildren(bar,body);
    episodeDialog.dataset.episode=id;
    if(versions.length>1)body.append(window.materialStar({type:'episode',key:id},
      {title:'Всё событие',label:'В избранное · всё событие'}));
    body.insertAdjacentHTML('beforeend',episodeArt(episode,true));
    currentEpisode=()=>({...snapshot(),readChaptersOnly,trail});
    function source(ref){
      const b=button('§ '+ref.p+' ↗',()=>openRef(ref,'К эпизоду'));
      b.setAttribute('aria-label',edition(ref.b)+' · '+ref.c+' · абзац '+ref.p);
      return b;
    }
    if(!versionId&&episode.difference)body.append(note('Различие версий · '+episode.difference));
    const labels={cause:'Прямая причина',order:'Порядок событий',influence:'Влияние'};
    const evidence={direct:'По тексту',inference:'Вывод',alternative:'Другой вариант',tradition:'Общая традиция'};
    for(const v of versions){
      const section=el('section');
      section.dataset.version=v.id;
      const star=window.materialStar({type:'episode',key:id,version:v.id},
        {label:'В избранное · '+edition(v.book)});
      section.append(row(el('h3',edition(v.book)),star),el('p',v.summary),row(...v.people.filter(key=>D[key]).map(key=>
        button(D[key].name,e=>{
          preview(key,e.currentTarget);
        }))));
      for(const link of v.links){
        section.append(el('strong',labels[link.kind]),el('p',link.text),
          row(note(evidence[link.basis]),...link.refs.filter((r,i,refs)=>!i||r.p!==refs[0].p||r.f!==refs[0].f).map(source)));
      }
      for(const r of v.relations){
        section.append(row(el('span',D[r.subject].name+' → '+D[r.object].name+' · '+r.text),source(r.ref)));
      }
      for(const edge of index.transitions.get(v.id)||[]){
        const forward=edge.from.version===v;
        const target=forward?edge.to:edge.from;
        const jump=button((forward?'Далее → ':'Ранее · ')+target.episode.title,()=>{
          openEpisode(target.episode.id,readChaptersOnly,target.version.id,[...trail,snapshot()]);
        });
        jump.dataset.next=target.version.id;
        section.append(el('h4',labels[edge.kind]),el('p',edge.reason),jump);
      }
      const details=el('details');
      details.append(el('summary','Детали и источники · '+v.items.length));
      for(const f of v.items)details.append(row(button(f.title,()=>openFacts({single:f.key,back:true})),source(f.ref)));
      section.append(details);
      if(!readChaptersOnly)atlasPlaces(section,{version:v});
      body.append(section);
    }
    for(const item of [...DATA.directory.objects,...DATA.directory.places]){
      const facts=versions.flatMap(v=>v.items.filter(f=>item.facts.includes(f.key)));
      if(!facts.length)continue;
      const article=el('article',null,'mnem-panel');
      article.append(el('h3',item.name));
      article.insertAdjacentHTML('beforeend',artwork(item));
      article.append(el('p',item.label+' · '+item.value));
      for(const f of facts)article.append(row(note(edition(f.book)),source(f.ref)));
      body.append(article);
    }
    practice(body,versions,index,episode.title);
    if(position)body.querySelectorAll('details').forEach((d,i)=>d.open=position.expanded[i]);
    if(!episodeDialog.open)openLayer(episodeDialog);
    close.focus({preventScroll:true});
    episodeDialog.scrollTop=position?.top||0;
  }
  const progress=()=>storyProgress(bank,state,visible);
  async function recordView(article){
    const mark=article.querySelector('.mark-view');
    if(mark.disabled||!article.isConnected||tab!=='facts')return;
    mark.disabled=true;
    const key=article.dataset.fact,at=Date.now();
    const saved=await persist(next=>{
      const fact=facts.find(f=>f.key===key);
      if(!fact||!availableStory(fact,bookScope,next.done,next.safe))throw Error('Глава недоступна');
      if(!next.seen.includes(key))next.seen.push(key);
      const views=next.factViews??={};
      views[key]={at,count:(views[key]?.count||0)+1};
    });
    if(!saved){mark.disabled=false;return}
    window.trackVisit('fact',key);
    mark.textContent='Просмотр учтён';
    article.querySelector('.story-status').textContent=progress().info(key).status;
    return true;
  }
  function favoriteButton(x,withTitle=false,onChange){
    return window.materialStar({type:'fact',key:x.key},{
      title:withTitle?x.title:'',label:'В избранное · '+x.title,onChange
    });
  }
  function card(x,info,refreshList){
    const article=el('article',null,'mnem-panel learn-card');
    const star=favoriteButton(x,false,()=>{if(filters.status==='star')refreshList?.()});
    const collect=button('В коллекцию',()=>window.savedNavigation.edit({type:'fact',key:x.key},collect,()=>{
      if(tab==='facts'&&filters.personal)showFeed();
    }));
    article.append(row(el('small',edition(x.book)+' · '+x.topic),star,collect),heading(x.title));
    const status=el('span',info.status,'story-status');
    const mark=button('Отметить просмотр',async()=>{
      if(await recordView(article)&&article.isConnected&&filters.status==='fresh')refreshList?.();
    },'control mark-view');
    const text=el('p',x.fact,'story-text');
    if(x.fact.split(/\s+/).length>120){
      const more=el('details');more.append(el('summary','Читать разбор'),text);article.append(more);
    }else article.append(text);
    article.append(row(status,mark));
    article.append(links(x),...episodeButtons('fact',x.key));
    const pair=parallels.get(x.key);
    const other=pair&&facts.find(y=>y.key===pair.key&&visible(y));
    if(other){
      const comparison=el('details',null,'fact-comparison');
      comparison.append(el('summary','Сравнить с версией '+(other.book==='k'?'Куна':'Фрая')),
        note(edition(other.book)),el('strong',pair.subject),el('p',other.fact),links(other));
      article.append(comparison);
    }
    const related=relatedStories(x,facts.filter(y=>y!==other&&visible(y)),episodeIndex(),DATA.stories.sets);
    if(related.length){
      const more=el('details');more.append(el('summary','Связанные истории'));
      for(const {fact,reason} of related)more.append(button(fact.title+' · '+reason,()=>{
        openFacts({single:fact.key,back:true});
      }));
      article.append(more);
    }
    article.dataset.fact=x.key;return article;
  }
  let watcher;
  function startDeck(title,items){
    openFacts({title,deck:items.slice(0,5).map(x=>x.key),at:0});
  }
  function surprise(items,first){
    const pool=mix(items.filter(x=>x.key!==first?.key));
    const seen=new Set(state.seen);
    pool.sort((a,b)=>Number(seen.has(a.key))-Number(seen.has(b.key)));
    if(first)pool.unshift(first);
    startDeck('Удивить меня',pool);
  }
  function showDeck(){
    const available=new Map(facts.filter(visible).map(f=>[f.key,f]));
    const out=el('div',null,'fact-list');
    const back=button('← Вернуться',previousScreen);
    feed.append(out);
    function draw(){
      watcher?.stop();
      out.replaceChildren();
      const {deck,at,title}=filters;
      if(at>=deck.length){
        out.append(heading('Подборка завершена'),back);
        return;
      }
      const x=available.get(deck[at]);
      if(!x){out.append(note('Эта история недоступна.'),back);return}
      const article=card(x,progress().info(x.key));
      function turn(delta){
        filters.at+=delta;draw();scrollTo(0,0);
        back.focus({preventScroll:true});
      }
      const advance=action(at+1===deck.length?'Завершить подборку':'Следующая история →',()=>turn(1));
      out.append(row(back,note(title+' · '+(at+1)+' из '+deck.length)),article,advance);
      let start;
      article.ontouchstart=e=>{
        const t=e.touches[0];
        start=e.touches.length===1&&t.clientX>24&&t.clientX<innerWidth-24?t:null;
      };
      article.ontouchend=e=>{
        const t=e.changedTouches[0];
        if(!start||Math.abs(t.clientY-start.clientY)>50)return;
        const dx=t.clientX-start.clientX;
        if(dx<-70&&at+1<deck.length)turn(1);
        if(dx>70&&at>0)turn(-1);
      };
      if(at)out.append(button('← Предыдущая история',()=>turn(-1)));
      watcher=watchStories(feed,recordView);
      watcher.add(article);
    }
    draw();
  }
  function showFeed(){
    refresh();watcher?.stop();
    const tabs=row();
    tabs.classList.add('story-navigation');
    const plots=!!(filters.plots||filters.gallery);
    for(const [title,value] of [['Сюжеты',true],['Детали',false]]){
      const nav=button(title,()=>openFacts(value?{plots:true}:{}));
      nav.setAttribute('aria-pressed',String(value===plots));
      tabs.append(nav);
    }
    feed.replaceChildren(tabs);
    if(namesOnly()){
      feed.append(note('Истории скрыты в режиме «Только знакомство».'),accessAction());
      return;
    }
    if(readOnly()&&!facts.some(visible))feed.append(accessAction());
    if(plots){
      showStoryCatalog({feed,filters,el,button,row,note,choose,edition,openEpisode,openFacts,atlasPlaces,practice,safe:readOnly(),index:episodeIndex()});
      if(!filters.picture)feed.querySelector('.story-views').append(safety());
      return;
    }
    if(filters.deck){showDeck();return}
    showDetails();
  }
  function showDetails(){
    const available=facts.filter(visible);
    const search=el('input');search.type='search';search.placeholder='Поиск по фактам';search.value=filters.search||'';
    search.setAttribute('aria-label',search.placeholder);
    const out=el('div',null,filters.collections?'collection-list':'fact-list');
    const themes=[...new Set(available.map(x=>x.topic))];
    const topicChoice=choose('Темы',[['','Все темы'],...themes.map(t=>[t,t])],filters.topic||'',v=>{
      filters.topic=v;redraw();
    });
    const status=choose('Показывать',[['','Все'],['fresh','Новые'],['star','Избранные']],filters.status||'',v=>{
      filters.status=v;redraw();
    });
    const groups=el('details',null,'fact-groups'),menu=el('div',null,'collection-list');
    groups.append(el('summary','Подборки'),menu);
    const random=button('Удивить меня');
    if(filters.back||filters.collections)feed.append(button('← Вернуться',previousScreen));
    if(filters.collections)feed.append(heading('Мои коллекции'));
    if(!filters.single){
      const controls=el('div',null,'fact-controls');
      controls.append(search,row(topicChoice,status));
      if(!filters.collections){
        const actions=row(random,button('Мои коллекции',()=>openFacts({collections:true})));
        actions.classList.add('story-details');
        controls.append(actions);
        if(!filters.personal&&!filters.pilotOnly&&!filters.focus)controls.append(row(groups,safety()));
      }
      feed.append(controls);
    }
    feed.append(out);

    const topicTitles={'Устройство мира':'Как устроен Космос','Хитрости':'Как перехитрить судьбу','Вмешательство богов':'Когда вмешиваются боги','Чудесные вещи':'Вещи с секретом','Цена решения':'Цена одного решения','Знаки и обычаи':'От жребия до знамения','Семейные тайны':'О чём молчат близкие'};
    function redraw(){
      filters.shown=0;
      draw();
    }
    function draw(actionsOnly=false){
      if(!actionsOnly){watcher?.stop();out.replaceChildren()}
      const stats=progress(),query=norm(search.value);
      const personal=load('collections',[]);
      const group=personal.find(c=>c.name===filters.personal);
      const list=available.filter(x=>
        (!filters.pilotOnly||pilot.facts.includes(x))&&subset(x,filters.focus)&&
        (!filters.topic||x.topic===filters.topic)&&
        (filters.status!=='star'||state.stars.includes(x.key))&&
        (filters.status!=='fresh'||stats.info(x.key).status==='Новый')&&
        (!filters.single||x.key===filters.single)&&
        (!filters.personal||group?.facts.includes(x.key))&&
        (!query||norm([x.title,x.fact,...x.people.map(i=>D[i]?.name)].join(' ')).includes(query)));
      const openGroup=selection=>openFacts({topic:filters.topic,status:filters.status,search:search.value,...selection,back:true});
      const filtered=query||filters.topic||filters.status;
      function emptyResults(){
        out.append(note('Совпадений нет.'),button('Сбросить фильтры',()=>{
          filters.topic=filters.status=filters.search='';
          search.value=topicChoice.value=status.value='';
          redraw();search.focus();
        }));
      }
      if(filters.collections){
        for(const group of personal){
          const n=list.filter(x=>group.facts.includes(x.key)).length;
          if(n)out.append(button('Моя · '+group.name+' · '+n,()=>openGroup({personal:group.name})));
        }
        if(!out.children.length){
          if(filtered)emptyResults();
          else out.append(note('Нет доступных коллекций. Открой деталь и нажми «В коллекцию», чтобы создать первую коллекцию.'),
            button('К деталям',()=>openFacts()));
        }
        return;
      }
      random.disabled=!list.length;
      random.onclick=()=>surprise(list);
      if(groups.isConnected){
        menu.replaceChildren();
        const byKey=new Map(list.map(f=>[f.key,f]));
        for(const {title,keys} of DATA.stories.sets){
          const items=keys.map(k=>byKey.get(k)).filter(Boolean);
          if(items.length)menu.append(button(title+' · '+items.length,()=>startDeck(title,items)));
        }
        const nPilot=list.filter(x=>pilot.facts.includes(x)).length;
        if(nPilot)menu.append(button('Одиссей и Тесей · '+nPilot,()=>openGroup({pilotOnly:true})));
        for(const [value,title] of Object.entries(topicTitles)){
          const n=list.filter(x=>x.topic===value).length;
          if(n)menu.append(button(title+' · '+n,()=>openGroup({topic:value})));
        }
        groups.hidden=!menu.children.length;
      }
      // Automatic reading marks must not move the text under the reader.
      if(actionsOnly)return;
      if(!list.length){
        if(filtered)emptyResults();
        else out.append(note(!available.length?'Нет доступных историй. Проверь книгу и отметки глав.':'Здесь пока нет историй.'));
        return;
      }
      const label=filters.personal||filters.focus?.label||topicTitles[filters.topic];
      if(label||filtered||filters.pilotOnly)out.append(note((label||'Историй')+' · '+list.length));
      if(group){
        const train=practiceCollection(group.name,materialResolver()(group.items));
        if(train)out.append(train);
      }
      watcher=watchStories(feed,async article=>{
        if(await recordView(article)&&article.isConnected&&filters.status==='fresh')draw(true);
      });
      let i=0;
      function page(){
        const end=Math.min(i===0?(filters.shown||12):i+12,list.length);
        for(;i<end;i++){
          const node=card(list[i],stats.info(list[i].key),draw);
          out.append(node);watcher.add(node);
        }
        if(i<list.length){const more=button('Показать ещё',()=>{more.remove();filters.shown=i+12;page()});out.append(more)}
        else if(filters.topic)out.append(action('Проверить себя',()=>startSubset('topic',filters.topic,filters.topic)));
      }
      page();
    }
    returnToReader(feed);
    if(filters.question)feed.prepend(button('← К вопросу',()=>switchSection('study')));
    search.oninput=()=>{filters.search=search.value;redraw()};draw();
  }
  // Store question keys so restored rounds resolve against the current bank.
  function snapshot(r){
    const {q,queue,wrong,mistakes,saving,pending,detailsOpen,...fields}=r;
    return {...fields,scope,settings:{focus,mode,limit,level,topic,format,excluded},
      key:q.key,retry:!!q.retry,queue:queue.map(item=>item.key),
      wrong:wrong.map(item=>item.key),
      mistakes:[...mistakes].map(([key,item])=>[key,item.picked])};
  }
  function recover(){
    const saved=storedRound();
    if(!saved||saved.scope!==scope||namesOnly())return;
    const questions=new Map(bank.map(q=>[q.key,q]));
    const keys=[saved.key,...saved.queue,...saved.answers.map(a=>a.key)];
    if(!keys.every(key=>questions.has(key)&&visible(questions.get(key))))return;
    const {key,retry,queue,wrong,mistakes,...fields}=structuredClone(saved);
    if(retry)for(const answer of fields.answers)answer.help=true;
    const get=key=>retry?{...questions.get(key),retry:true}:questions.get(key);
    return {...fields,reinforcement:retry,q:get(key),queue:queue.map(get),
      wrong:wrong.map(key=>({...get(key),retry:true})),
      mistakes:new Map(mistakes.map(([key,picked])=>[key,{q:get(key),picked}]))};
  }
  function resume(r){
    ({focus,mode,limit,level,topic,format}=r.settings);
    excluded.clear();
    for(const kind of r.settings.excluded)excluded.add(kind);
    free=false;round=r;
    render();scrollTo(0,0);
  }
  // Match the exact revision inside the same read/write transaction as the review.
  async function commit(r,change,finish=false){
    if(r.free)return true;
    let token,stale=false;
    const ok=await updateProfile((data,row)=>{
      if(row.practice?.token!==r.token){
        stale=true;
        return;
      }
      change?.(data.learning??=empty());
      if(finish)delete row.practice;
      else {
        token=row.revision+1;
        row.practice={...snapshot(r),token};
      }
    },true);
    if(stale&&ok){
      if(round===r){
        round=null;render();
        study.prepend(note('Занятие изменено в другой вкладке. Открой сохранённый результат.'));
      }
      return false;
    }
    if(ok)r.token=token;
    return ok;
  }
  async function checkpoint(finish=false){
    const r=round;
    if(r.free){
      if(finish)round=null;
      render();return;
    }
    if(!finish)render();
    r.saving=true;
    study.inert=true;
    const saved=await commit(r,null,finish||!r.q);
    study.inert=false;
    r.saving=false;
    if(round!==r)return;
    if(!saved){
      const error=note('Не удалось сохранить занятие. Проверь доступ к хранилищу.');
      error.role='alert';
      study.replaceChildren(error,action('Повторить запись',()=>checkpoint(finish)),
        button('Выйти без сохранения',()=>{round=null;render()}));
      return;
    }
    if(finish){round=null;render()}
  }
  function start(list,max=limit,selection=null,token=storedRound()?.token??null){
    if(!list.length)return;
    const queue=dailyQueue(list,state.reviews,max);
    if(selection)for(const q of queue)selection.add(q.key);
    round={queue,selection,free,reinforcement:!!queue[0].retry,answers:[],score:0,n:0,wrong:[],mistakes:new Map(),token:token??undefined};
    advance();
  }
  function advance(){
    const q=round.queue.shift();
    delete round.pending;
    Object.assign(round,{q,order:q?mix(q.choices):[],picked:[],excluded:null,hint:0,result:null,view:"recall",guessed:false,hard:false,previous:null,at:null,detailsOpen:false});
    checkpoint();scrollTo(0,0);
  }
  function recheckRound(){
    if([round.q,...round.queue,...round.wrong,...Array.from(round.mistakes.values(),item=>item.q)]
      .some(q=>q&&!visible(q)))round=null;
  }
  function sync(latest,policyChanged=false){
    latest??=empty();
    const policy=policyChanged||latest.safe!==state.safe||!!latest.intro!==!!state.intro;
    const changed=policy||latest.done.length!==state.done.length||
      latest.done.some((key,i)=>key!==state.done[i]);
    if(policy||changed&&readOnly()){
      resetStorySelection();
      accessRevision++;
    }
    if(policy){
      resetPractice();round=null;
    }
    state=latest;
    if(changed){
      if(readOnly()){
        focus=null;
        if(round?.answers.length){
          const allowed=new Set(bank.filter(visible).map(q=>q.key));
          if(round.answers.some(a=>!allowed.has(a.key)))round=null;
        }
      }
      if(topic&&!bank.some(q=>q.topic===topic&&visible(q)))topic='';
      currentEpisodes=null;
      episodeDialog.close();
      if(!policyChanged&&['study','stats','facts','home','favorites','personal','parts','overview','kin','great','sources'].includes(tab))show(tab);
      if($('options').open)renderSettings();
      readerUpdate?.();
      progressUpdate?.();
    }
  }
  async function guessed(){
    const r=round,q=r.q;
    if(r.saving||r.guessed||!r.result)return;
    r.saving=true;
    render();
    let stale=false;
    const saved=await commit(r,next=>{
      const current=next.reviews[q.key];
      // A newer answer in another tab must never be replaced.
      if(current?.history.length!==(r.previous?.history.length||0)+1||current.history.at(-1)[0]!==r.at){
        stale=true;
        return;
      }
      next.reviews[q.key]=recordReview(r.previous,true,true,r.at,r.hard);
      r.guessed=true;
      r.answers.at(-1).help=true;
    });
    r.saving=false;
    if(r!==round||q!==r.q)return;
    r.guessed=saved&&!stale;
    if(!r.guessed)r.answers.at(-1).help=r.hint>0||r.view==='choices';
    render();
    if(!saved)study.append(note('Не удалось записать исправление. Нажми «Я угадал» ещё раз.'));
    if(stale)study.append(note('Уже сохранён более новый ответ. Оценка не изменена.'));
  }
  async function answer(ok,hard=false){
    const r=round,q=r.q;
    if(r.result!==null||r.saving)return;
    r.saving=true;
    r.hard=hard;r.at??=Date.now();
    for(const button of study.querySelectorAll('button'))button.disabled=true;
    const before={...r};
    r.answers=[...r.answers,{key:q.key,ok,hard,help:!!q.retry||r.hint>0||r.view==='choices'}];
    delete r.pending;
    r.result=ok;r.n++;if(ok)r.score++;
    if(!ok){
      if(!r.mistakes.has(q.key))r.mistakes=new Map(r.mistakes).set(q.key,{q,picked:r.picked});
      if(!q.retry)r.wrong=[...r.wrong,{...q,retry:true}];
    }
    const saved=r.free||await commit(r,next=>{
      if(!availableStory(q,bookScope,next.done,next.safe||readOnly()))throw Error('Глава недоступна');
      r.previous=next.reviews[q.key];
      const review=q.retry?correction(r.previous,ok,r.at):
        recordReview(r.previous,ok,r.hint>0||r.view==='choices',r.at,r.hard);
      if(!ok&&r.view==='choices'){
        const pair=[q.choices[0],r.picked[0]].map(name=>{
          const matches=L.filter(p=>p.name===name);
          return matches.length===1?matches[0].id:null;
        });
        rememberConfusion(review,pair);
      }
      next.reviews[q.key]=review;
    });
    if(round!==r||q!==r.q)return;
    if(!saved)Object.assign(r,before,{pending:ok});
    r.saving=false;
    scrollTo(0,0);
    render();
  }
  const canCompare=pair=>!state.safe&&!directory.restricted()&&pair?.every(id=>Object.hasOwn(D,id))&&pair[0]!==pair[1];
  function comparePair(pair,parent=study){
    if(!canCompare(pair))return;
    const [a,b]=pair.map(id=>D[id]);
    const box=el('details');
    box.append(el('summary','Сравнить · '+a.name+' и '+b.name));
    box.append(directory.comparison(a,b));
    parent.append(box);
  }
  const training=createTrainingView({el,button,note});
  $('studyLabel').parentElement.addEventListener('click',()=>{stats=false});
  function resumeLabel(){
    if(!round)return '';
    if(!round.q)return 'Итоги тренировки';
    return 'Продолжить тренировку · '+training.position(round);
  }
  function showHints(r,q){
    const interactive=['order','match','list'].includes(q.kind);
    const hints=q.hints;
    for(const hint of hints.slice(0,r.hint))study.append(note(hint));
    if(q.mask&&r.hint>hints.length)study.append(note(q.mask));
    if(r.result!==null||r.view!=='recall')return;
    if(!interactive)study.append(note('Вспомни ответ, затем сверь себя.'),
      action('Показать ответ',()=>{r.view='self';checkpoint()}));
    if(r.hint<hints.length||q.mask&&r.hint===hints.length){
      const label=!r.hint?'Подсказка':r.hint<hints.length?'Ещё подсказка':'Первая буква и длина';
      study.append(button(label,()=>{r.hint++;checkpoint()}));
    }else if(q.kind==='list'&&r.hint===1){
      study.append(button('Исключить неверный вариант',()=>{
        r.excluded=r.order.find(v=>!q.answers.includes(v));
        r.picked=r.picked.filter(v=>v!==r.excluded);
        r.hint++;
        checkpoint();
      }));
    }else if(interactive&&r.hint===1){
      study.append(button(q.labels?'Соединить первую пару':'Поставить первое событие',()=>{
        const first=q.choices[0];
        const index=r.picked.indexOf(first);
        if(q.labels&&index>=0){
          // При перестановке не сдвигаем ответы у остальных пар.
          r.picked[index]=r.picked[0];
          r.picked[0]=first;
        }else r.picked=[first,...r.picked.filter(v=>v!==first)];
        r.hint++;
        checkpoint();
      }));
    }

  }
  function play(){
    const r=round,q=r.q,exit=button('Завершить',()=>{checkpoint(true);scrollTo(0,0)});
    if(r.free)study.append(note('Без оценки · результаты не записываются.'));
    if(!q){
      const helped=r.answers.filter(a=>a.ok&&a.help).length;
      study.append(heading('Верно · '+r.score+' из '+r.n),
        breakdown(r.score-helped,helped,r.n-r.score),exit);
      if(r.wrong.length)study.append(action('Повторить ошибки · '+r.wrong.length,()=>start(r.wrong,Infinity)),
        note('Закрепление по желанию. Ступень не повысится.'));
      if(r.reinforcement)
        study.append(note('При закреплении верный ответ учитывается как ответ с помощью.'));
      if(r.selection){
        const more=selectedQuestions(bank.filter(visible)).filter(q=>!r.selection.has(q.key));
        if(more.length)study.append(action('Ещё '+Math.min(5,more.length),()=>start(more,5,r.selection)));
        else study.append(note('Все вопросы из этого набора пройдены. Чтобы выбрать заново, нажми «Завершить».'));
      }
      training.review(study,[...r.mistakes.values()].filter(item=>visible(item.q)));
      return;
    }
    const list=q.kind==='list',multi=['match','order'].includes(q.kind),done=r.result!==null;
    const pause=button('Отложить',()=>switchPrimary('home'));
    const leave=button('Выйти',()=>{round=null;render();scrollTo(0,0)});
    leave.disabled=exit.disabled=r.pending!==undefined||r.saving;
    pause.disabled=!!r.saving;
    study.append(row(note((B[q.book]||q.topic)+' · '+levels[q.level]+' · '+training.position(r)),pause,leave,exit),
      training.progress(r),heading(q.question));
    if(q.kind==='tree'){
      const diagram=el('figure',null,'tree-question');
      const revealed=done||r.view==='self';
      const missing=el('strong',revealed?q.choices[0]:'?',revealed?'restored':'missing');
      if(!revealed)missing.setAttribute('aria-label','Пропущенный родитель');
      diagram.append(el('figcaption','Родители'),el('span',q.known),missing,el('b',q.child));
      study.append(diagram);
    }
    if(q.retry)study.append(note('Повтор ошибки · без повышения ступени'));
    if(r.pending!==undefined){
      const error=note('Ответ не сохранён. Проверьте свободное место и доступ к хранилищу.');
      error.role='alert';
      study.append(error,action('Повторить запись',()=>answer(r.pending,r.hard)));
      error.scrollIntoView({block:'center'});
      return;
    }
    if(r.saving){study.append(note('Сохраняю ответ…'));exit.disabled=true;return}
    if(done){
      study.append(heading(r.result?'Верно':'Стоит повторить'));
      study.append(el('strong',training.answerText(q),'recall-answer'),el('p',q.why),
        action(r.queue.length?'Дальше →':'Итоги',advance));
      if(r.result&&!r.free&&!q.retry){
        if(!r.guessed)study.append(button('Я угадал',guessed));
        if(r.hint&&!r.guessed&&r.view!=='choices')study.append(note('Вспомнил с подсказкой. Ступень сохранена.'));
        else if(r.guessed||r.hint||r.view==='choices')study.append(note('Ступень не повышена.'));
        else if(r.previous?.due>r.at)study.append(note('Досрочный ответ. Срок повторения сохранён.'));
        else if(r.hard)study.append(note('До повторения — половина обычного интервала.'));
      }
      const person=q.people.find(id=>D[id]&&portraitIndex.has(id));
      if(person&&!directory.restricted()&&!state.safe){
        const art=el('figure',null,'review-art');
        art.innerHTML=portrait(D[person]);
        art.append(el('figcaption',D[person].name));
        study.append(art);
      }
      const details=el('details',null,'review-links');
      details.append(el('summary','Источники и подробности'));
      details.open=!!r.detailsOpen;
      details.ontoggle=()=>{if(details.isConnected)r.detailsOpen=details.open};
      if(r.picked.length)details.append(note('Твой ответ · '+r.picked.join(' → ')));
      if(list)for(const value of q.answers){
        if(!r.picked.includes(value))details.append(note(value+' · пропущено'));
      }
      if(!r.free)comparePair(state.reviews[q.key]?.confusion,details);
      details.append(links(q,true),...episodeButtons('question',q.key));
      if(q.source){
        const related=[...new Set(q.refs||[q.ref])].map(ref=>factByRef.get(ref)).filter(f=>f&&visible(f));
        details.append(note('В избранное'),row(...related.map(f=>favoriteButton(f,true))));
        details.append(button('Связанный факт',()=>openFacts({single:q.source,question:true})));
      }
      study.append(details);
      return;
    }
    if(!r.free&&!r.hint&&r.view==='recall'&&!helpSeen){
      study.append(note('Подсказка или показ вариантов сохранят текущую ступень при верном ответе.'));
      helpSeen=true;
      try{userStorage.local.setItem('mnem-help-seen','1')}catch{}
    }
    if(list){
      showHints(r,q);
      const size=q.answers.length;
      const count=note('Выбери '+size+' ответа в любом порядке · '+r.picked.length+' из '+size);
      count.setAttribute('aria-live','polite');
      study.append(count);
      const submit=action('Проверить',()=>answer(checkSelection(q,r.picked)));
      submit.disabled=r.picked.length!==size;
      for(const value of r.order){
        if(value===r.excluded)continue;
        const selected=r.picked.includes(value);
        const option=button(value,async()=>{
          if(r.saving||r.result!==null)return;
          if(selected)r.picked=r.picked.filter(x=>x!==value);
          else if(r.picked.length<size)r.picked.push(value);
          await checkpoint();
          const options=[...study.querySelectorAll('.learn-answer')];
          options.find(b=>b.textContent===value)?.focus({preventScroll:true});
        },'control learn-answer');
        option.setAttribute('aria-pressed',selected);
        option.disabled=!selected&&r.picked.length===size;
        study.append(option);
      }
      study.append(submit);
    }
    if(!multi&&!list){
      showHints(r,q);
      if(r.view==='recall'){
        study.append(button('Показать варианты',()=>{r.view='choices';checkpoint()}));
        return;
      }
      if(r.view==='self'){
        if(q.kind!=='tree')study.append(el('strong',q.choices[0],'recall-answer'));
        study.append(button('Вспомнил',()=>answer(true)),button('С трудом',()=>answer(true,true)),
          button('Забыл',()=>answer(false)));
        return;
      }
    }
    if(multi){
      study.append(note(q.labels?'Подбери пары по порядку':'Выбери события от первого к последнему'));
      showHints(r,q);
      r.picked.forEach((v,i)=>study.append(el('p',(q.labels?.[i]||i+1)+' · '+v)));
      if(q.labels&&q.labels[r.picked.length])study.append(heading(q.labels[r.picked.length]));
    }
    if(multi||r.view==='choices')for(const v of r.order){
      if(multi&&r.picked.includes(v))continue;
      const b=button(v,()=>{
        if(r.saving)return;
        r.picked.push(v);if(multi)checkpoint();else answer(v===q.choices[0]);
      },'control learn-answer');
      study.append(b);
    }
    if(multi){
      if(r.picked.length>(r.hint===2?1:0))study.append(button('Отменить шаг',()=>{r.picked.pop();checkpoint()}));
      if(r.picked.length===q.choices.length)study.append(action('Проверить',()=>answer(checkSelection(q,r.picked))));
    }
  }
  function percentage(value){
    if(value>0&&value<1)return '<1%';
    if(value>99&&value<100)return '>99%';
    return Math.round(value)+'%';
  }
  function noQuestions(){
    study.append(note(namesOnly()?'Нет доступных вопросов в режиме «Только знакомство».':'Нет доступных вопросов. Измени фильтры или отметь главы в настройках.'));
    if(directory.restricted())study.append(accessAction());
  }
  function breakdown(independent,helped,forgotten){
    const box=el('section',null,'knowledge');
    for(const [label,n] of [['Самостоятельно',independent],['С помощью',helped],['Забыто',forgotten]])
      box.append(row(el('span',label),el('b',String(n))));
    return box;
  }
  function showKnowledge(list){
    if(!list.length){
      noQuestions();
      return;
    }
    const reviews=state.reviews;
    const recent=recentResults(list,reviews);
    const {independent,helped,forgotten,attempts,days}=recent;
    const overview=breakdown(independent,helped,forgotten);
    overview.prepend(el('h3','За последние 7 суток'));
    if(!days.size)overview.append(note('За этот период ответов нет.'));
    else {
      overview.append(note(attempts<5?'Для оценки точности нужно хотя бы 5 попыток без помощи.':
        'Точность без помощи · '+percentage(100*independent/attempts)+' · '+independent+' из '+attempts),
        note('Подсказки, варианты, угадывание и закрепление не входят в точность.'));
      const dates=el('details');
      dates.append(el('summary','Занятия по дням'));
      for(const [date,day] of [...days].sort(([a],[b])=>b-a))
        dates.append(note(new Date(date).toLocaleDateString('ru-RU')+' · самостоятельно '+day.independent+' из '+day.total));
      overview.append(dates);
    }
    study.append(overview);
    const details=el('details',null,'knowledge-details');
    details.append(el('summary','Подробности за всё время'));
    function summary(label,k,practice=false){
      const box=el('section',null,'knowledge');
      box.append(el('h4',label));
      function metric(title,n,total,percent){
        const value=total?percentage(percent)+' · '+n+' из '+total:'—';
        box.append(row(el('span',title),el('b',value)));
        if(total){
          const bar=el('progress');
          bar.max=total;bar.value=n;bar.setAttribute('aria-label',title);
          box.append(bar);
        }
      }
      metric('Охват',k.answered,k.total,k.coverage);
      metric('Точность первой попытки',k.correct,k.answered,k.accuracy);
      if(k.answered){
        box.append(note('Сразу без помощи · '+k.independent+' из '+k.answered+
          '. Последний ответ верный · '+k.latest+' из '+k.answered+'. Освоено · '+k.mastered+' из '+k.total+'.'));
        if(practice&&k.weak.length&&!round){
          box.append(button('Повторить · '+label+' · '+Math.min(limit,k.weak.length),()=>{
            if(tab==='stats')switchSection('study');
            start(k.weak);
          }));
        }
      }
      details.append(box);
    }
    const failed=list.filter(q=>reviews[q.key]?.failed);
    summary('Все доступные задания',knowledge(list,reviews));
    training.review(study,failed.map(q=>({q})));
    if(failed.length&&!round)study.append(button('Повторить ошибки · '+Math.min(limit,failed.length),()=>{
      if(tab==='stats')switchSection('study');
      start(failed);
    }));
    const frequent=frequentConfusions(list,reviews).filter(canCompare);
    if(frequent.length){
      study.append(el('h3','Часто путаешь'),note('Две или больше ошибок за всё время.'));
      for(const pair of frequent)comparePair(pair);
    }
    study.append(details);
    details.append(note('Охват учитывает вопросы с ответом. Точность первой попытки включает ответы с помощью. Повторить можно ошибки и вопросы на нулевой ступени.'));
    for(const field of ['topic','book','status']){
      details.append(el('h3',({book:'Книги',topic:'Темы',status:'Состояние'})[field]));
      const groups=new Map();
      for(const q of list){
        const key=field==='status'?learningStatus(reviews[q.key]):field==='book'?B[q.book]||(q.book==='all'?'Несколько книг':'Справочник'):q.topic;
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(q);
      }
      if(field==='status'){
        for(const [label,items] of groups)details.append(row(el('span',label),el('b',String(items.length))));
        continue;
      }
      const rows=[...groups].map(([label,items])=>[label,knowledge(items,reviews)]);
      if(field==='topic')rows.sort((a,b)=>b[1].weak.length-a[1].weak.length);
      for(const [label,k] of rows)summary(label,k,field==='topic');
    }
    if(!directory.restricted()){
      const pairs=new Map();
      for(const q of list)for(const pair of confusionPairs(reviews[q.key])){
        if(canCompare(pair)&&!frequent.some(p=>p.includes(pair[0])&&p.includes(pair[1])))pairs.set(JSON.stringify(pair),pair);
      }
      if(pairs.size)details.append(el('h3','Разовые ошибки'),note('Первым указан верный ответ, вторым — выбранный.'));
      for(const pair of pairs.values())comparePair(pair,details);
    }
  }
  const formats={choice:'Обычные вопросы',reverse:'Обратные вопросы',list:'Перечни',tree:'Восстановить древо',
    match:'Сопоставление',order:'Порядок событий',link:'Связи между мифами',hint:'Вопросы с подсказками'};
  const modes=['Все','Только новые','Ошибки','Пора повторить'];
  const pilotSet=new Set(pilot.questions);
  function selectedQuestions(all){
    const now=Date.now();
    const collection=focus?.key==='collection'&&load('collections',[]).find(c=>c.name===focus.value);
    const saved=focus?.key==='saved'||focus?.key==='collection'?
      relatedQuestions(materialResolver()(focus.key==='saved'?load('saved',[]):collection?.items||[])):null;
    const plot=focus?.key==='plot'&&episodeIndex().timelines.find(t=>t.id===focus.value);
    const tasks=plot&&storyTasks(plot.branches.flatMap(b=>b.map(n=>n.version)),episodeIndex());
    function matches(q){
      if(!focus)return true;
      if(focus.key==='plot')return tasks?.has(q.key);
      if(focus.key==='tasks')return focus.value.has(q.key);
      if(focus.key==='pilot')return pilotSet.has(q);
      if(saved)return saved(q);
      return subset(q,focus);
    }
    return all.filter(q=>{
      const review=state.reviews[q.key],kind=q.kind||'choice';
      return (!topic||topic===q.topic)&&(!level||q.level===+level)&&
        (!format||format===kind)&&!excluded.has(kind)&&matches(q)&&
        (mode==='Все'||mode==='Только новые'&&!review||mode==='Ошибки'&&review?.failed||
          mode==='Пора повторить'&&review?.due<=now);
    });
  }
  function contentChoice(all){
    const options=new Map();
    const select=choose('Содержание',[['','Все вопросы']], '',v=>{focus=options.get(v)||null;redrawSetup()});
    function group(label,key,items){
      if(!items.length)return;
      const group=el('optgroup');group.label=label;
      for(const [value,name] of items){
        const id=key==='tasks'?'tasks':key+':'+value;
        options.set(id,{key,value,label:name});
        group.append(new Option(name,id,false,focus?.key===key&&focus.value===value));
      }
      select.append(group);
    }
    if(focus?.key==='tasks')group('Выбранный сюжет','tasks',[[focus.value,focus.label]]);
    if(all.some(q=>pilotSet.has(q)))group('Тематическая подборка','pilot',[['pilot','Одиссей и Тесей']]);
    group('Сохранённое','saved',[['favorites','Избранные материалы']]);
    const resolve=materialResolver();
    group('Коллекции','collection',load('collections',[]).filter(c=>
      all.some(relatedQuestions(resolve(c.items)))).map(c=>[c.name,c.name]));
    if(!scope)group('Книга','book',Object.entries(B).filter(([b])=>all.some(q=>q.book===b)));
    const keys=new Set(all.flatMap(q=>q.chapters||[]));
    group('Глава','chapter',Object.values(chapters).map(([b,f,a,c])=>[chapterKey(b,f,a),B[b]+' · '+c]).filter(([k])=>keys.has(k)));
    const people=[...new Set(all.flatMap(q=>q.people))].filter(id=>D[id]);
    group('Герой','person',people.map(id=>[id,D[id].name]).sort((a,b)=>a[1].localeCompare(b[1],'ru')));
    if(all.length){
      const plots=[];
      for(const story of episodeIndex().timelines){
        const tasks=storyTasks(story.branches.flatMap(b=>b.map(n=>n.version)),episodeIndex());
        if(tasks.size)plots.push([story.id,story.title]);
      }
      group('Сюжет','plot',plots);
    }
    return select;
  }
  function redrawSetup(){
    const active=document.activeElement,open=study.querySelector('.advanced')?.open;
    const id=active.id,label=active.getAttribute('aria-label');
    render();
    if(open)study.querySelector('.advanced').open=true;
    const target=id?$(id):[...study.querySelectorAll('[aria-label]')].find(n=>n.getAttribute('aria-label')===label);
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'nearest'});
  }
  function setup(all,list){
    const opts=a=>a.map(v=>[v,v]);
    const saved=recover();
    if(saved)study.append(action('Продолжить · '+training.position(saved),()=>resume(saved)));
    const token=storedRound()?.token??null;
    const launch=action((saved?'Начать заново · ':'Начать · ')+Math.min(limit,list.length),()=>start(list,limit,new Set(),token));
    launch.id='studyStart';launch.disabled=!list.length;
    const {independent,helped,forgotten}=recentResults(list,state.reviews);
    const total=independent+helped+forgotten;
    const info=note('Доступно вопросов · '+list.length+(total?' · За 7 суток самостоятельно '+independent+' из '+total:''));
    info.setAttribute('aria-live','polite');
    study.append(info);
    if(list.length&&limit!==Infinity&&limit>list.length)study.append(note('В этом наборе меньше вопросов. Пройдём все без повторов.'));
    if(!all.length)noQuestions();
    else if(!list.length){
      const reason=mode==='Ошибки'?'В этом наборе нет вопросов с ошибками.':
        mode==='Пора повторить'?'Срок повторения ещё не наступил.':
        mode==='Только новые'?'В этом наборе нет новых вопросов.':
        focus?.key==='saved'?'Для избранных материалов нет подходящих вопросов.':
        'Нет доступных вопросов с такими фильтрами.';
      study.append(note(reason+' Измени выбор или сбрось фильтры.'));
    }
    study.append(launch,roundLength());
    const toggle=button('Без оценки · '+(free?'вкл':'выкл'),()=>{free=!free;redrawSetup()});
    toggle.setAttribute('aria-pressed',String(free));toggle.id='freeMode';
    study.append(toggle);
    if(free)study.append(note('Результаты не записываются. История и сроки повторения останутся прежними.'));
    study.append(el('h3','Что повторить'),contentChoice(all),
      choose('Тематика',[['','Все темы'],...opts([...new Set(all.map(q=>q.topic))])],topic,v=>{topic=v;redrawSetup()}),
      choose('Режим',modes.map(m=>[m,m==='Все'?'Все статусы':m]),mode,v=>{mode=v;redrawSetup()}));
    const advanced=el('details',null,'advanced');
    advanced.append(el('summary','Дополнительные настройки'),
      choose('Уровень',levels.map((l,i)=>[i||'',l]),level,v=>{level=v;redrawSetup()}),
      choose('Формат',[['','Чередовать форматы'],...Object.entries(formats)],format,v=>{format=v;excluded.clear();redrawSetup()}));
    if(!format){
      advanced.append(note('Исключить из занятия'));
      for(const [kind,name] of Object.entries(formats)){
        const box=el('input');box.type='checkbox';box.id='exclude-'+kind;box.checked=excluded.has(kind);
        box.onchange=()=>{if(box.checked)excluded.add(kind);else excluded.delete(kind);redrawSetup()};
        const label=el('label');label.append(box,name);advanced.append(label);
      }
    }
    const rules=el('details');
    rules.append(el('summary','Как меняется ступень'),note('Освоено '+count(list)),note('После самостоятельного ответа интервалы составляют 1, 3, 7, 14, 30, 60 и 120 дней. «С трудом» сокращает интервал вдвое. Подсказка, варианты или «Я угадал» отменяют повышение. Досрочный верный ответ сохраняет срок. Ошибка снижает ступень на две, до нуля.'));
    study.append(advanced,rules);
    if(focus||topic||mode!=='Все'||format||level||excluded.size)
      study.append(button('Сбросить фильтры',()=>{resetPractice();render();$('studyStart').focus()}));
    const old=progress().forgotten(facts.filter(visible)).slice(0,5);
    if(old.length)study.append(button('Давно не встречались · '+old.length,()=>startDeck('Давно не встречались',old)));
  }
  function render(){
    refresh();study.replaceChildren();
    if(round)recheckRound();
    if(tab==='stats'){
      study.append(row(heading('Мои знания'),safety(),button('Назад',previousScreen)));
      if(round)study.append(action(resumeLabel(),()=>switchSection('study')));
      else {
        const saved=recover();
        if(saved)study.append(action('Продолжить тренировку · '+training.position(saved),()=>{
          resume(saved);switchSection('study');
        }));
      }
      showKnowledge(bank.filter(visible));
      return;
    }
    if(round){play();returnToReader(study);return}
    if(focus?.key==='collection'){
      const current=load('collections',[]).find(c=>c.name===focus.value);
      if(!current||!materialResolver()(current.items).length)focus=null;
      else focus.label=current.name;
    }
    const all=bank.filter(visible),list=selectedQuestions(all);
    study.append(row(heading(stats?'Мои знания':'Повторение'),safety(),button(stats?'Назад':'Статистика',()=>{stats=!stats;render();scrollTo(0,0)})));
    returnToReader(study);
    const selection=[focus?.label,mode!=='Все'&&mode,topic,levels[level],formats[format],
      excluded.size&&'Исключено форматов · '+excluded.size].filter(Boolean);
    if(selection.length)study.append(note(selection.join(' · ')));
    if(stats){
      showKnowledge(list);
      return;
    }
    setup(all,list);
  }
  function profile(id){
    refresh();
    const qs=bank.filter(q=>visible(q)&&q.people.includes(id)),n=facts.filter(x=>visible(x)&&x.people.includes(id)).length;
    const box=row();
    if(n)box.append(button('Факты · '+n,()=>openFacts({focus:{key:'person',value:id,label:D[id].name}})));
    if(qs.length)box.append(button('Проверить себя',()=>startSubset('person',id,D[id].name)));
    $('profile').append(box);
  }
  let track=null,readerUpdate=null,progressUpdate=null;
  function mark(items,remove=false){
    return persist(next=>{
      next.done=remove?next.done.filter(k=>!items.includes(k)):[...new Set([...next.done,...items])];
    });
  }
  const contents=new Map();
  function chapterBook(key){
    if(!contents.has(key))contents.set(key,{key,toc:chapterList(key)});
    return contents.get(key);
  }
  function bookProgress(key){
    const book=chapterBook(key),done=new Set(load('learning',state).done);
    const count=book.toc.filter(c=>done.has(chapterKey(key,c.file,c.anchor))).length;
    const status=!count?'Пока не отмечено':count===book.toc.length?'Прочитана вся книга':count+' из '+book.toc.length;
    const control=button('Главы · '+status,()=>openProgress(book,control));
    control.dataset.progress=key;
    control.setAttribute('aria-label',control.textContent+' · '+B[key]);
    control.setAttribute('aria-haspopup','dialog');
    return control;
  }
  function renderSettings(){
    const reading=$('readingSettings');
    if(!reading.children.length){
      for(const key of Object.keys(B)){
        const book=chapterBook(key);
        const control=button('',()=>openProgress(book,control));
        control.dataset.book=key;
        control.setAttribute('aria-haspopup','dialog');
        reading.append(control);
      }
    }
    for(const control of reading.children){
      const key=control.dataset.book,{toc}=chapterBook(key);
      control.hidden=!!bookScope&&key!==bookScope;
      const n=toc.filter(c=>state.done.includes(chapterKey(key,c.file,c.anchor))).length;
      control.textContent=B[key]+' · '+n+' из '+toc.length;
    }
    const mode=$('protectionMode');
    const visibility=$('visibility');
    const saved=state.intro?'names':state.safe?'read':'all';
    if(!mode.length)for(const option of visibility.options)mode.add(new Option(option.text,option.value));
    mode.value=visibility.value;
    $('rememberMode').hidden=saved===mode.value;
    $('modeHint').textContent=saved===mode.value?'Режим сохранён на устройстве.':
      'До перезапуска. Сохранено «'+mode.querySelector('[value="'+saved+'"]').text+'».';
    mode.onchange=$('rememberMode').onclick=async()=>{
      const value=mode.value;
      mode.disabled=true;
      const ok=await persist(next=>{
        next.safe=value==='read';
        if(value==='names')next.intro=true;
        else delete next.intro;
      });
      if(ok)$('options').querySelector('#writeError')?.remove();
      if(ok&&visibility.value!==value){
        visibility.value=value;
        visibility.dispatchEvent(new Event('change',{bubbles:true}));
      }
      mode.disabled=false;
      renderSettings();
      mode.focus({preventScroll:true});
    };
    const label=el('label','Длина нового раунда до перезагрузки');
    label.append(roundLength());
    $('roundSettings').replaceChildren(label);
  }
  function openProgress(book,listButton,index=-1){
    const keys=book.toc.map(c=>chapterKey(book.key,c.file,c.anchor));
    const first=book.toc[0]?.name==='Обложка'?1:0;
    const chapters=keys.slice(first);
    const dialog=el('dialog');dialog.id='chapterProgress';
    dialog.setAttribute('aria-labelledby','chapterProgressTitle');
    const title=heading(B[book.key]+' · главы');title.id='chapterProgressTitle';
    const close=button('Готово',()=>dialog.close());
    const list=el('div',null,'chapter-checklist');
    const total=note('');total.setAttribute('aria-live','polite');
    const target=index===-1?choose('Прочитал до главы',chapters.map((_,i)=>[i,'']),0,()=>{}):null;
    const boxes=chapters.map((k,i)=>{
      const check=el('input');check.type='checkbox';
      const line=el('label');line.append(check,el('span'));
      if(first+i===index){line.setAttribute('aria-current','location');line.append(el('small','Сейчас'))}
      check.onchange=async()=>{if(await mark([k],!check.checked))undo.hidden=false;sync()};
      list.append(line);return check;
    });
    function sync(){
      const done=new Set(state.done);
      boxes.forEach((box,i)=>{
        box.checked=done.has(chapters[i]);
        const hidden=namesOnly()||readOnly()&&!box.checked;
        const name=hidden?'Глава '+(i+1):book.toc[first+i].name;
        box.nextElementSibling.textContent=name;
        if(target)target.options[i].textContent=hidden?name:(i+1)+' · '+name;
      });
      const count=boxes.filter(b=>b.checked).length;
      total.textContent='Прочитано '+count+' из '+chapters.length;
      if(!count&&document.activeElement===clear)whole.focus();
      clear.hidden=!count;
    }
    const before=keys.filter(k=>state.done.includes(k));
    const undo=button('Отменить изменения',async()=>{
      if(!await persist(next=>{next.done=next.done.filter(k=>!keys.includes(k)).concat(before)}))return;
      sync();whole.focus();undo.hidden=true;
    });
    undo.hidden=true;
    async function bulk(items,remove=false){if(await mark(items,remove))undo.hidden=false;sync()}
    const clear=button('Снять все отметки',()=>bulk(chapters,true));
    const whole=button(listButton.dataset.progress?'Прочитал всю книгу':'Вся книга',()=>bulk(chapters));
    const through=button('До текущей включительно',()=>bulk(keys.slice(first,index+1)));
    through.hidden=index<first;
    if(target){
      const label=el('label','Прочитал до главы…');label.append(target);
      through.hidden=false;
      through.textContent='До выбранной включительно';
      through.onclick=()=>bulk(chapters.slice(0,Number(target.value)+1));
      dialog.append(row(title,close),total,row(whole,clear,undo),label,through,list);
    }else{
      dialog.append(row(title,close),total,note('Нажми на название главы, чтобы поставить или снять отметку о прочтении.'),list,
        row(through,whole,undo));
    }
    progressUpdate=sync;
    dialog.onclose=()=>{
      progressUpdate=null;dialog.remove();
      const trigger=listButton.dataset.progress?document.querySelector('#bookList [data-progress="'+book.key+'"]'):listButton;
      trigger?.focus({preventScroll:true});
    };
    document.body.append(dialog);sync();dialog.showModal();
    const line=boxes[index-first]?.parentElement;
    if(line)list.scrollTop=line.offsetTop-(list.clientHeight-line.offsetHeight)/2;
  }

  function reader(book,index,continuous){
    refresh();track=null;readerOrigin=null;readerUpdate=null;
    const sel=$('chapterSelect'),content=$('readerContent');
    $('learnTools')?.remove();
    if(!book.exact||index<0)return;
    const keys=book.toc.map(c=>chapterKey(book.key,c.file,c.anchor));
    const first=book.toc[0]?.name==='Обложка'?1:0;
    const chapters=keys.slice(first);
    const key=keys[index],chapter=book.toc[index];
    const qs=chapterQuestions.filter(q=>has(q,key)&&q.book===book.key);
    const tools=el('div');tools.id='learnTools';sel.parentElement.after(tools);
    const current=el('input');current.type='checkbox';current.id='chapterRead';
    const label=el('label','Глава прочитана');label.prepend(current);
    const listButton=button('',()=>openProgress(book,listButton,index));
    listButton.setAttribute('aria-haspopup','dialog');
    tools.append(label,listButton);
    current.onchange=()=>markCurrent([key],!current.checked);
    label.hidden=index<first;
    const counts=keys.map(k=>chapterQuestions.filter(q=>q.book===book.key&&has(q,k)));
    const end=el('div',null,'learn-row');
    const next=book.toc[index+1];
    const boundary=next?.file===chapter.file&&next.anchor?[...content.querySelectorAll('[data-anchor]')].find(x=>x.dataset.anchor===next.anchor):null;
    if(index>=first){if(boundary)boundary.before(end);else content.append(end)}
    readerUpdate=()=>{if(tools.isConnected){if(current.checked!==state.done.includes(key))track=null;update()}};
    async function markCurrent(items,remove){
      track=null;
      await mark(items,remove);
      update();
    }
    function update(){
      for(const [i,k] of keys.entries()){
        if(i<first)continue;
        const questions=counts[i].filter(visible);
        sel.options[i].textContent=(state.done.includes(k)?'✓ ':'○ ')+'— '.repeat(book.toc[i].depth)+book.toc[i].name+(questions.length?' · заданий освоено '+count(questions):'');
      }
      const done=state.done.includes(key);
      current.checked=done;
      listButton.textContent='Главы · '+chapters.filter(k=>state.done.includes(k)).length+'/'+chapters.length;
      end.replaceChildren(button(done?'✓ Прочитано':'Отметить прочитанным',()=>markCurrent([key],done)));
      if(facts.some(f=>has(f,key)&&visible(f)))end.append(button('Факты главы',()=>openFacts({focus:{key:'chapter',value:key,label:chapter.name}})));
      if(qs.some(visible))end.append(button('Проверить себя',()=>startSubset('chapter',key,chapter.name)));
    }
    update();
    if(continuous&&!state.done.includes(key)){
      const begin=[...content.querySelectorAll('[data-anchor]')].find(x=>x.dataset.anchor===chapter.anchor)||content;
      let reached=0;
      track=()=>{
        const top=begin.getBoundingClientRect().top,bottom=end.getBoundingClientRect().top;
        if(top>innerHeight||bottom<0||top < -reached-innerHeight)return;
        reached=Math.max(reached,innerHeight-top);
        if(bottom<innerHeight&&reached>0){track=null;markCurrent([key])}
      };
    }
  }
  window.addEventListener('scroll',()=>{if(tab==='library'&&!$('reader')?.hidden)track?.()},{passive:true});
  function replaceRound(message){
    if(round?.saving||round?.pending!==undefined){
      switchSection('study');
      return false;
    }
    return !round?.q||confirm(message);
  }
  function launchQuestion(key){
    refresh();
    const question=bank.find(q=>q.key===key&&visible(q));
    if(!question)return;
    if(!replaceRound('Завершить текущий раунд и открыть выбранный вопрос?'))return;
    round=null;stats=false;readerOrigin=null;
    switchSection('study');
    start([question],1);
  }
  function treeExercises(box){
    refresh();
    const available=bank.filter(q=>q.kind==='tree'&&visible(q));
    if(!available.length)return;
    const panel=el('details',null,'tree-lookup');
    panel.append(el('summary','Тренировка · Восстановить древо'));
    for(const q of available)panel.append(button(B[q.book]+' · '+q.child,()=>launchQuestion(q.key)));
    box.append(panel);
  }
  return {navigation,surprise,materialResolver,practiceCollection,practiceSaved,bookProgress,policyChanged:()=>sync(state,true),collections:()=>openFacts({collections:true}),savedFacts(){refresh();return facts.filter(visible)},
    treeExercises,episodes,openEpisode,episodeState,restoreEpisode,launchQuestion,questions(){refresh();return bank},renderSettings,episodeIndex,sync,render,showFeed,profile,reader,refresh,hasPendingAnswer:()=>round?.pending!==undefined,daily(){refresh();return catalog.facts.filter(visible)},story:key=>openFacts({single:key})};
}
