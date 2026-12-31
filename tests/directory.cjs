'use strict';
const openMenu=require('./menu.cjs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');

async function check(browser,width,colorScheme){
  const page=await browser.newPage({viewport:{width,height:700},colorScheme,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForFunction(()=>window.mnemTab);
  await page.addStyleTag({content:'html {font-size:125% !important}'});
  const fit=async()=>assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll(
    'body,dialog[open],#v-cards,#profile,.directory-card,.attributes,.comparison'
  )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.className||e.tagName)),[]);
  const click=s=>page.click(s);
  const cards=()=>click('.primary-nav [data-tab=cards]');
  const profile=page.locator('#profile');
  const mode=value=>page.selectOption('#profile .directory-card select',value);
  const back=async()=>{await click('#goBack');await page.waitForSelector('#v-cards')};
  await cards();
  const view=name=>click('#directoryViews [data-view='+name+']');
  const radius=selector=>page.locator(selector).first().evaluate(e=>getComputedStyle(e).borderRadius);
  assert(await page.isVisible('.entries-cards .entry-role'));
  assert.equal(await radius('.entries-cards .portrait'),'12%');
  await view('list');
  assert.equal(await page.locator('#out .portrait').count(),0);
  await page.reload();
  await page.waitForFunction(()=>window.mnemTab);
  await page.addStyleTag({content:'html {font-size:125% !important}'});
  await cards();
  await click('#leg [data-kind=o]');
  assert(await page.isVisible('.entries-list .tile'));
  await fit();
  await page.click('#openFilters');
  await click('#clear');
  await page.click('#applyFilters');
  const kinds=()=>page.locator('#out .tile small').evaluateAll(nodes=>[...new Set(nodes.map(n=>n.innerText))]);
  assert.match(await page.locator('#out h2').first().innerText(),/Первобоги и духи/);
  assert.equal(await page.locator('#leg button:visible').count(),9);
  assert(await page.locator('#leg button').evaluateAll(buttons=>buttons.every(b=>
    b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth+1)));
  await click('#leg [data-kind=o]');
  assert.deepEqual(await kinds(),['Олимпийцы']);
  await click('#leg [data-kind=p]');
  assert.deepEqual(await kinds(),['Первобоги']);
  await page.click('#openFilters');
  await page.check('#multipleKinds');
  await page.click('#applyFilters');
  await click('#leg [data-kind=o]');
  assert.deepEqual((await kinds()).sort(),['Олимпийцы','Первобоги']);
  await page.click('#openFilters');
  await page.check('#pictured');
  await page.click('#applyFilters');
  await view('gallery');
  assert.equal(await radius('.entries-gallery .portrait'),'12%');
  await page.locator('.entries-gallery .tile').first().click();
  assert.equal(await radius('.portrait-browser .picture-frame'),'12%');
  await page.keyboard.press('Escape');
  assert.deepEqual((await kinds()).sort(),['Олимпийцы','Первобоги']);
  assert.equal(await page.locator('#out .initial').count(),0);
  await view('cards');
  const zeus=page.locator('#out [data-person=zeus]');
  await zeus.evaluate(e=>e.scrollIntoView({block:'center'}));
  const top=(await zeus.boundingBox()).y;
  await zeus.click();
  await click('#profile [data-act=family]');
  await fit();
  await click('#profile [data-act=pedigree]');
  await page.waitForSelector('#personaltree .zoom-window');
  await fit();
  await click('#profile [data-act=card]');
  await back();
  assert(await zeus.evaluate(e=>e===document.activeElement));
  assert(Math.abs((await zeus.boundingBox()).y-top)<=1);
  assert(await page.isChecked('#pictured')&&await page.isChecked('#multipleKinds'));
  await page.click('#openFilters');
  await page.uncheck('#pictured');
  await page.click('#applyFilters');
  await click('#allKinds');
  await page.click('#openFilters');
  await page.selectOption('#group','cosmos');
  await page.click('#applyFilters');
  assert.equal(await page.locator('#out section').count(),1);
  await page.click('#openFilters');
  await click('#clear');
  await page.click('#applyFilters');
  await page.click('#openFilters');
  await click('#alpha');
  await page.click('#applyFilters');
  assert.equal(await page.locator('#out section').count(),0);
  assert.equal(await page.locator('#out .tile b').first().innerText(),'Абант');
  await page.click('#openFilters');
  await click('#alpha');
  await page.click('#applyFilters');
  await fit();
  for(const [type,part] of [['places','Пещера'],['objects','Доспехи'],['m','Полифем'],['events','Побег'],['g','Циклопы']]){
    await page.selectOption('#entryKind',type);
    assert((await page.innerText('#otherEntries')).includes(part));
    if(type==='events'){
      const images=page.locator('#otherEntries [data-art]');
      const expected=require('../data/episodes.json').map(e=>'episode-'+e.id);
      assert.deepEqual(await images.evaluateAll(nodes=>nodes.map(n=>n.dataset.art)),expected);
      for(const number of [100,200,300,420,421,780,781,876,expected.length]){
        await images.nth(number-1).click();
        await page.waitForSelector('.episode[open] [data-zoom="'+expected[number-1]+'"]');
        await page.getByLabel('Закрыть эпизод').click();
      }
      await images.first().click();
      await click('.episode[open] [data-zoom=episode-escape-polyphemus]');
      await page.waitForSelector('.enlarged [data-art=episode-escape-polyphemus]');
      await fit();
      await page.keyboard.press('Escape');
      await page.getByLabel('Закрыть эпизод').click();
      for(const value of ['read','names']){
        await page.selectOption('#directoryPolicy select',value);
        assert.equal(await images.count(),0);
      }
      await page.selectOption('#directoryPolicy select','all');
    }
    if(type==='places'||type==='objects'){
      const id=type==='places'?'polyphemusCave':'achillesArmor';
      await click('#otherEntries [data-zoom='+id+']');
      await page.waitForSelector('.enlarged [data-art='+id+']');
      await page.keyboard.press('Escape');
    }
    await fit();
  }
  await page.selectOption('#entryKind','');
  await page.fill('#q','Одиссей');
  await click('#out [data-person=odysseus]');
  assert.match(await profile.innerText(),/Царь Итаки/);
  await click('#profile [data-act=books]');
  const path=await profile.locator('.biography button').allTextContents();
  assert.equal(path[0],'Эпизод · Музыкант в семье Автолика');
  assert.equal(path[1],'Эпизод · Клятва женихов Елены');
  assert.equal(path[2],'Эпизод · Телемах на борозде');
  const armor=path.indexOf('Эпизод · Спор за доспехи Ахилла');
  const song=path.indexOf('Эпизод · Песня о коне');
  assert(armor>2&&song>armor);
  assert.equal(path[song+1],'Эпизод · Побег из пещеры Полифема');
  await profile.locator('.attributes button').first().click();
  assert.match(await page.innerText('#refDialog'),/Троя/);
  await click('#closeRef');
  await fit();
  await mode('names');
  assert.equal(await profile.locator('.profile-tabs button').count(),0);
  assert(!/Итаки|Побег|Лаэрт|Спор/.test(await profile.innerText()));
  await profile.getByText('Раскрыть эту карточку').click();
  assert.match(await profile.innerText(),/Царь Итаки/);
  await back();
  await click('#out [data-person=odysseus]');
  assert(!/Итаки|Побег/.test(await profile.innerText()));
  await mode('read');
  assert(!await profile.locator('.biography,.attributes').count());
  await openMenu(page,'settings');
  await click('#readingSettings [data-book=k]');
  await page.locator('.chapter-checklist input').nth(122).check();
  await page.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 1 из")');
  await click('#chapterProgress button:has-text("Готово")');
  await click('#closeOptions');
  await click('#profile [data-act=books]');
  assert.match(await profile.innerText(),/Побег/);
  assert.match(await profile.innerText(),/Организует побег/);
  assert(!/Автолика|Клятва женихов|Спор|Лаэрт/.test(await profile.innerText()));
  assert.deepEqual(await profile.locator('.biography button').allTextContents(),[
    'Эпизод · Побег из пещеры Полифема','Эпизод · Подарок повелителя ветров','Эпизод · Возвращение к Эолу',
    'Эпизод · Пленники Кирки','Эпизод · Приказ у мачты','Эпизод · Нарушенный запрет Гелиоса',
    'Эпизод · Над водоворотом Харибды'
  ]);
  await profile.getByText('Эпизод · Побег из пещеры Полифема').click();
  await page.locator('.episode').getByText('Полифем (киклоп)',{exact:true}).click();
  const sheet=page.locator('.person-sheet[open]:not(.episode)');
  assert.match(await sheet.innerText(),/охраняет выход/);
  assert(!/Галатею/.test(await sheet.innerText()));
  assert.equal(await profile.locator('[data-act=pedigree],[data-act=family]').count(),0);
  assert.equal(await sheet.locator('#centerTree').count(),0);
  const position=await page.locator('.episode').evaluate(e=>e.scrollTop);
  await click('#fullCard');
  await page.waitForSelector('#profile h2:has-text("Полифем")');
  await click('#goBack');
  await page.waitForSelector('.episode[open]');
  assert.equal(await page.locator('.episode').evaluate(e=>e.scrollTop),position);
  assert(await page.isVisible('#profile [data-act=books][aria-pressed=true]'));
  await page.locator('.episode').getByText('Полифем (киклоп)',{exact:true}).click();
  await sheet.getByText('Раскрыть эту карточку').click();
  assert.match(await sheet.innerText(),/Галатею/);
  await sheet.getByText('Снова скрыть').click();
  assert(!/Галатею/.test(await sheet.innerText()));
  await sheet.getByText('Эпизод · Побег из пещеры Полифема').click();
  assert.equal(await sheet.count(),0);
  assert.equal(await page.locator('.episode[open]').count(),1);
  await page.getByLabel('Закрыть эпизод').click();
  await mode('all');
  await back();
  await page.fill('#q','Аякс');
  await click('#out [data-person=ajax]');
  await click('#profile .manual-compare summary');
  const manual=profile.locator('.manual-compare');
  await manual.locator('input').fill('аякс');
  const pair=manual.locator('.comparison');
  assert.match(await pair.innerText(),/Различие · отец/);
  assert.deepEqual(await pair.locator('strong').allTextContents().then(values=>values.slice(0,4)),
    ['Царевич Саламина («Троя»)','Царевич Локриды («Троя»)','Теламон («Троя»)','Оилей («Троя»)']);
  assert((await pair.innerText()).includes('Главка («Троя»)\nПерибея («Герои»)'));
  assert.equal(await manual.locator('option[value=ajax]').count(),0);
  await fit();
  await pair.getByText('Эант (Аякс Малый)').click();
  await click('#sheetClose');
  assert(await pair.getByText('Эант (Аякс Малый)').evaluate(e=>e===document.activeElement));
  await pair.getByText('Эант (Аякс Малый)').click();
  await click('#fullCard');
  await click('#goBack');
  await pair.waitFor();
  assert.equal(await manual.locator('input').inputValue(),'аякс');
  assert.match(await pair.innerText(),/Различие · отец/);
  await manual.locator('input').fill('абракадабра');
  assert(await manual.locator('select').isDisabled());
  assert.equal(await pair.count(),0);
  await manual.locator('input').fill('');
  await manual.locator('select').selectOption('odysseus');
  assert.match(await pair.innerText(),/Царь Итаки/);
  await openMenu.selectBook(page,'t');
  await click('#profile .manual-compare summary');
  await manual.locator('select').selectOption('ajaxL');
  assert(!/Перибея|Герои/.test(await pair.innerText()));
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Directory OK',width,colorScheme);
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const width of [320,375,430])for(const theme of ['light','dark'])await check(browser,width,theme);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
