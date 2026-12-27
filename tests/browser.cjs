const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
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
 console.log((await p.locator('#v-facts').innerText()).slice(0,320));
 await click('.learn-card button');
 await click('.primary-nav [data-tab=study]');
 await click('#v-study .primary');
 console.log((await p.locator('#v-study').innerText()).slice(0,300));
 while(await p.locator('.learn-answer:enabled').count())await click('.learn-answer:enabled');
 const firstReview=await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('mnem-learning')).reviews)[0]);
 assert.ok(firstReview);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),375);
 await click('.primary-nav [data-tab=library]');
 await p.locator('#importEPUB').setInputFiles(['K','G','M'].map(k=>'books/'+fs.readdirSync('books').find(x=>x.startsWith(k))));
 await p.waitForFunction(()=>document.querySelector('#bookList').innerText.split('Точные ссылки').length===4,null,{timeout:15000});
 await click('.primary-nav [data-tab=facts]');
 await click('.learn-card button:has-text("Книга")');
 await p.locator('#learnTools').waitFor({state:'attached'});
 await click('#learnTools summary');
 await click('#learnTools button');
 await click('#studyReturn');
 await click('#v-facts button:has-text("Без спойлеров")');
 console.log(await p.locator('#v-facts .learn-card').count());
 assert.equal(await p.locator('#v-facts .learn-card').count(),7);
 await click('.primary-nav [data-tab=study]');
 await p.selectOption('#v-study select[aria-label="Длина раунда"]','Infinity');
 await click('#v-study .primary');
 for(let i=0;i<30;i++){
   if(await p.locator('#v-study h2').first().innerText().then(s=>s.includes('из ' )&&s.startsWith('Верно ·')))break;
   const next=p.locator('#v-study .primary').first();
   if(await next.count()){await next.click();continue}
   while(await p.locator('.learn-answer:enabled').count())await click('.learn-answer:enabled');
   await next.click();
 }
 assert.match(await p.locator('#v-study').innerText(),/Верно ·/);
 await click('header [data-tab=favorites]');
 const download=p.waitForEvent('download');
 await click('.backup button');
 const path=await (await download).path();
 const data=JSON.parse(fs.readFileSync(path,'utf8'));
 assert.equal(data.version,2);
 // The opening question can also occur in the spoiler-safe round.
 const chapterKeys=['q-n1','q-n2','q-n3','q-n4','q-n5','q-n6','q-n7','x1','x8','x14','x21'];
 for(const key of chapterKeys)assert.ok(data.learning.reviews[key]?.history.length,key);
 assert.ok(data.learning.reviews[firstReview].history.length>=(chapterKeys.includes(firstReview)?2:1));
 p.once('dialog',d=>d.accept());
 await Promise.all([p.waitForEvent('load'),p.locator('.backup input').setInputFiles(path)]);
 assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('mnem-learning'))),data.learning);
 await click('.primary-nav [data-tab=facts]');
 await click('#v-facts button:has-text("Без спойлеров")');
 for(const b of ['h','m','k','t','']){
   await p.selectOption('#book',b);
   assert.ok(await p.locator('.learn-card').count());
   await click('.primary-nav [data-tab=study]');
   await click('#v-study .primary');
   await click('#v-study button:has-text("Завершить")');
   await click('.primary-nav [data-tab=facts]');
 }
 await click('.primary-nav [data-tab=study]');
 await click('.primary-nav [data-tab=facts]');
 await click('#v-facts button:has-text("Коллекции")');
 await click('#v-facts button:has-text("Одиссей и Тесей · 50")');
 assert.match(await p.locator('#v-facts').innerText(),/Историй · 50/);
 await p.selectOption('#book','m');
 await p.locator('#v-facts input').fill('Пена у Китиры');
 await click('[data-fact="old:m:aphrodite"] button:has-text("Книга")');
 await click('#learnTools summary');
 await click('#learnTools button');
 await click('#studyReturn');
 await click('#v-facts button:has-text("Без спойлеров")');
 await click('.primary-nav [data-tab=study]');
 assert.match(await p.locator('#v-study').innerText(),/Доступно вопросов · 2\b/);
 await click('#v-study button:has-text("Без спойлеров")');
 await click('.primary-nav [data-tab=facts]');
 await p.locator('#v-facts input').fill('Серп, который нельзя');
 await click('[data-fact="m19d"] button:has-text("Книга")');
 await p.getByText('Перерождение пяти',{exact:true}).filter({visible:true}).first().waitFor();
 await click('#studyReturn');
 await p.locator('#v-facts input').fill('Гроза с точным прицелом');
 await click('[data-fact="old:m:cyclopes"] button:has-text("Книга")');
 await p.getByText('Битва титанов',{exact:true}).filter({visible:true}).first().waitFor();
 await click('#studyReturn');
 await click('.primary-nav [data-tab=study]');
 await p.selectOption('#book','');
 await click('#v-study button:has-text("Подборка")');
 assert.match(await p.locator('#v-study').innerText(),/Доступно вопросов · 80/);
 await p.selectOption('#v-study select[aria-label="Тематика"]','Связи между мифами');
 assert.match(await p.locator('#v-study').innerText(),/Доступно вопросов · 3/);
 await click('#v-study .primary');
 const question=await p.locator('#v-study h2').first().textContent();
 await click('.learn-answer');
 await click('#v-study .learn-row:last-of-type button');
 await click('#goBack');
 await p.locator('#v-study').waitFor();
 assert.equal(await p.locator('#v-study h2').first().textContent(),question);
 await p.selectOption('#book','h');
 assert.doesNotMatch(await p.locator('#v-study').innerText(),/Связи между мифами/);
 console.log('Round, restore and book filters OK');
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
