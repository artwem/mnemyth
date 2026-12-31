'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');

const featured={
  k:'heracles zeus perseus theseus prometheus odysseus',
  m:'zeus hera prometheus gaia cronus rhea',
  h:'perseus heracles theseus jason medea atalanta',
  t:'achilles hector odysseus paris patroclus agamemnon',
  '':'zeus athena achilles hera heracles odysseus'
};

async function markChapters(page){
  await menu(page,'settings','protection');
  for(const [book,title] of Object.entries({
    k:'ПРОИСХОЖДЕНИЕ МИРА И БОГОВ',m:'Тройняшки',h:'Мужчины',t:'Троянцы и их союзники'
  })){
    await page.click('#readingSettings [data-book='+book+']');
    await page.locator('.chapter-checklist').getByLabel(title,{exact:true}).check();
    await page.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 1 из")');
    await page.click('#chapterProgress button:has-text("Готово")');
  }
  await page.click('#closeOptions');
}

// Состав сверяем с отсылками и фактами, независимо от фильтров каталога.
function expected({book,policy,done}){
  const known=new Set(catalog.facts.filter(f=>(!book||f.book===book)&&f.chapters?.length&&
    f.chapters.every(key=>done.includes(key))).flatMap(f=>f.people));
  const inBook=r=>!book||r.b===book;
  return DATA.people.filter(p=>(!book||p.refs.some(inBook))&&
    (policy!=='read'||known.has(p.id)||p.refs.some(r=>inBook(r)&&done.includes(chapterKey(r.b,r.f,r.anchor)))))
    .map(p=>p.id);
}

function inspect({policy,view,first}){
  const restricted=policy!=='all';
  const ids=[],errors=[];
  let previous='';
  for(const tile of document.querySelectorAll('#out .tile')){
    const id=tile.dataset.person,p=D[id];
    ids.push(id);
    const name=restricted?p.name.split(' (')[0]:p.name;
    if(ids.length>first.length){
      if(name.localeCompare(previous,'ru')<0)errors.push(id+' порядок');
      previous=name;
    }
    const role=!restricted&&view==='list'?p.role:'';
    if(tile.querySelector('b')?.textContent!==name)errors.push(id+' имя');
    if((tile.querySelector('.entry-role')?.textContent||'')!==role)errors.push(id+' роль');
    if(restricted?!tile.querySelector('.initial'):tile.querySelector('[data-art]')?.dataset.art!==id)
      errors.push(id+' портрет');
  }
  if(restricted&&document.querySelector('#out [data-art],#out h2,#out .entry-role,#out [data-zoom]'))
    errors.push('раскрыты детали');
  return {ids,errors};
}

async function check(browser,partial){
  const page=await browser.newPage({offline:true,viewport:{width:375,height:670},
    colorScheme:partial?'dark':'light',reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  if(partial)await markChapters(page);
  const done=(await profile(page)).learning?.done||[];
  assert.equal(done.length,partial?4:0);
  await page.click('.primary-nav [data-tab=cards]');
  for(const [book,order] of Object.entries(featured)){
    await menu.selectBook(page,book);
    for(const policy of ['all','names','read']){
      const label=[book||'all books',policy,partial?'partial':'empty'].join(' ');
      await page.click('#openFilters');
      await page.selectOption('#directoryPolicy select',policy);
      await page.click('#applyFilters');
      assert.equal(await page.inputValue('#contextVisibility'),policy,label);
      const allowed=await page.evaluate(expected,{book,policy,done});
      const first=order.split(' ').filter(id=>allowed.includes(id));
      if(policy!=='read')assert.equal(first.length,6,label);
      if(partial&&policy==='read')assert(allowed.length>0,label);
      for(const view of ['gallery','list']){
        await page.click('#directoryViews [data-view='+view+']');
        const result=await page.evaluate(inspect,{policy,view,first});
        assert.deepEqual(result.errors,[],label);
        assert.deepEqual(result.ids.slice(0,first.length),first,label);
        assert.deepEqual(result.ids.sort(),allowed.sort(),label);
      }
      if(!allowed.length){
        assert.match(await page.innerText('#out'),/глав/i);
        await page.click('#out button');
        const target=book?'[data-book='+book+']':'button:first-child';
        await page.waitForSelector('#readingSettings '+target+':focus');
        await page.keyboard.press('Enter');
        await page.waitForSelector('#chapterProgress .chapter-checklist input');
        await page.click('#chapterProgress button:has-text("Готово")');
        await page.click('#closeOptions');
      }
      assert.equal(await page.evaluate(()=>{
        const group=document.querySelector('#directorySort option[value=group]');
        return !!group&&!group.hidden&&!group.disabled;
      }),policy==='all',label);
      await page.click('#openFilters');
      assert.equal(await page.isVisible('#group'),policy==='all',label);
      await page.click('#closeFilters');
      if(!book&&allowed.length){
        await page.fill('#q','царь Итаки');
        if(policy==='all'){
          assert(await page.isVisible('#out [data-person=odysseus]'));
          await page.fill('#q','');
        }else{
          assert.equal(await page.locator('#out .tile').count(),0);
          assert.match(await page.innerText('#out'),/совпадений нет/i);
          await page.click('#out button');
          assert.equal(await page.inputValue('#q'),'');
          assert.equal(await page.locator('#out .tile').count(),allowed.length);
          assert.equal(await page.inputValue('#contextVisibility'),policy);
        }
      }
      console.log(label,allowed.length);
    }
  }
  assert.deepEqual((await profile(page)).learning?.done||[],done);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch();
  try{for(const partial of [false,true])await check(browser,partial)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
