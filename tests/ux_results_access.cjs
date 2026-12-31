'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');

async function check(browser){
  const p=await browser.newPage({offline:true,colorScheme:'dark',reducedMotion:'reduce',viewport:{width:320,height:568}});
  const errors=[];
  p.setDefaultTimeout(5000);
  p.on('pageerror',error=>errors.push(error.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await p.goto(pathToFileURL('index.html').href);
  await p.waitForFunction(()=>window.mnemTab);
  // A legacy review can contain both the last pair and a list including that same pair.
  await p.evaluate(async()=>{
    const store=await userStorage.open();
    try{
      await store.update(data=>{
        const at=Date.now()-3*86400000;
        const review={stage:0,due:at,failed:true,history:[[at,false,true]]};
        const pair=['hermes','apollo'],single=['poseidon','triton'];
        data.learning={done:['k:ch1-12.xhtml:id33'],stars:['k33e'],seen:['k33e'],safe:false,reviews:{
          'q-k33e':{...review,confusion:pair},
          'q-k137a':{...review,confusion:pair,confusions:[pair]},
          'q-k35b':{...review,confusion:single,confusions:[single]}
        }};
      });
    }finally{store.close()}
  });
  const before=await profile(p);
  await p.reload();
  await p.waitForFunction(()=>window.mnemTab);
  await p.evaluate(()=>document.documentElement.style.fontSize='20px');
  await menu(p,'study');
  const study=p.locator('#v-study');
  await study.getByRole('button',{name:'Статистика'}).click();
  const repeated=study.getByRole('heading',{name:/Часто путаешь/});
  const compare=study.locator('summary:visible').filter({hasText:'Сравнить ·'});
  const mistakes=study.locator('.mistakes summary');
  const forgotten=study.getByText('Забыто',{exact:true}).locator('..').locator('b');
  const checkPairs=async()=>{
    assert(await repeated.isVisible());
    assert.deepEqual(await compare.allTextContents(),['Сравнить · Гермес и Аполлон']);
    assert.equal(await mistakes.innerText(),'Разбор ошибок · 3');
    assert.equal(await forgotten.innerText(),'3');
  };
  await checkPairs();
  await mistakes.click();
  await study.locator('.mistakes h4').first().waitFor();
  await compare.press('Enter');
  const events=study.locator('.comparison summary').filter({hasText:/^События$/});
  await events.and(p.locator(':visible')).click();
  const hero=study.locator('.comparison:visible').getByRole('button',{name:'Гермес',exact:true});
  await hero.evaluate(el=>el.scrollIntoView({block:'center'}));
  const y=await p.evaluate(()=>scrollY);
  assert(y>0);
  for(const full of [false,true]){
    await hero.press('Enter');
    await p.waitForSelector('#sheetClose');
    if(full){
      await p.click('#fullCard');
      await p.waitForSelector('#profile [data-fav=hermes]');
    }
    await p.goBack();
    await hero.and(p.locator(':focus')).waitFor();
    assert.equal(await study.locator('.mistakes h4').count(),3);
    assert.deepEqual(await events.evaluateAll(nodes=>nodes.map(el=>el.parentElement.open)),[true,false]);
    assert.equal(await p.evaluate(()=>scrollY),y);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  for(const book of ['k','m','h','t','']){
    await menu.selectBook(p,book);
    await study.getByRole('button',{name:'Статистика'}).click();
    if(!book||book==='k')await checkPairs();
    else{
      assert.equal(await forgotten.innerText(),'0');
      assert.equal(await mistakes.count(),0);
      assert.equal(await study.locator('.comparison').count(),0);
      assert.doesNotMatch(await study.textContent(),/Часто путаешь|Сравнить ·/);
    }
  }
  for(const mode of ['read','names','all']){
    await p.click('#moreMenu');
    await p.selectOption('#contextVisibility',mode);
    await p.waitForSelector('#sections',{state:'hidden'});
    if(mode==='all')await checkPairs();
    else{
      assert.equal(await study.locator('.comparison').count(),0);
      assert.doesNotMatch(await study.textContent(),/Часто путаешь|Сравнить ·/);
      if(mode==='read'){
        assert.equal(await forgotten.innerText(),'1');
        assert.equal(await mistakes.innerText(),'Разбор ошибок · 1');
        await mistakes.click();
        await study.locator('.mistakes h4').waitFor();
        assert.equal(await study.locator('.mistakes h4').innerText(),
          await p.evaluate(()=>catalog.questions.find(q=>q.key==='q-k33e').question));
      }else{
        assert.equal(await forgotten.count(),0);
        assert.equal(await mistakes.count(),0);
      }
    }
  }
  assert.deepEqual(await profile(p),before);
  assert.deepEqual(errors,[]);
  await p.close();
}

(async()=>{
  const browser=await chromium.launch();
  try{await check(browser);console.log('Offline legacy statistics, comparison return, books and access OK')}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
