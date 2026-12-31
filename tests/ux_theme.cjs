'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const openMenu=require('./menu.cjs');

// Цвет текста на ближайшем непрозрачном фоне для однотонных элементов.
async function contrast(page,selectors){
  const ratios=await page.evaluate(selectors=>{
    function luminance(rgb){
      const [r,g,b]=rgb.match(/\d+/g).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      return .2126*r+.7152*g+.0722*b;
    }
    return selectors.map(s=>{
      let e=document.querySelector(s);
      const text=luminance(getComputedStyle(e).color);
      while(getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)')e=e.parentElement;
      const bg=luminance(getComputedStyle(e).backgroundColor);
      return [s,(Math.max(text,bg)+.05)/(Math.min(text,bg)+.05)];
    });
  },selectors);
  for(const [selector,ratio] of ratios)assert(ratio>=4.5,selector+' contrast '+ratio.toFixed(2));
}

async function check(browser,width,colorScheme,size){
  const page=await browser.newPage({viewport:{width,height:670},colorScheme,reducedMotion:'reduce',offline:true});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  if(size===20)await page.addStyleTag({content:'html{font-size:125%!important}'});
  const layout=async selectors=>assert.deepEqual(await page.evaluate(selectors=>
    [...document.querySelectorAll('html,body,header,.primary-nav,.bottom-tab,'+selectors)]
      .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1)
      .map(e=>[e.id||e.className||e.tagName,e.clientWidth,e.scrollWidth]).slice(0,5),selectors),[]);
  const style=(selector,property)=>page.locator(selector).first().evaluate((e,p)=>getComputedStyle(e)[p],property);
  const sizes={};
  async function measure(...selectors){
    for(const s of selectors)sizes[s]=parseFloat(await style(s,'fontSize'));
  }
  async function focused(selector){
    const target=page.locator(selector);
    assert(await target.evaluate(e=>{
      const css=getComputedStyle(e),rect=e.getBoundingClientRect();
      return e.matches(':focus-visible')&&css.outlineStyle!=='none'&&parseFloat(css.outlineWidth)>=2&&
        e.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
    }),selector+' focus');
  }
  const palette=value=>page.waitForFunction(v=>document.documentElement.dataset.palette===v,value);
  const ornament=()=>page.evaluate(()=>{
    const c=getComputedStyle(document.querySelector('header'),'::after');
    return c.display!=='none'&&c.content!=='none'&&c.backgroundImage!=='none'&&parseFloat(c.height)>0;
  });
  await palette(colorScheme);
  assert(await ornament(),'home ornament');
  await layout('#v-home,#homeSearch,#book,.titleline');
  await contrast(page,['.brand','#homeSearch','#surprise','.bottom-tab.active','#moreMenu']);
  await measure('#homeSearch','.bottom-tab');
  await page.keyboard.press('Tab');
  await focused('.brand');
  await page.keyboard.press('Tab');
  await focused('header [data-tab=favorites]');
  assert(await page.isHidden('#findAtlas'));
  await page.keyboard.press('Tab');
  await focused('#moreMenu');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#sections[open]');
  await layout('#sections,#sections button,#book');
  await contrast(page,['#book']);
  await page.focus('#focusAtlas');
  await page.keyboard.press('Tab');
  await focused('#book');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#sections',{state:'hidden'});
  await focused('#moreMenu');
  const menu=page.locator('#moreMenu');
  await menu.hover();
  const appearance=target=>target.evaluate(e=>{
    const c=getComputedStyle(e);
    return [c.backgroundColor,c.color,c.opacity,c.transform,c.scale,c.filter,c.boxShadow];
  });
  const normal=await appearance(menu);
  await page.mouse.down();
  assert.notDeepEqual(await appearance(menu),normal,'pressed');
  await page.mouse.move(0,0);
  await page.mouse.up();

  await page.focus('.bottom-tab[data-tab=home]');
  await page.keyboard.press('Tab');
  const cards='.bottom-tab[data-tab=cards]';
  await focused(cards);
  await page.keyboard.press('Enter');
  await page.click('#directoryViews [data-view=list]');
  await page.waitForSelector('#out .entry-role');
  assert.equal(await page.getAttribute(cards,'aria-current'),'page');
  assert.notEqual(await style(cards,'fontWeight'),await style('.bottom-tab[data-tab=home]','fontWeight'));
  await layout('#v-cards,#q,#leg button,#directoryViews,.entries-list .tile,.entry-role');
  await page.focus('.brand');
  await page.keyboard.press('Tab');
  await focused('#findAtlas');
  await measure('#q','.entry-role');
  await contrast(page,['#q','.entry-role','.entries-list .tile b','#directoryViews [aria-pressed=true]']);
  const portraits=await page.evaluate(()=>{
    const bottom=document.querySelector('.primary-nav').getBoundingClientRect().top;
    return [...document.querySelectorAll('#out .portrait[data-art]')].filter(e=>{
      const r=e.getBoundingClientRect();
      return r.height&&r.top>=0&&r.bottom<=bottom;
    }).length;
  });
  await page.locator('#out .tile').first().click();
  const pager=page.locator('#profile .profile-pager button');
  assert(await pager.first().isDisabled()&&await pager.last().isEnabled());
  assert.notDeepEqual(await appearance(pager.first()),await appearance(pager.last()),'disabled');
  await page.click('#goBack');
  const zeus=page.locator('#out [data-person=zeus]');
  await zeus.evaluate(e=>e.scrollIntoView({block:'center'}));
  assert(await page.evaluate(()=>scrollY>0));
  await zeus.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await focused('#out [data-person=zeus]');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#profile .identity');
  assert.equal(await ornament(),false,'profile ornament');
  assert.equal(await page.innerText('#profile .identity h2'),'Зевс');
  await layout('#profile,.identity,.directory-card,.attributes');
  await measure('#profile .identity h2');

  await openMenu(page,'settings','appearance');
  assert.equal(await page.inputValue('#palette'),'system');
  await layout('#options,#options button,#options select,#settingsIndex');
  await measure('#palette');
  const backgrounds=new Set();
  for(const name of ['olympus','dark','light','system']){
    await page.selectOption('#palette',name);
    await palette(name==='system'?colorScheme:name);
    await contrast(page,['#options','#palette','#options h3','.identity h2']);
    backgrounds.add(await style('body','backgroundColor'));
  }
  assert.equal(backgrounds.size,3);
  const option=(key,value)=>page.selectOption('[data-style='+key+']',value);
  const ink=await style('body','color');
  await option('contrast','high');
  assert.notEqual(await style('body','color'),ink);
  await option('density','compact');
  const gap=await style('#options section','marginTop');
  await option('density','roomy');
  assert(parseFloat(await style('#options section','marginTop'))>parseFloat(gap));
  await option('ornament','off');
  await option('motion','off');
  await page.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await style('#findAtlas','transitionDuration'),'0s');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#options',{state:'hidden'});
  await page.click('#goBack');
  await page.waitForSelector('#v-cards');
  await layout('#v-cards,#q,#leg button');
  await page.click('.bottom-tab[data-tab=home]');
  await page.waitForSelector('#v-home');
  assert.equal(await ornament(),false,'home ornament disabled');
  const context=page.locator('#bookContext');
  assert(await context.isHidden());
  await openMenu.selectBook(page,'k');
  assert.match(await context.innerText(),/Кун · Все сведения/);
  await context.click();
  assert(await page.locator('#book').evaluate(e=>e===document.activeElement));
  await page.selectOption('#contextVisibility','names');
  await page.waitForSelector('#sections',{state:'hidden'});
  assert.equal(await page.inputValue('#visibility'),'names');
  assert.match(await context.innerText(),/Кун · Только знакомство/);
  await layout('#bookContext');
  await openMenu.selectBook(page,'');
  assert.match(await context.innerText(),/Все книги · Только знакомство/);
  await page.fill('#homeSearch','Зевс');
  await page.click('#searchFilters summary');
  await page.selectOption('#visibility','all');
  assert(await context.isHidden());
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,colorScheme,size,'visible portraits',portraits);
  return sizes;
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const scheme of ['light','dark']){
      const normal=await check(browser,width,scheme,16);
      const large=await check(browser,width,scheme,20);
      for(const s of Object.keys(normal))assert(large[s]>normal[s],s+' text scale '+normal[s]+' → '+large[s]);
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
