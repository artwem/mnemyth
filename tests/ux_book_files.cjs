'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const menu=require('./menu.cjs');
const {profile}=require('./profile.cjs');

const real=process.argv.includes('--books');
const sample=flag=>execFileSync('python',['-X','utf8','tests/sample_epub.py',flag]);
const first=real?fs.readFileSync(path.join('books',fs.readdirSync('books').find(f=>/^Mif.*\.epub$/.test(f)))):sample('--search');
const other=sample('--long');

async function seed(page){
  await page.evaluate(async()=>{
    const store=await userStorage.open();
    const fact=catalog.facts.find(f=>f.book==='m'&&f.chapters.length);
    const {b,f,anchor,c,p}=fact.ref;
    await store.update(data=>{
      data.positions[b]={b,file:'OPS/'+f,anchor,p,chapter:c,offset:0.12};
      data.lastBook=b;
      data.bookmarks=[{...data.positions[b],label:B[b]+' · '+c}];
      data.learning={stars:[],seen:[],reviews:{},done:fact.chapters,safe:false};
      materials.toggle(data,{type:'person',key:'athena'},true,'Герои');
    });
    store.close();
  });
}

async function stored(page){
  return page.evaluate(async()=>{
    const request=req=>new Promise((resolve,reject)=>{
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    const db=await request(indexedDB.open('MNEMYTH-local'));
    try{
      const store=db.transaction('books').objectStore('books');
      const [keys,row]=await Promise.all([request(store.getAllKeys()),request(store.get('m'))]);
      if(!row)return {keys};
      const digest=await crypto.subtle.digest('SHA-256',await row.blob.arrayBuffer());
      return {keys,exact:row.exact,bytes:[...new Uint8Array(digest)]};
    }finally{db.close()}
  });
}

async function failWrite(page,method){
  await page.evaluate(method=>{
    const original=IDBObjectStore.prototype[method];
    IDBObjectStore.prototype[method]=function(...args){
      if(this.name==='books'){
        IDBObjectStore.prototype[method]=original;
        throw new DOMException('Full','QuotaExceededError');
      }
      return original.apply(this,args);
    };
  },method);
}

async function main(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mnemyth-books-'));
  const errors=[],prompts=[];
  let context,page,accept=false;
  async function launch(){
    if(context)await context.close();
    context=await chromium.launchPersistentContext(dir,{offline:true,reducedMotion:'reduce',
      colorScheme:'light',viewport:{width:375,height:670}});
    page=context.pages()[0];
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.on('dialog',d=>{
      prompts.push([d.type(),d.message()]);
      return accept?d.accept():d.dismiss();
    });
    await page.goto(pathToFileURL('index.html').href);
    await page.waitForFunction(()=>window.mnemTab);
  }
  const shelf=()=>menu(page,'library');
  const upload=async buffer=>{
    await page.setInputFiles('#importEPUB',{name:'Мифы.epub',mimeType:'application/epub+zip',buffer});
    await page.waitForFunction(()=>!document.querySelector('#importEPUB').files.length);
  };
  const remove=()=>page.locator('#bookList [data-book=m]').getByRole('button',{name:/Удалить EPUB/}).click();
  try{
    await launch();
    await seed(page);
    await page.reload();
    await shelf();
    const before=await profile(page);
    assert(before.learning.done.length&&before.bookmarks.length&&before.positions.m);
    async function check(buffer,confirmation){
      assert.equal(prompts.length,confirmation?1:0);
      if(confirmation){
        const [type,message]=prompts.shift();
        assert.equal(type,'confirm');
        assert.match(message,confirmation);
        assert.match(message,/Мифы/);
        assert.match(message,/позици.*заклад.*отмет.*сохранятся/i);
      }
      assert.deepEqual(await profile(page),before);
      assert.deepEqual(await stored(page),buffer?{keys:['m'],exact:real&&buffer===first,
        bytes:[...createHash('sha256').update(buffer).digest()]}:{keys:[]});
      assert.deepEqual(errors,[]);
    }
    await check(null);
    await upload(first);
    await check(first);
    for(const buffer of [sample('--unknown-title'),sample('--unknown-author')]){
      await upload(buffer);
      assert.match(await page.innerText('#readerStatus'),/распознан|распознать|не узнал/i);
      await check(first);
    }
    await upload(Buffer.from('invalid'));
    assert.match(await page.innerText('#readerStatus'),/ZIP/);
    await check(first);
    await upload(other);
    await check(first,/замен/i);
    accept=true;
    await failWrite(page,'put');
    await upload(other);
    await check(first,/замен/i);
    await upload(other);
    await check(other,/замен/i);
    await launch();
    await shelf();
    await check(other);
    accept=false;
    await remove();
    await check(other,/удал/i);
    accept=true;
    await failWrite(page,'delete');
    await remove();
    await check(other,/удал/i);
    await remove();
    await page.waitForSelector('#librarySearch',{state:'hidden'});
    await check(null,/удал/i);
    await launch();
    await shelf();
    await check(null);
    await upload(first);
    await check(first);
    if(real){
      await page.click('#shelf details:has(#marks) summary');
      await page.click('#marks .mnem-row button:first-child');
      await page.waitForSelector('#readerContent .target[data-para="'+before.bookmarks[0].p+'"]');
      assert.equal(await page.evaluate(()=>readerNavigation.snapshot().place.file),before.bookmarks[0].file);
      assert.deepEqual((await profile(page)).learning.done,before.learning.done);
      assert.deepEqual(errors,[]);
    }
    console.log('Offline EPUB replacement, removal, write failures and restart OK',real?'with exact edition':'synthetic');
  }finally{
    await context?.close();
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
