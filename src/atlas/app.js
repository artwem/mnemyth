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
    hasBack:()=>depth>0,
    back:previousScreen,
    changed:()=>saveScreen(),
    save:saved=>saveScreen(false,null,saved),
    push:()=>{
      depth++;
      saveScreen(true);
    }
  });
  $('openAtlas').onclick=()=>{
    saveScreen(false,$('openAtlas'));
    depth++;
    show('atlas');
    geography.enter(bookScope);
    saveScreen(true);
  };
})();
