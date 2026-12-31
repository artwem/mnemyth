'use strict';

(() => {
  const panel=$('v-atlas').attachShadow({mode:'open'});
  for(const name of ['atlas','earth','cosmos','plans']){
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

  // Every screen belongs to the application's browser history, including Back/Forward.
  window.geography=createAtlas(main,{
    restricted:()=>directory.restricted(),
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
    read:(row,current)=>window.readerNavigation.openAtlas(row,()=>tab==='atlas'&&current()),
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
  $('treeAtlas').onclick=e=>openGeography({},e.currentTarget);
})();
