'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const menu=require('./menu.cjs');

async function check(browser,entry){
  const page=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:375,height:670},reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const find=s=>page.locator(s);
  const focused=target=>target.and(find(':focus')).waitFor();
  const bounds=target=>target.evaluate(e=>{
    const r=e.getBoundingClientRect();
    return [Math.round(r.top),Math.round(r.bottom)];
  });
  const position=target=>target.evaluate(e=>[scrollY,Math.round(e.getBoundingClientRect().top)]);
  const profile=find('#profile .identity h2');
  const sheet=find('.person-sheet[open]:not(.episode)');
  async function preview(link,name,buttonBack=false){
    await link.waitFor();
    if(entry!=='book')await link.evaluate(e=>e.scrollIntoView({block:'center'}));
    const before=await position(link);
    const restored=async()=>{
      await focused(link);
      assert.deepEqual(await position(link),before,name);
      assert.equal(await sheet.count(),0);
    };
    await link.click();
    assert.equal(await sheet.locator('#sheetTitle').innerText(),name);
    const role=await bounds(sheet.locator('.card-role'));
    const note=await bounds(sheet.locator('.note'));
    assert(role[1]<=note[0],name);
    for(const action of ['[data-fav]','#fullCard','#centerTree','.person-views button:last-child']){
      assert((await bounds(sheet.locator(action)))[1]<=role[0],name+' '+action);
    }
    await page.keyboard.press('Escape');
    await restored();
    await link.click();
    await sheet.locator('#fullCard').click();
    assert.equal(await profile.innerText(),name);
    if(buttonBack)await page.click('.back-to-text');
    else await page.goBack();
    await restored();
    console.log(name,'возврат',before,'роль',role,'описание',note);
  }
  try{
    await page.goto(pathToFileURL('index.html').href);
    await page.waitForSelector('#featured');
    if(entry==='book'){
      const file=fs.readdirSync('books').find(name=>name.startsWith('K')&&name.endsWith('.epub'));
      assert(file,'Для --books нужен EPUB Куна');
      await menu(page,'library');
      await page.setInputFiles('#importEPUB','books/'+file);
      await find('#readerStatus').filter({hasText:'Точные отсылки доступны'}).waitFor();
      await page.click('.brand');
      await page.fill('#homeSearch','отец Ахилла');
      const source=find('#globalResults [data-source-book=k]');
      const back=find('.reader-nav #studyReturn');
      for(const buttons of [false,true]){
        await source.waitFor();
        await source.evaluate(e=>e.scrollIntoView({block:'center'}));
        const start=await position(source);
        await source.click();
        const link=find('#readerContent .target[data-para="41"] .name-link').filter({hasText:'Пелея'}).first();
        await preview(link,'Пелей',buttons);
        assert.equal(await back.innerText(),'← Назад к источнику');
        assert(await back.isVisible());
        if(buttons)await back.click();
        else await page.goBack();
        await focused(source);
        assert.equal(await page.inputValue('#homeSearch'),'отец Ахилла');
        assert.deepEqual(await position(source),start);
      }
    }else{
      let hero;
      if(entry==='gallery'){
        await page.click('.primary-nav [data-tab=cards]');
        hero=find('#out [data-person=achilles]');
      }else{
        await page.fill('#homeSearch','Ахилл');
        hero=find('#globalResults [data-key=achilles]');
        if(entry==='recent'){
          await hero.click();
          await profile.waitFor();
          await page.goBack();
          await focused(hero);
          await page.click('#clearGlobal');
          await page.reload();
          hero=find('#homeList [data-key=achilles]');
        }
      }
      await hero.waitFor();
      const start=await position(hero);
      await hero.click();
      assert.equal(await profile.innerText(),'Ахилл');
      assert.equal(await sheet.count(),0);
      const role=await bounds(find('#profile .card-role'));
      const note=await bounds(find('#profile .note'));
      console.log(entry,start,'портрет',await bounds(find('#profile .identity .portrait')),'имя',await bounds(profile),'роль',role,'описание',note);
      assert(role[1]<=note[0]&&note[0]<(await bounds(find('.primary-nav')))[0]);
      assert(note[1]<=(await bounds(find('#profile .profile-links')))[0]);
      assert.equal(await find('#profile .biography,#profile .attributes,#profile .profile-tabs').count(),0);
      assert.doesNotMatch(await find('#profile').innerText(),/освоено/i);
      const episodes=find('#profile .directory-card>.control').filter({hasText:'Эпизод ·'});
      assert.deepEqual(await episodes.allTextContents(),[
        'Эпизод · Ссора из-за Брисеиды','Эпизод · Последний бой Гектора','Эпизод · Стрела Париса'
      ]);
      if(entry==='search'){
        const quiz=find('#profile').getByRole('button',{name:'Проверить себя',exact:true});
        await quiz.click();
        await find('#v-study').waitFor();
        assert.match(await find('#v-study').innerText(),/Ахилл/);
        await page.goBack();
        await focused(quiz);
      }
      if(entry==='gallery'){
        await preview(find('#profile .note [data-note-name=Гектора]'),'Гектор');
        await preview(find('#profile .person-row[data-person=peleus]'),'Пелей');
        const great=find('#profile .person-views').getByText('Великое древо',{exact:true});
        const checkMap=async id=>{
          await page.waitForSelector('#v-great .olive-detail');
          const state=await find('#v-great').evaluate(root=>root.snapshot());
          assert.equal(state.id,id);
          assert(state.fitting);
          await page.goBack();
        };
        await great.click();
        await checkMap('achilles');
        await focused(great);
        const controls=await great.boundingBox();
        const tree=find('#profile [data-act=pedigree]');
        await tree.click();
        assert.deepEqual(await great.boundingBox(),controls);
        await great.click();
        await checkMap('achilles');
        await focused(great);
        const father=find('#personaltree [data-person=peleus]').first();
        await father.click();
        await sheet.getByText('Великое древо',{exact:true}).click();
        await checkMap('peleus');
        await focused(father);
        const branch=find('#personaltree [data-expand=peleus]');
        await branch.click();
        await preview(find('#personaltree [data-person=aeacus]').first(),'Эак');
        assert.equal(await branch.getAttribute('aria-expanded'),'true');
        await page.goBack();
        await focused(tree);
      }
      await page.goBack();
      await focused(hero);
      assert.deepEqual(await position(hero),start);
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const entry of ['search','recent','gallery'])await check(browser,entry);
    if(process.argv.includes('--books'))await check(browser,'book');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
