const openMenu=require('./menu.cjs');
async function reveal(page){
 await page.locator('#v-study:not([inert])').waitFor();
 const button=page.getByRole('button',{name:'Показать варианты',exact:true});
 if(await button.isVisible()){
   await button.click();
   await page.locator('.learn-answer:enabled').first().waitFor();
 }
}
const {profile,failOnce}=require('./profile.cjs');
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
async function checkEdition(p){
 await openMenu(p,'settings','data');
 const position={b:'k',file:'previous-edition.xhtml',anchor:'old',p:12345,chapter:42};
 const copy={version:2,favorites:[],positions:{k:position},bookmarks:[],
   learning:null,font:19,links:true,theme:null,bookScope:'k'};
 const importCopy=()=>p.locator('.backup input').setInputFiles({
   name:'copy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(copy))
 });
 const snapshot=()=>profile(p);
 const before=await snapshot();
 let prompted=false;
 const reject=dialog=>{prompted=true;return dialog.dismiss()};
 p.on('dialog',reject);
 await importCopy();
 await p.getByText(/Не удалось восстановить/).waitFor();
 p.off('dialog',reject);
 assert.equal(prompted,false);
 assert.deepEqual(await snapshot(),before);

 position.chapter='Глава из прежнего издания';
 copy.bookmarks.push({...position,label:'Старая закладка'});
 p.once('dialog',dialog=>dialog.accept());
 await Promise.all([p.waitForEvent('load'),importCopy()]);
 await openMenu(p,'library');
 await p.locator('#bookList .mnem-book:has-text("Глава из прежнего издания") .primary').click();
 await p.locator('#reader').waitFor();
 const status=p.locator('#readerStatus');
 assert.match(await status.textContent(),/нет нужной главы.*Открыто начало книги/);
 assert.equal(await p.inputValue('#chapterSelect'),'0');
 const saved=(await snapshot()).positions.k;
 assert.notEqual(saved.file,position.file);
 assert.notEqual(saved.anchor,position.anchor);
 assert.equal(saved.p,1);
 await p.click('#nextChapter');
 await p.waitForFunction(()=>document.querySelector('#chapterSelect').value==='1');
 assert.equal(await status.textContent(),'');
 await openMenu(p,'library');
 await p.click('#v-library details:has(#marks) summary');
 await p.getByText('Старая закладка',{exact:true}).click();
 await p.waitForFunction(()=>document.querySelector('#chapterSelect').value==='0');
 assert.match(await status.textContent(),/Открыто начало книги/);
 assert.deepEqual((await snapshot()).bookmarks,copy.bookmarks);
 console.log('Invalid backup, missing chapter and bookmark OK');
}
async function checkBookSearch(p){
 const home=()=>p.click('header .brand');
 await home();
 await openMenu.selectBook(p,'k');
 await p.fill('#homeSearch','Прометей');
 await p.click('#searchFilters summary');
 await p.selectOption('#resultKind','book');
 const hits=p.locator('#globalResults [data-type=book] .search-hit');
 const ready=()=>p.waitForFunction(()=>!document.querySelector('#globalCount').textContent.includes('Ищу'));
 await hits.first().waitFor();
 await p.selectOption('#visibility','read');
 await ready();
 assert.equal(await hits.count(),0);
 await openMenu(p,'settings','protection');
 await p.click('#readingSettings [data-book=k]');
 await p.locator('.chapter-checklist input').nth(25).check();
 await p.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 1 из")');
 await p.click('#chapterProgress button:has-text("Готово")');
 await p.click('#closeOptions');
 await hits.first().waitFor();
 await p.click('[data-type=book] .control');
 const target=hits.nth(6);
 assert((await hits.locator('strong').allTextContents()).every(t=>t==='Кун · ПРОМЕТЕЙ'));
 await target.evaluate(e=>e.scrollIntoView({block:'center'}));
 const y=await p.evaluate(()=>scrollY);
 assert(y>0);
 await target.click();
 await p.waitForSelector('#readerContent mark');
 assert.match(await p.innerText('#readerContent mark >> nth=0'),/промете/i);
 await p.click('#backToSearch');
 await p.waitForFunction(()=>document.activeElement.matches('#globalResults .search-hit'));
 assert(await target.evaluate(e=>document.activeElement===e));
 assert.equal(await p.evaluate(()=>scrollY),y);
 await p.click('.primary-nav [data-tab=cards]');
 await p.click('#findAtlas');
 await p.fill('#homeSearch','Прометей');
 await p.click('#searchFilters summary');
 await p.selectOption('#resultKind','book');
 await hits.first().waitFor();
 await p.click('[data-type=book] .control');
 await target.click();
 await p.waitForSelector('#readerContent mark');
 await p.click('#backToSearch');
 await p.waitForSelector('#atlasSearchPanel[open]');
 await target.waitFor();
 assert(await target.evaluate(e=>document.activeElement===e));
 await p.click('#closeAtlasSearch');
 await p.waitForSelector('#v-cards');
 await home();
 await ready();
 await openMenu(p,'settings','protection');
 await p.click('#readingSettings [data-book=k]');
 await p.locator('.chapter-checklist input').nth(25).uncheck();
 await p.waitForSelector('#chapterProgress [aria-live]:has-text("Прочитано 0 из")');
 await p.click('#chapterProgress button:has-text("Готово")');
 await p.click('#closeOptions');
 await ready();
 assert.equal(await hits.count(),0);
 console.log('Read-only EPUB search, return and removal OK');
 await p.selectOption('#visibility','all');
 await p.selectOption('#resultKind','episode');
 await p.fill('#homeSearch','Одиссей Полифем');
 await p.click('[data-key=escape-polyphemus]');
 await p.locator('.episode').getByLabel(/абзац 31/).first().click();
 await p.waitForSelector('#readerContent .target[data-para="31"]');
 assert.match(await p.innerText('#readerContent .target'),/Посейдона/);
 await p.click('#studyReturn');
 await p.waitForSelector('.episode[open][data-episode=escape-polyphemus]');
 await p.getByLabel('Закрыть эпизод').click();
 await p.click('.primary-nav [data-tab=facts]');
 await p.click('.story-navigation button:has-text("Детали")');
 await p.fill('#v-facts input','Сокровища, которые сдули надежду');
 await p.click('[data-fact=o4] button:has-text("Эпизод")');
 await p.click('[data-next=return-aeolus-k]');
 await p.click('.episode[open] summary');
 await p.getByLabel(/абзац 34/).click();
 await p.waitForSelector('#readerContent .target[data-para="34"]');
 await p.click('#studyReturn');
 await p.waitForSelector('.episode[open] details[open]');
 await p.getByLabel('Назад к эпизоду').click();
 await p.getByLabel('Закрыть эпизод').click();
 await p.waitForSelector('#v-facts [data-fact=o4]');
 console.log('Fact, consequence, exact EPUB paragraph and back OK');
 await p.click('.primary-nav [data-tab=cards]');
 await p.fill('#q','Одиссей');
 await p.click('#out [data-person=odysseus]');
 await p.click('#profile [data-act=books]');
 await p.locator('#profile .attributes button').first().click();
 await p.click('#readRef');
 await p.waitForSelector('#readerContent .target');
 await p.goBack();
 await p.waitForSelector('#profile [data-section=books]');
 await p.click('#goBack');
 await p.waitForSelector('#profile [data-act=books]');
 await p.click('#goBack');
 await p.waitForSelector('#v-cards');
 assert.equal(await p.inputValue('#q'),'Одиссей');
 console.log('Directory, book source and back OK');
}
async function checkNamesakes(p){
 await p.click('.primary-nav [data-tab=home]');
 await openMenu.selectBook(p,'');
 for(const [rid,word,title] of [
   ['m-id136-11',/^Ариадна$/i,null],
   ['h-id32-210',/^Алкиона$/i,'Алкиона (жена Кеика)'],
   ['h-id117-45',/^Ливии$/i,'Ливия'],
   ['t-id79-57',/^Иолай$/i,'Протесилай'],
   ['t-id30-33',/^Аргос$/i,'Аргус (пёс)'],
   ['t-id59-169',/^Феба$/i,'Аполлон'],
   ['k-id31-67',/^Эола$/i,'Эол (хранитель ветров)']
 ]){
   await p.evaluate(id=>showRef(id),rid);
   await p.click('#readRef');
   const paragraph=p.locator('#readerContent .target[data-para="'+rid.split('-').at(-1)+'"]');
   await paragraph.waitFor();
   const link=paragraph.locator('.name-link').filter({hasText:word});
   if(!title){
     assert.match(await paragraph.innerText(),new RegExp(word.source.slice(1,-1),'i'));
     assert.equal(await link.count(),0);
     continue;
   }
   await link.first().click();
   assert.equal(await p.innerText('#sheetTitle'),title);
   await p.click('#sheetClose');
 }
 console.log('Exact EPUB namesakes OK');
}
async function checkStudy(browser,width=375,colorScheme='light'){
 const context=await browser.newContext({viewport:{width,height:810},colorScheme});
 context.setDefaultTimeout(4000);
 const p=await context.newPage();
 const click=selector=>p.locator(selector).first().click();
 const study=()=>openMenu(p,'study');
 const topic='#v-study select[aria-label="Тематика"]';
 await p.goto(require('node:url').pathToFileURL(process.cwd()+'/index.html').href);
 await p.waitForFunction(()=>window.mnemTab);
 const roman=await p.evaluate(async()=>{
   const bank=legacyBank();
   const q=bank.find(x=>x.category==='roman'),other=bank.find(x=>x.category==='family');
   let review=null;
   for(let i=0;i<7;i++)review=recordReview(review,true,false,review?.due||0);
   const reviews={[q.key]:review,[other.key]:recordReview(null,false,false,0)};
   const store=await userStorage.open();
   await store.update(data=>{data.learning={done:[],stars:[],seen:[],safe:false,reviews}});
   store.close();
   return {key:q.key,question:q.question,answer:q.answer};
 });
 await p.reload();
 await study();
 await p.selectOption(topic,'Римские имена');
 await p.selectOption('#v-study select[aria-label="Режим"]','Пора повторить');
 const due=p.locator('#studyStart');
 assert.equal(await due.innerText(),'Начать · 1');
 const stages=p.getByText('Как меняется ступень',{exact:true});
 await stages.click();
 assert.match(await p.locator('#v-study').innerText(),/Освоено 1 из/);
 await due.click();
 await p.locator('#v-study .round-progress').waitFor();
 assert.match(await p.locator('#v-study .learn-row p').first().innerText(),/1 \/ 1$/);
 assert.equal(await p.locator('#v-study h2').first().innerText(),roman.question);
 await reveal(p);
 const answers=p.locator('.learn-answer:enabled');
 await answers.nth((await answers.allTextContents()).findIndex(x=>x!==roman.answer)).click();
 await click('#v-study button:has-text("Завершить")');
 await due.waitFor();
 const failed=(await profile(p)).learning.reviews[roman.key];
 assert.equal(failed.stage,5);
 assert.equal(failed.failed,true);
 await stages.click();
 assert.match(await p.locator('#v-study').innerText(),/Освоено 0 из/);
 await p.selectOption('#v-study select[aria-label="Режим"]','Только новые');
 assert.equal(await due.count(),1);
 await stages.click();
 assert.doesNotMatch(await p.locator('#v-study').innerText(),/Освоено 1 из/);
 await openMenu.selectBook(p,'m');
 await openMenu(p,'library');
 await p.locator('#importEPUB').setInputFiles('books/'+fs.readdirSync('books').find(x=>x.startsWith('M')));
 await p.getByText('Точные ссылки',{exact:true}).waitFor();
 await click('.primary-nav [data-tab=facts]');
 await click('.story-navigation button:has-text("Детали")');
 await p.locator('#v-facts input').fill('Пена у Китиры');
 await click('[data-fact="old:m:aphrodite"] button:has-text("Книга")');
 await p.check('#chapterRead');
 await click('#toShelf');
 await study();
 await click('#v-study button:has-text("Без спойлеров")');
 await p.locator('#v-study').getByText(/Доступно вопросов · 2\b/).first().waitFor();
 assert.match(await p.locator('#v-study').innerText(),/Доступно вопросов · 2\b/);
 await click('#v-study .primary');
 await click('#v-study button:has-text("Отложить")');
 await openMenu(p,'library');
 await click('#resumeReading');
 await p.uncheck('#chapterRead');
 await click('#toShelf');
 await study();
 assert.equal(await p.locator('#v-study .learn-answer').count(),0);
 assert.match(await p.locator('#v-study').innerText(),/Доступно вопросов · 0\b/);
 assert.ok(await p.locator('#v-study .primary').isDisabled());

 // A chapter removed in another tab must disappear from the feedback and retry list too.
 await openMenu(p,'library');
 await click('#resumeReading');
 await p.check('#chapterRead');
 const other=await context.newPage();
 await other.goto(p.url());
 await openMenu(other,'study');
 await other.click('#v-study .primary');
 await other.locator('#v-study .round-progress').waitFor();
 const question=await other.locator('#v-study h2').first().innerText();
 const correct=await other.evaluate(title=>catalog.questions.find(q=>q.question===title).choices[0],question);
 await reveal(other);
 const choices=other.locator('.learn-answer:enabled');
 await choices.nth((await choices.allTextContents()).findIndex(x=>x!==correct)).click();
 await other.getByText('Стоит повторить',{exact:true}).waitFor();
 await p.uncheck('#chapterRead');
 await other.locator('#v-study').getByText(/Доступно вопросов · 0\b/).waitFor();
 assert.equal(await other.locator('#v-study .round-progress').count(),0);
 assert.equal(await other.locator('#v-study .learn-answer').count(),0);
 assert.equal(await other.getByText(/Повторить ошибки/).count(),0);
 assert.equal(await other.evaluate(()=>document.documentElement.scrollWidth),width);
 console.log('Filtered review, stage 7 mistake and chapter removal OK',width,colorScheme);
 await context.close();
}
(async()=>{
 const browser=await chromium.launch();
 try{
 const p=await browser.newPage({viewport:{width:375,height:810}});
 p.setDefaultTimeout(3500);
 const errors=[];
 p.on('pageerror',err=>{errors.push(err.message);console.error(err.stack)});
 await p.goto(require('node:url').pathToFileURL(process.cwd()+'/index.html').href);
 const click=async selector=>p.locator(selector).first().click();
 await click('.primary-nav [data-tab=facts]');
 await click('.story-navigation button:has-text("Детали")');
 await click('#v-facts button:has-text("Удивить меня")');
 const currentFact=()=>p.locator('#v-facts [data-fact]').getAttribute('data-fact');
 const before=await currentFact();
 await click('#v-facts button:has-text("Следующая история")');
 assert.notEqual(await currentFact(),before,'Следующая история должна сменить карточку');
 await click('#v-facts button:has-text("Вернуться")');
 const factSearch=p.getByPlaceholder('Поиск по фактам');
 await factSearch.fill('Срок для погребения');
 const comparison=p.locator('[data-fact=k106c] .fact-comparison');
 await comparison.locator('summary').click();
 assert.match(await comparison.innerText(),/двенадцать дней/);
 assert.match(await p.locator('[data-fact=k106c] > p').first().innerText(),/десять дней/);
 await openMenu.selectBook(p,'k');
 await factSearch.fill('Срок для погребения');
 assert.equal(await p.locator('[data-fact=k106c]').count(),1);
 assert.equal(await comparison.count(),0);
 await openMenu.selectBook(p,'');
 await factSearch.fill('');
 console.log((await p.locator('#v-facts').innerText()).slice(0,320));
 await click('.learn-card button');
 await openMenu(p,'study');
 await click('#v-study .primary');
 await p.locator('#v-study .round-progress').waitFor();
 console.log((await p.locator('#v-study').innerText()).slice(0,300));
 await reveal(p);
 while(await p.locator('.learn-answer:enabled:not([aria-pressed=true])').count())await click('.learn-answer:enabled:not([aria-pressed=true])');
 const submit=p.getByRole('button',{name:'Проверить',exact:true});
 if(await submit.isVisible())await submit.click();
 await p.locator('#v-study .primary:enabled').first().waitFor();
 const firstReview=Object.keys((await profile(p)).learning.reviews)[0];
 assert.ok(firstReview);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),375);
 await click('#v-study button:has-text("Завершить")');
 await openMenu(p,'library');
 await p.locator('#importEPUB').setInputFiles(['K','G','M','T'].map(k=>'books/'+fs.readdirSync('books').find(x=>x.startsWith(k))));
 await p.waitForFunction(()=>document.querySelector('#bookList').innerText.split('Точные ссылки').length===5,null,{timeout:15000});
 await click('#bookList button:has-text("Читать")');
 await click('#readerMenu');
 // Reject only the next bookmark write in this isolated browser context.
 await failOnce(p,'put','bookmarks');
 const marks=p.locator('#marks .mnem-row');
 const status=p.locator('#readerStatus');
 await click('#markPlace');
 await status.getByText(/Не удалось сохранить/).waitFor();
 assert.match(await status.textContent(),/Не удалось сохранить закладку.*повторите/i);
 assert.doesNotMatch(await status.textContent(),/Закладка сохранена/i);
 assert.equal(await marks.count(),0);
 assert.deepEqual((await profile(p)).bookmarks,[]);
 await click('#markPlace');
 await status.getByText('Закладка сохранена').waitFor();
 assert.equal(await status.textContent(),'Закладка сохранена');
 assert.equal(await marks.count(),1);
 const saved=(await profile(p)).bookmarks;
 assert.equal(saved.length,1);
 await p.reload();
 await openMenu(p,'library');
 await click('#v-library details:has(#marks) summary');
 assert.deepEqual(await marks.locator('button:first-child').allTextContents(),[saved[0].label]);
 console.log('Bookmark failure, retry and reload OK');
 await click('.primary-nav [data-tab=facts]');
 await click('.story-navigation button:has-text("Детали")');
 await click('.learn-card button:has-text("Книга")');
 await p.locator('#learnTools').waitFor({state:'attached'});
 await p.check('#chapterRead');
 await click('#learnTools button');
 assert.equal(await p.locator('.chapter-checklist input:checked').count(),1);
 await click('.chapter-checklist label[aria-current]');
 await p.waitForFunction(()=>!document.querySelector('#chapterRead').checked);
 await click('.chapter-checklist label[aria-current]');
 await click('#chapterProgress button:has-text("Вся книга")');
 await p.locator('.chapter-checklist input:not(:checked)').first().waitFor({state:'detached'});
 await click('#chapterProgress button:has-text("Отменить изменения")');
 await click('#chapterProgress button:has-text("Готово")');
 assert.ok(await p.isChecked('#chapterRead'));
 await click('#studyReturn');
 await click('#v-facts button:has-text("Без спойлеров")');
 await p.locator('#v-facts button:has-text("Без спойлеров · вкл")').waitFor();
 assert.equal(await p.locator('#v-facts .learn-card').count(),8);
 await openMenu(p,'study');
 await p.selectOption('#v-study select[aria-label="Длина раунда"]','Infinity');
 await click('#v-study .primary');
 for(let i=0;i<30;i++){
   await p.locator('#v-study:not([inert])').waitFor();
   if(await p.locator('#v-study h2').first().innerText().then(s=>s.includes('из ' )&&s.startsWith('Верно ·')))break;
   const next=p.locator('#v-study .primary').first();
   await reveal(p);
   if(await next.count()){await next.click();continue}
   while(await p.locator('.learn-answer:enabled:not([aria-pressed=true])').count())await click('.learn-answer:enabled:not([aria-pressed=true])');
   await next.click();
 }
 assert.match(await p.locator('#v-study').innerText(),/Верно ·/);
 await openMenu(p,'settings','data');
 const download=p.waitForEvent('download');
 await click('.backup button');
 const path=await (await download).path();
 const data=JSON.parse(fs.readFileSync(path,'utf8'));
 assert.equal(data.version,4);
 // The opening question can also occur in the spoiler-safe round.
 const chapterKeys=['q-n1','q-n2','q-n3','q-n4','q-n5','q-n6','q-n7','old:k:nausicaa','x1','x8','x14','x21'];
 for(const key of chapterKeys)assert.ok(data.learning.reviews[key]?.history.length,key);
 assert.ok(data.learning.reviews[firstReview].history.length>=(chapterKeys.includes(firstReview)?2:1));
 p.once('dialog',d=>d.accept());
 await Promise.all([p.waitForEvent('load'),p.locator('.backup input').setInputFiles(path)]);
 assert.deepEqual((await profile(p)).learning,data.learning);
 await click('.primary-nav [data-tab=facts]');
 await click('.story-navigation button:has-text("Детали")');
 await click('#v-facts button:has-text("Без спойлеров")');
 await p.locator('#v-facts button:has-text("Без спойлеров · выкл")').waitFor();
 for(const b of ['h','m','k','t','']){
   await openMenu.selectBook(p,b);
   assert.ok(await p.locator('.learn-card').count());
   await openMenu(p,'study');
   await click('#v-study .primary');
   await click('#v-study button:has-text("Завершить")');
   await click('.primary-nav [data-tab=facts]');
 }
 await openMenu(p,'study');
 await click('.primary-nav [data-tab=facts]');
 await click('.story-navigation button:has-text("Детали")');
 await click('.fact-groups summary');
 await click('#v-facts button:has-text("Одиссей и Тесей · 50")');
 assert.match(await p.locator('#v-facts').innerText(),/Историй · 50/);
 for(const [book,key,title,chapter] of [
   ['h', 'h29g', 'Освобождение с хорошей акустикой', '12. Кербер'],
   ['t', 't19b', 'Почему братья оказались в дороге', 'Семейные ссоры'],
   ['k', 'k22b', 'Царский головной убор', 'СОСТЯЗАНИЕ ПАНА С АПОЛЛОНОМ'],
   ['h', 'h33c', 'Власть над Арголидой', 'Апофеоз'],
   ['t', 't24b', 'Братья с Саламина', 'Действующие лица'],
   ['k', 'k27d', 'Безмолвные гости', 'ПАНДОРА'],
   ['h', 'h39g', 'Последний полёт вдвоём', 'Высоковато летаем'],
   ['t', 't28h', 'Кубок Приама', 'Похищение'],
   ['k', 'k30r', 'Царство, от которого отказался Персей', 'ПЕРСЕЙ[93]'],
   ['h', 'h44e', 'Последний спуск', 'Смерть Орфея'],
   ['t', 't32f', 'Надежда отца', 'Ифигения в Авлиде'],
   ['k', 'k34f', 'Проклятие с морского обрыва', 'ПЕЛОПС[104]'],
   ['h', 'h69a', 'Кому достанется Аркадия', 'Забег'],
   ['h', 'h97a', 'Опасение Зевса сбывается', 'Посылка'],
   ['t', 't57a', 'Брат у стены', 'Ахилл и Гектор'],
   ['t', 't73a', 'Огонь над могилой', 'Конец'],
   ['k', 'k39za', 'Сила Антея', 'Геракл (продолжение)'],
   ['k', 'k104a', 'Весы над источниками', 'ПОЕДИНОК АХИЛЛА С ГЕКТОРОМ'],
   ['k', 'k146a', 'Земля моложе проклятия', 'АЛКМЕОН'],
   ['h','h11f','Последний смех Акрисия','Возвращение на Серифос'],
   ['t','old:t:priam','Прозвище на пепелище','Возвращение Геракла'],
   ['k','k14c','Следы в обратную сторону','ГЕРМЕС']
 ]){
   await openMenu.selectBook(p,book);
   await p.locator('#v-facts input').fill(title);
   await click(`[data-fact="${key}"] button:has-text("Книга")`);
   await p.locator('#studyReturn').waitFor();
   await p.waitForFunction(name=>document.querySelector('#chapterSelect option:checked')?.textContent.replace(/\s+/g," ").includes(name),chapter);
   await click('#studyReturn');
 }
 await openMenu.selectBook(p,'m');
 await p.locator('#v-facts input').fill('Пена у Китиры');
 await click('[data-fact="old:m:aphrodite"] button:has-text("Книга")');
 await p.check('#chapterRead');
 await p.locator('#learnTools').getByText('Главы · 1/184').waitFor();
 await click('#studyReturn');
 await click('#v-facts button:has-text("Без спойлеров")');
 await p.locator('#v-facts button:has-text("Без спойлеров · вкл")').waitFor();
 await openMenu(p,'study');
 await p.locator('#v-study').getByText(/Доступно вопросов · 2\b/).first().waitFor();
 assert.match(await p.locator('#v-study').innerText(),/Доступно вопросов · 2\b/);
 await click('#v-study button:has-text("Без спойлеров")');
 await p.locator('#v-study button:has-text("Без спойлеров · выкл")').waitFor();
 await click('.primary-nav [data-tab=facts]');
 await click('.story-navigation button:has-text("Детали")');
 await p.locator('#v-facts input').fill('Серп, который нельзя');
 await click('[data-fact="m19d"] button:has-text("Книга")');
 await p.getByText('Перерождение пяти',{exact:true}).filter({visible:true}).first().waitFor();
 await click('#studyReturn');
 await p.locator('#v-facts input').fill('Гроза с точным прицелом');
 await click('[data-fact="old:m:cyclopes"] button:has-text("Книга")');
 await p.getByText('Битва титанов',{exact:true}).filter({visible:true}).first().waitFor();
 await click('#studyReturn');
 await openMenu(p,'study');
 await openMenu.selectBook(p,'');
 await p.selectOption('#v-study [aria-label="Содержание"]','pilot:pilot');
 assert.match(await p.locator('#v-study').innerText(),/Доступно вопросов · 80/);
 await p.selectOption('#v-study select[aria-label="Тематика"]','Связи между мифами');
 assert.match(await p.locator('#v-study').innerText(),/Доступно вопросов · 3/);
 await click('#v-study .primary');
 await p.locator('#v-study .round-progress').waitFor();
 const question=await p.locator('#v-study h2').first().textContent();
 await reveal(p);
 await click('.learn-answer');
 await click('#v-study summary:has-text("Источники и подробности")');
 await click('#v-study button.quick-person');
 await click('#fullCard');
 await click('#goBack');
 await p.locator('#v-study').waitFor();
 assert.equal(await p.locator('#v-study h2').first().textContent(),question);
 await click('#v-study button:has-text("Завершить")');
 await openMenu.selectBook(p,'h');
 await p.selectOption('#v-study select[aria-label="Тематика"]','Связи между мифами');
 assert.match(await p.locator('#v-study').innerText(),/Доступно вопросов · 25\b/);
 // Five deliberate mistakes must not extend either the round or the manual retry.
 await openMenu.selectBook(p,'');
 await p.selectOption('#v-study select[aria-label="Тематика"]','Римские имена');
 await p.selectOption('#v-study select[aria-label="Длина раунда"]','5');
 await click('#v-study .primary');
 const answers=await p.evaluate(()=>Object.fromEntries(legacyBank().filter(q=>q.category==='roman').map(q=>[q.question,q.answer])));
 async function missFive(){
   const questions=[];
   for(let i=1;i<=5;i++){
     await p.locator('#v-study:not([inert])').waitFor();
     const title=await p.locator('#v-study h2').first().innerText();
     assert.ok(answers[title],title);
     questions.push(title);
     await reveal(p);
     const options=p.locator('.learn-answer:enabled');
     await options.nth((await options.allTextContents()).findIndex(v=>v!==answers[title])).click();
     assert.match(await p.locator('#v-study .learn-row p').first().innerText(),new RegExp(i+' / 5$'));
     await click('#v-study .primary');
   }
   assert.equal(new Set(questions).size,5);
   await p.locator('#v-study:not([inert])').waitFor();
   assert.equal(await p.locator('#v-study h2').innerText(),'Верно · 0 из 5');
   return questions.sort();
 }
 const missed=await missFive();
 await click('#v-study button:has-text("Повторить ошибки")');
 assert.deepEqual(await missFive(),missed);
 console.log('Round, restore and book filters OK');
 await checkEdition(p);
 await checkBookSearch(p);
 await checkNamesakes(p);
 await checkStudy(browser);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
