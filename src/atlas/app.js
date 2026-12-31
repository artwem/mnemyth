'use strict';

(() => {
  const panel=$('v-atlas').attachShadow({mode:'open'});
  for(const name of ['atlas','earth','cosmos','plans','details']){
    const link=document.createElement('link');
    link.rel='stylesheet';
    link.href='src/atlas/'+name+'.css';
    panel.append(link);
  }
  const main=document.createElement('section');
  main.setAttribute('aria-label','Географический атлас');
  main.tabIndex=-1;
  main.className='atlas';
  panel.append(main);
  const root=document.documentElement;
  function theme(){
    main.classList.toggle('dark',root.dataset.theme==='dark');
  }
  new MutationObserver(theme).observe(root,{attributes:true,attributeFilter:['data-theme']});
  theme();

  // Exact paragraph matches take precedence over whole-file coverage.
  function access(){
    if(directory.mode()==='names')return ()=>false;
    const read=new Set(directory.done()), files=new Map(), points=new Map();
    for(const book of Object.keys(Atlas.books)){
      for(const {file,anchor} of chapterList(book)){
        const key=book+'|'+file;
        files.set(key,(files.get(key)??true)&&read.has(chapterKey(book,file,anchor)));
      }
    }
    for(const {b,f,p,anchor} of Object.values(DATA.sourceLocations)){
      const key=[b,f,p].join('|');
      points.set(key,(points.get(key)??true)&&read.has(chapterKey(b,f,anchor)));
    }
    return ({book,file,p})=>points.get([book,file,p].join('|'))??files.get(book+'|'+file)??false;
  }
  // Every screen belongs to the application's browser history, including Back/Forward.
  window.geography=createAtlas(main,{
    restricted:()=>directory.restricted(),
    access, scope:()=>bookScope,
    mode:()=>$('visibility').selectedOptions[0].textContent,
    fullscreen:on=>document.body.classList.toggle('atlas-expanded',on),
    people:peopleForBook,
    hasBack:()=>depth>0,
    back:previousScreen,
    open:({act,value,book,version})=>{
      // Restricted journeys stay inside the atlas until the reader leaves it.
      if(directory.restricted()||bookScope&&bookScope!==book) return false;
      if(act==='character'){
        if(!D[value]) return false;
        go(value);
        return true;
      }
      saveScreen();
      return window.episodeNavigation.openAtlas(value,version);
    },
    read:(row,current,status)=>window.readerNavigation.openAtlas(row,()=>tab==='atlas'&&current(),status),
    visit:name=>window.trackVisit('place',name),
    changed:()=>saveScreen(),
    save:saved=>saveScreen(false,null,saved),
    push:()=>{
      depth++;
      saveScreen(true);
    }
  },{
    art:({id,view})=>atlasSamples.find(item=>item.id===id&&(id!=='map-earth'||item.view===view))
  });
  window.openGeography=({name,book,ref},origin)=>{
    saveScreen(false,origin);
    origin.closest('dialog.episode')?.close();
    depth++;
    show('atlas');
    geography.enter(book??bookScope,name,ref);
    saveScreen(true);
  };
})();
