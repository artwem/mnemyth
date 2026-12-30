'use strict';

function installSettings({load,save,openReading,closeReading,renderSettings}){
  const root=document.documentElement;
  const scheme=matchMedia('(prefers-color-scheme: dark)');
  const palette=$('palette');
  function read(key){
    try{return localStorage.getItem('mnem-'+key)}catch{return null}
  }
  function write(key,value){
    try{localStorage.setItem('mnem-'+key,value)}
    catch{$('styleStatus').textContent='Оформление доступно только до перезагрузки.'}
  }
  let olympus=read('olympus')==='true';
  const quick=$('quickTheme');
  function applyTheme(){
    const theme=load('theme',null);
    const dark=theme?theme==='dark':scheme.matches;
    const blue=theme==='light'&&olympus;
    root.dataset.theme=dark?'dark':'light';
    root.dataset.palette=blue?'olympus':root.dataset.theme;
    palette.value=blue?'olympus':theme||'system';
    document.querySelector('meta[name=theme-color]').content=dark?'#181e25':blue?'#edf4fa':'#f9f4e9';
    quick.innerHTML=glyph(dark?26:25);
    quick.setAttribute('aria-label',dark?'Включить светлую тему':'Включить тёмную тему');
    $('theme').textContent=dark?'☀ Светлая':'☾ Ночная';
    $('theme').setAttribute('aria-label',$('theme').textContent);
  }
  async function change(value){
    const previous=olympus;
    if(value!=='dark')olympus=value==='olympus';
    palette.disabled=quick.disabled=$('theme').disabled=true;
    if(await save('theme',value==='system'?null:value==='olympus'?'light':value))write('olympus',String(olympus));
    else olympus=previous;
    palette.disabled=quick.disabled=$('theme').disabled=false;
    applyTheme();
  }
  palette.onchange=()=>change(palette.value);
  quick.onclick=$('theme').onclick=()=>change(root.dataset.theme==='dark'?(olympus?'olympus':'light'):'dark');
  scheme.addEventListener('change',applyTheme);
  applyTheme();
  for(const select of document.querySelectorAll('#options [data-style]')){
    const key=select.dataset.style;
    const value=read(key);
    if([...select.options].some(o=>o.value===value))select.value=value;
    root.dataset[key]=select.value;
    select.onchange=()=>{
      root.dataset[key]=select.value;
      write(key,select.value);
    };
  }
  const options=$('options');
  for(const section of options.querySelectorAll('section')){
    const heading=section.querySelector('h3');
    const jump=document.createElement('button');
    jump.textContent=heading.textContent;
    heading.tabIndex=-1;
    jump.onclick=()=>{
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'start'});
    };
    $('settingsIndex').append(jump);
  }
  $('settings').onclick=()=>{
    renderSettings();
    openReading();
    options.showModal();
    options.scrollTop=0;
  };
  options.onclose=closeReading;
  return applyTheme;
}
