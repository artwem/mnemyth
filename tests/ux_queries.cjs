'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const menu=require('./menu.cjs');
const rows=[...require('./ux_names.cjs'),...require('./ux_family.cjs'),...require('./ux_stories.cjs')];
const queries=[...new Set(rows.map(r=>r[1]))];
const scopes=['','k','m','h','t'];
const limits={empty:1,first:1,top:3,choice:10,why:5,answer:4};
const baseline=__dirname+'/ux_c52b0c6.tsv';
const filter=process.argv[2];
const selected=filter?[filter]:queries;

function validate(rows){
  const atlas=Atlas.select();
  for(const [,q,books,rule,targets,reason] of rows){
    if(!reason||!books||(!targets&&rule!=='empty'))throw Error(q);
    for(const b of books)for(const id of targets.split(/[ |]/).filter(Boolean)){
      const key=id.slice(id.indexOf(':')+1).replaceAll('_',' ');
      const valid=id.startsWith('person:')?DATA.people.find(p=>p.id===key)?.refs.some(r=>r.b===b):
        id.startsWith('place:')?atlas.card(key)?.mentions.some(m=>m.book===b):
        id.startsWith('fact:')?catalog.facts.some(f=>f.key===key&&f.book===b):
        id.startsWith('episode:')&&window.testIndex.episodes.select(b,[],false).byId.has(key);
      if(!valid)throw Error([q,b,id].join(' / '));
    }
  }
}

function expectations(q,book){
  const cases=rows.filter(r=>r[1]===q&&(!book||r[2].includes(book)));
  if(!cases.length)return {rule:'scope',targets:[]};
  const rule=cases[0][3];
  const targets=cases.map(r=>r[4].split(' ').filter(Boolean));
  // В общей выдаче достаточно любой разрешённой версии сцены. Для тёзок
  // и разных родителей сохраняем все цели вместе с их книжной привязкой.
  if(rule==='why')return {rule,targets:targets[0].map((_,i)=>[...new Set(targets.flatMap(t=>t[i].split('|')))].join('|'))};
  return {rule,targets:[...new Set(targets.flat())]};
}

function check(q,book,hits){
  const {rule,targets}=expectations(q,book);
  const first=hits.slice(0,limits[rule]||3);
  const issues=[];
  if(rule==='empty'&&hits.length)issues.push('ожидалась пустая выдача');
  for(const target of targets){
    const matches=first.filter(h=>target.split('|').includes(h.id));
    if(rule==='answer'){
      const versions=rows.filter(r=>r[1]===q&&r[4]===target).map(r=>r[2]).join('');
      if(!matches.some(h=>h.answer&&[...(book||versions)].every(b=>h.books.includes(b))))
        issues.push('нет прямого ответа '+target+' ('+(book||versions)+')');
    }else if(!matches.length)issues.push('нет '+target);
    if(rule==='why'&&!matches.some(h=>/лабиринт/i.test(h.detail)))issues.push('нет пояснения '+target.split(':')[0]);
  }
  for(const h of hits.filter(h=>h.answer)){
    assert(rule!=='choice'&&rule!=='scope',q+' неожиданный однозначный ответ '+h.id);
    if(rule==='answer'){
      const versions=rows.filter(r=>r[1]===q&&r[4]===h.id).map(r=>r[2]).join('');
      assert(targets.includes(h.id)&&h.books&&[...h.books].every(b=>versions.includes(b)&&(!book||book===b)),
        q+' ложный ответ или версия '+h.id+' '+h.books);
    }
  }
  if(q==='отец Ахилла')assert(!hits.some(h=>h.id==='person:amyntor'&&/отец Ахилла(?![а-яё])/iu.test(h.detail)));
  if(['возлюбленный Ахилла','любовница Ареса'].includes(q))
    assert(!hits.some(h=>h.answer&&/супруг|брак|муж |жена /i.test(h.detail)),q);
  return {issues,actual:hits.slice(0,Math.max(3,limits[rule]||0)).map(h=>h.id).join(' ')||'—'};
}

// Наблюдаем вызовы настоящего индекса, включая результаты под «Показать ещё».
// Порядок на экране читаем отдельно из DOM, без пересортировки по score.
function observe(){
  const build=atlasSearch.build;
  atlasSearch.build=options=>{
    const index=build(options);
    window.testIndex=options;
    const find=index.find;
    index.find=q=>window.testHits=find(q);
    return index;
  };
}

function batch({book,mode,done,selected}){
  const input=document.querySelector('#homeSearch');
  const results=document.querySelector('#globalResults');
  const read=mode==='read',restricted=mode!=='all';
  const allowed=x=>(!book||x.book===book)&&(!read||x.chapters?.length&&x.chapters.every(c=>done.includes(c)));
  const facts=catalog.facts.filter(allowed);
  const visible=new Set(facts.map(f=>f.key));
  const known=new Set(facts.flatMap(f=>f.people));
  const people=new Set(DATA.people.filter(p=>(!book||p.refs.some(r=>r.b===book))&&
    (!read||known.has(p.id)||p.refs.some(r=>(!book||r.b===book)&&done.includes(chapterKey(r.b,r.f,r.anchor))))).map(p=>p.id));
  const atlas=Atlas.select();
  const output={};
  let episodes,questions;
  for(const q of selected){
    const requireHit=(ok,id)=>{if(!ok)throw Error([book||'*',mode,done,q,id].join(' / '))};
    input.value=q;
    window.testHits=null;
    input.dispatchEvent(new Event('input',{bubbles:true}));
    const index=window.testIndex;
    requireHit(window.testHits&&index.book===book&&!!index.safe===read&&!!index.namesOnly===(mode==='names'),'индекс');
    episodes??=index.episodes.select(book,done,read).byId;
    questions??=new Set(index.questions.filter(allowed).filter(x=>!x.source||visible.has(x.source))
      .filter(x=>!read||(x.refs||[x.ref]).every(r=>r?.f&&done.includes(chapterKey(r.b,r.f,r.anchor)))).map(x=>x.key));
    for(const hit of window.testHits){
      const {type,key}=hit;
      if(mode==='names')requireHit(type==='person'&&!hit.detail,key);
      if(type==='person')requireHit(people.has(key)&&(!restricted||!hit.title.includes(' ('))&&
        (!read||!hit.detail||facts.some(f=>f.people.includes(key)&&hit.detail.includes(f.fact))),key);
      else if(type==='relation')requireHit(!restricted&&key.split(':').slice(0,2).every(id=>people.has(id)),key);
      else if(type==='episode')requireHit(episodes.has(key),key);
      else if(type==='fact')requireHit(visible.has(key),key);
      else requireHit(type==='question'&&questions.has(key),key);
    }
    if(restricted){
      requireHit(!results.querySelector('img,svg,[data-art]'),'изображение');
      requireHit(!results.querySelector('[data-answer],[data-books],.search-sources'),'ответ или источник');
    }
    const shown=[...results.querySelectorAll('.search-hit')];
    for(const places of results.querySelectorAll('[data-type=place]')){
      for(let more; (more=places.querySelector('button:not(.search-hit)'));){
        const before=places.childElementCount;
        more.click();
        requireHit(places.childElementCount>before||!more.isConnected,'раскрытие мест');
      }
      for(const el of places.querySelectorAll('.search-hit')||[]){
        const key=el.dataset.key;
        requireHit(!read&&atlas.card(key).mentions.some(m=>!book||m.book===book),key);
        if(restricted)requireHit(el.textContent===key+'Атлас · есть спойлеры',key);
      }
    }
    output[q]=shown.map(el=>{
      const type=el.closest('[data-type]').dataset.type,key=el.dataset.key;
      const detail=el.querySelector('span')?.textContent||'';
      if(el.hasAttribute('data-answer')||el.dataset.books){
        const books=el.dataset.books;
        const sources=el.nextElementSibling;
        requireHit(type==='person'&&people.has(key)&&el.querySelector('strong').innerText===D[key].name,key);
        requireHit(detail&&books&&[...books].every(b=>B[b]&&(!book||b===book)),key+' книги');
        requireHit(el.querySelector('.source-books')?.innerText===[...books].map(b=>B[b]).join(' · '),key+' подпись');
        requireHit(sources?.matches('.search-sources')&&
          [...sources.querySelectorAll('button')].map(btn=>btn.dataset.sourceBook).join('')===books,key+' источники');
        if(el.hasAttribute('data-answer')){
          requireHit(/^Ответ/.test(el.closest('[data-type]').querySelector('h2').innerText),key+' заголовок');
          const expected=norm(q).replace(/^кто /,'').replace(/^любовница /,'возлюбленная ');
          requireHit(norm(detail).replace(/[()]/g,'').replace('-',' ')===expected,key+' родство');
        }
      }
      if(restricted&&type!=='place'){
        const hit=window.testHits.find(h=>h.type===type&&h.key===key);
        requireHit(hit&&detail===(hit.detail||'')&&el.textContent===(hit.book?B[hit.book]+' · ':'')+hit.title+detail,key);
      }
      return {id:type+':'+key.replaceAll(' ','_'),detail,answer:el.hasAttribute('data-answer'),books:el.dataset.books||''};
    });
  }
  return output;
}

async function run(browser,partial){
  const page=await browser.newPage({offline:true,viewport:{width:375,height:670},colorScheme:'light',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  let done=[];
  if(partial){
    await menu(page,'settings','protection');
    await page.click('#readingSettings [data-book=k]');
    await page.locator('.chapter-checklist input').nth(122).check();
    await page.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 1 из")');
    await page.click('#chapterProgress button:has-text("Готово")');
    await page.click('#closeOptions');
    done=(await require('./profile.cjs').profile(page)).learning.done;
    assert.equal(done.length,1);
  }
  await page.evaluate(observe);
  const normal={};
  for(const book of scopes){
    if(book)await menu.selectBook(page,book);
    for(const mode of ['all','names','read']){
      await page.click('#moreMenu');
      await page.selectOption('#contextVisibility',mode);
      await page.waitForSelector('#sections',{state:'hidden'});
      const hits=await page.evaluate(batch,{book,mode,done,selected});
      if(!partial&&!book&&mode==='all')await page.evaluate(validate,rows);
      if(mode==='all')normal[book]=hits;
      if(mode==='read'&&selected.includes('Одиссей Полифем')){
        assert.equal(hits['Одиссей Полифем'].some(h=>h.id==='episode:escape-polyphemus'),partial&&(!book||book==='k'));
      }
    }
  }
  assert.deepEqual(errors,[]);
  await page.close();
  return normal;
}

async function main(){
  assert(queries.length>=50&&queries.length<=100&&(!filter||queries.includes(filter)));
  const browser=await chromium.launch();
  let normal;
  try{
    normal=await run(browser,false);
    assert.deepEqual(await run(browser,true),normal);
  }finally{await browser.close()}
  const original=new Set(fs.readFileSync(baseline,'utf8').trim().split(/\r?\n/));
  const groups={};
  let changed=0,known=0,ok=0,combined=0;
  for(const q of selected){
    const group=rows.find(r=>r[1]===q)[0];
    const counts=groups[group]??={queries:0,ok:0,known:0,scope:0,changed:0};
    counts.queries++;
    for(const book of scopes){
      const {issues,actual}=check(q,book,normal[book][q]);
      const {rule}=expectations(q,book);
      const line=[q,book||'*',rule,issues.join(', ')||'OK',actual].join('\t');
      const status=!issues.length?(rule==='scope'?'scope':'ok'):original.has(line)?'known':'changed';
      counts[status]++;
      if(status==='changed')changed++;
      if(status==='known')known++;
      if(status==='ok'){ok++;if(!book)combined++}
      if(issues.length||filter)console.log(status,line);
    }
  }
  console.table(groups);
  console.log(selected.length,'запросов × 5 областей × 3 режима × 2 профиля, новых расхождений',changed);
  console.log('Все книги вместе',combined,'из',selected.length,'· критерии по областям',ok,'· только область',selected.length*scopes.length-ok-known-changed);
  assert.equal(changed+known,0);
}
main().catch(e=>{console.error(e);process.exitCode=1});
