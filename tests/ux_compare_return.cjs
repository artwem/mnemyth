'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');

async function route(browser,base,system,text){
  const legacy=!!base;
  const page=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:375,height:670},reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>errors.push(r.url()));
  const find=s=>page.locator(s).first();
  const frames=()=>page.evaluate(async()=>{
    for(let i=0;i<3;i++)await new Promise(resolve=>requestAnimationFrame(resolve));
  });
  const y=()=>page.evaluate(()=>scrollY);
  const length=()=>page.evaluate(()=>history.length);
  const trace=[];
  let clicks=0,scroll=0;
  async function press(target){
    const button=typeof target==='string'?find(target):target;
    await button.waitFor();
    await frames();
    // Прокручиваем страницу до полного показа цели над нижней панелью.
    const delta=await button.evaluate(el=>{
      const before=scrollY;
      if(!el.closest('dialog')){
        const r=el.getBoundingClientRect();
        const nav=document.querySelector('.primary-nav').getBoundingClientRect();
        const bottom=nav.height?nav.top:innerHeight;
        if(r.bottom>bottom)scrollBy(0,Math.ceil(r.bottom-bottom));
        else if(r.top<0)scrollBy(0,Math.floor(r.top));
      }
      return Math.abs(scrollY-before);
    });
    scroll+=delta;
    clicks++;
    const start=await y();
    await button.click();
    const top=await page.evaluate(()=>window.lastClickY);
    scroll+=Math.abs(top-start);
    return {button,top};
  }
  async function back(name,{button,top},control='#goBack'){
    if(system)await page.goBack();
    else await press(control);
    if(!legacy)await button.and(page.locator(':focus')).waitFor();
    else if(name===text)await find('#homeSearch').waitFor();
    else await button.waitFor();
    await frames();
    const focused=await button.isVisible()&&await button.evaluate(el=>el.getRootNode().activeElement===el);
    const after=await y();
    trace.push([name,top,after,focused]);
    if(!legacy){
      assert(focused,JSON.stringify(trace));
      assert.equal(after,top,name);
    }
  }
  try{
    await page.goto(pathToFileURL((base||'.')+'/index.html').href);
    await page.waitForFunction(()=>window.mnemTab);
    await page.evaluate(()=>{
      document.documentElement.style.fontSize='16px';
      window.addEventListener('click',()=>window.lastClickY=scrollY,true);
    });
    const query=find('#homeSearch');
    await query.fill(text);
    const initial=await length();
    const people=page.locator('#globalResults [data-type=person]');
    const keys=()=>people.locator('.search-hit').evaluateAll(nodes=>nodes.map(el=>el.dataset.key));
    const map=text==='Итака',tree=text==='Ахилл';
    if(!map&&!tree){
      assert.equal(await find('[data-key=oedipus]').count(),0);
      await press(people.getByRole('button',{name:'Показать ещё'}));
    }
    const before=await keys();
    if(!map&&!tree)assert.equal(before.length,6);
    const key=map?'Итака':tree?'achilles':'oedipus';
    const result=await press('#globalResults [data-key='+key+']');
    let section,detail;
    if(map){
      if(legacy)await press('#v-atlas [data-act=start]');
      detail=await press('#v-atlas [data-act=locate]');
      await find('#v-atlas .earth-map [title=Итака][aria-pressed=true]').waitFor();
    }else{
      if(legacy)await press('#fullCard');
      section=await press('#profile [data-act='+(tree?'pedigree':'family')+']');
      if(tree){
        await press('#personaltree [data-expand=peleus]');
        await press('#personaltree [data-expand=aeacus]');
        detail=await press('#personaltree [data-person=aeacus]');
        await press('#centerTree');
        await find('#personaltree .focus[data-person=aeacus]').waitFor();
      }else{
        detail=await press('#profile .person-row[data-person=laius]');
        if(!legacy)await press('#fullCard');
        await find('#profile [data-fav=laius]').waitFor();
      }
    }
    await frames();
    const forward=[clicks,await length()-initial,scroll];
    const control=map?'#v-atlas [data-act=back]':'#goBack';
    await back(map?'Карта':tree?'Эак':'Лай',detail,control);
    if(map)assert.equal(await find('#v-atlas h1').innerText(),'Итака');
    else{
      if(tree){
        for(const person of ['peleus','aeacus']){
          assert.equal(await find('#personaltree [data-expand='+person+']').getAttribute('aria-expanded'),'true');
        }
      }else{
        assert(await detail.button.isVisible());
        assert(await find(legacy?'#profile [data-act=family][aria-pressed=true]':'#profile [data-section=family]').isVisible());
      }
      if(!legacy)await back('Раздел',section);
    }
    await back(text,result,control);
    assert.equal(await query.inputValue(),text);
    const after=await keys();
    console.log(legacy?'1.8':'2.0',system?'Back':'Назад',text,forward,scroll-forward[2],trace,before.length,after.length);
    if(!legacy)assert.deepEqual(after,before);
    if(map&&!legacy){
      // Отдельно проверяем ненулевую прокрутку при первом результате вверху.
      await page.evaluate(()=>window.scrollBy(0,50));
      const link=await press(result.button);
      assert(link.top>0);
      const locate=await press(detail.button);
      await find('#v-atlas .earth-map [title=Итака][aria-pressed=true]').waitFor();
      await back('Карта',locate,control);
      await back('Итака',link,control);
      assert.equal(await query.inputValue(),text);
      console.log('Повтор',link.top);
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const base of [process.argv[2]||'work/ux10base',null])for(const system of [true,false]){
      for(const text of ['Меропа','Итака','Ахилл'])await route(browser,base,system,text);
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
