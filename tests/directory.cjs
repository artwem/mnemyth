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
  const kinds=()=>page.locator('#out .tile small').evaluateAll(nodes=>[...new Set(nodes.map(n=>n.innerText))]);
  assert.match(await page.locator('#out h2').first().innerText(),/Первобоги и духи/);
  assert.equal(await page.locator('#leg button:visible').count(),9);
  assert(await page.locator('#leg button').evaluateAll(buttons=>buttons.every(b=>
    b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth+1)));
  await click('#leg [data-kind=o]');
  assert.deepEqual(await kinds(),['Олимпийцы']);
  await click('#leg [data-kind=p]');
  assert.deepEqual(await kinds(),['Первобоги']);
  await page.check('#multipleKinds');
  await click('#leg [data-kind=o]');
  assert.deepEqual((await kinds()).sort(),['Олимпийцы','Первобоги']);
  await click('#allKinds');
  await page.selectOption('#group','cosmos');
  assert.equal(await page.locator('#out section').count(),1);
  await click('#clear');
  await click('#alpha');
  assert.equal(await page.locator('#out section').count(),0);
  assert.equal(await page.locator('#out .tile b').first().innerText(),'Абант');
  await click('#alpha');
  await fit();
  for(const [type,part] of [['places','Пещера'],['objects','Доспехи'],['m','Полифем'],['events','Побег'],['g','Циклопы']]){
    await page.selectOption('#entryKind',type);
    assert((await page.innerText('#otherEntries')).includes(part));
    await fit();
  }
  await page.selectOption('#entryKind','');
  await page.fill('#q','Одиссей');
  await click('#out [data-person=odysseus]');
  assert.match(await profile.innerText(),/Царь Итаки/);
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
  await sheet.getByText('Раскрыть эту карточку').click();
  assert.match(await sheet.innerText(),/Галатею/);
  await sheet.getByText('Снова скрыть').click();
  assert(!/Галатею/.test(await sheet.innerText()));
  await sheet.locator('.biography button').click();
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
  await manual.locator('input').fill('абракадабра');
  assert(await manual.locator('select').isDisabled());
  assert.equal(await pair.count(),0);
  await manual.locator('input').fill('');
  await manual.locator('select').selectOption('odysseus');
  assert.match(await pair.innerText(),/Царь Итаки/);
  await page.selectOption('#book','t');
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
