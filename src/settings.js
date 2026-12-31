'use strict';

function openProtection(){
  $('settings').click();
  $('settingsIndex').querySelector('[data-page=protection]').click();
}

function openChapterSettings(){
  openProtection();
  $('readingSettings').querySelector('button:not([hidden])').focus();
}

function installSettings({load,save,openReading,closeReading,renderSettings}){
  const root=document.documentElement;
  const scheme=matchMedia('(prefers-color-scheme: dark)');
  const palette=$('palette');
  function read(key){
    try{return userStorage.local.getItem('mnem-'+key)}catch{return null}
  }
  function write(key,value){
    try{userStorage.local.setItem('mnem-'+key,value)}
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
    quick.innerHTML=glyph(dark?26:25);
    quick.setAttribute('aria-label',dark?'Включить светлую тему':'Включить тёмную тему');
    $('theme').textContent=dark?'☀ Светлая':'☾ Ночная';
    $('theme').setAttribute('aria-label',$('theme').textContent);
  }
  async function change(value){
    const previous=olympus;
    if(value!=='dark')olympus=value==='olympus';
    palette.disabled=quick.disabled=$('theme').disabled=true;
    const ok=await save('theme',value==='system'?null:value==='olympus'?'light':value);
    if(ok)write('olympus',String(olympus));
    else olympus=previous;
    palette.disabled=quick.disabled=$('theme').disabled=false;
    applyTheme();
    return ok;
  }
  palette.onchange=()=>change(palette.value);
  quick.onclick=$('theme').onclick=()=>change(root.dataset.theme==='dark'?(olympus?'olympus':'light'):'dark');
  scheme.addEventListener('change',applyTheme);
  applyTheme();
  const options=$('options'),index=$('settingsIndex'),back=$('settingsBack');
  const styles=options.querySelectorAll('[data-style]');
  function apply(select){
    const key=select.dataset.style;
    if(key==='size')root.style.fontSize=select.value==='100'?'':select.value+'%';
    else root.dataset[key]=select.value;
  }
  for(const select of styles){
    const key=select.dataset.style;
    const value=read(key);
    if([...select.options].some(o=>o.value===value))select.value=value;
    apply(select);
    select.onchange=()=>{
      $('styleStatus').textContent='';
      apply(select);
      write(key,select.value);
    };
  }
  const reset=$('resetStyle');
  reset.onclick=async()=>{
    reset.disabled=true;
    $('styleStatus').textContent='';
    if(await change('system')){
      for(const select of styles){
        select.selectedIndex=0;
        apply(select);
        write(select.dataset.style,select.value);
      }
      $('styleStatus').textContent||='Стандартное оформление восстановлено.';
    }
    reset.disabled=false;
    reset.focus();
  };
  const label=select=>select.selectedOptions[0].text;
  const styleLabel=key=>label(options.querySelector('[data-style="'+key+'"]'));
  const summaries={
    appearance:()=>label(palette)+' · '+styleLabel('size')+' · '+styleLabel('density').toLowerCase()+' плотность',
    reading:()=>[$('fontSize').textContent,label($('typeface')),label($('leading')),label($('measure'))].join(' · '),
    protection:()=>label($('protectionMode')),
    training:()=>label($('roundSettings').querySelector('select'))+' · до перезапуска',
    data:()=>'Профиль на устройстве · JSON',
    about:()=>'MNEMYTH · автономный режим'
  };
  let active;
  function showIndex(){
    if(active)active.hidden=true;
    active=null;
    index.hidden=false;
    back.hidden=true;
    for(const button of index.querySelectorAll('[data-page]')){
      button.lastChild.textContent=summaries[button.dataset.page]();
    }
  }
  for(const section of options.querySelectorAll(':scope > section')){
    const heading=section.querySelector('h3');
    const jump=document.createElement('button');
    jump.dataset.page=section.dataset.page;
    jump.append(heading.textContent,document.createElement('small'));
    heading.tabIndex=-1;
    jump.onclick=()=>{
      const y=options.scrollTop;
      index.hidden=true;
      active=section;
      section.hidden=back.hidden=false;
      options.scrollTop=0;
      heading.focus({preventScroll:true});
      back.onclick=()=>{
        showIndex();
        options.scrollTop=y;
        jump.focus({preventScroll:true});
      };
    };
    index.append(jump);
  }
  index.querySelector('[data-page=protection]').after($('openLibrary'));
  $('settings').onclick=()=>{
    renderSettings();
    openReading();
    showIndex();
    options.showModal();
    options.scrollTop=0;
  };
  options.onclose=closeReading;
  return applyTheme;
}
