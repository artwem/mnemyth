'use strict';
(async () => {
document.body.inert=true;
let profile;
try{
  profile=await userStorage.open();
  userStorage.local=profile.local;
  try{auditOn=profile.local.getItem('fry-atlas-v4-audit')==='1'}catch{}
  setAudit(auditOn);
}catch(error){
  console.warn(error);
  const retry=document.createElement('button');
  retry.textContent='Не удалось открыть хранилище. Проверьте доступ и повторите попытку.';
  retry.onclick=()=>location.reload();
  document.body.replaceChildren(retry);
  return;
}finally{document.body.inert=false}
const load=(key,def)=>profile.data[key]??def;
if(profile.data.learning?.intro)$('visibility').value='names';
profile.stale=()=>{
  if(!$('reloadRequired')){
    const dialog=el('dialog');
    dialog.id='reloadRequired';
    dialog.append(el('p','Данные изменились после восстановления копии. Обновите вкладку, чтобы продолжить.'),
      button('Обновить вкладку',()=>location.reload()));
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  }
};
async function update(change,quiet=false){
  try{await profile.update(change);return true}
  catch(error){
    console.warn(error);
    if(!quiet&&!$('reloadRequired')){
      const warning=$('writeError')||el('p');
      warning.id='writeError';warning.role='alert';
      warning.textContent='Изменения не сохранены. Проверьте доступ к хранилищу и свободное место.';
      ($('chapterProgress')||document.querySelector('dialog[open]')||document.body).prepend(warning);
    }
    return false;
  }
}
const save=(key,value)=>update(data=>{data[key]=value});
let favorites=new Set(load('favorites',[])),positions=load('positions',{}),bookmarks=load('bookmarks',[]),font=load('font',19),linkNames=load('links',true),reading=null,pending=null,opened=new Map(),books={},bookBusy=false,readingHistory=[];
const expected={k:'399a715655d59eec89aa022b5d934b19e65284b67ec88fedafcf0326d61be322',m:'65dba45d66024da1a3b67d02e09679b5a3e3a9be54c34aef6426748dbb321086',h:'857865bc5ee3ec668465dd21ba3036a1d77278b50ea12c8394223934d20a7226',t:'8cac71a419b3f80cd98efbbf8cb17cb921ed62e174e3155aab86000a8d63eda1'};
const dbPromise=new Promise((res,rej)=>{const r=indexedDB.open('MNEMYTH-local',1);r.onupgradeneeded=()=>r.result.createObjectStore('books');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});dbPromise.catch(()=>{});
async function dbOp(mode,fn){const db=await dbPromise;return new Promise((res,rej)=>{const t=db.transaction('books',mode),r=fn(t.objectStore('books'));t.oncomplete=()=>res(r.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||Error('Хранилище недоступно'))})}
const el=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt!=null)x.textContent=txt;if(cls)x.className=cls;return x};
const button=(txt,fn,cls='control')=>{let b=el('button',txt,cls);b.type='button';b.onclick=fn;return b};
function message(t){
  const x=$('readerStatus');
  if(!x)return;
  x.textContent=t;
  if($('readerTools').open)$('markPlace').after(x);
  else if(!$('reader').hidden)$('readerTools').before(x);
  else $('importEPUB').parentElement.before(x);
}
// ZIP central directory, no third-party or remote resources. Only stored/deflate entries.
class Zip {
 constructor(buf){this.buf=buf;this.v=new DataView(buf);this.u=new Uint8Array(buf);this.entries=new Map();let i=this.u.length-22;for(;i>=Math.max(0,this.u.length-65557);i--)if(this.v.getUint32(i,true)===0x06054b50&&i+22+this.v.getUint16(i+20,true)===this.u.length)break;if(i<0||this.v.getUint32(i,true)!==0x06054b50)throw Error('Не удалось прочитать ZIP EPUB');let count=this.v.getUint16(i+10,true),at=this.v.getUint32(i+16,true);if(count>10000)throw Error('Слишком много файлов');for(let j=0;j<count;j++){if(this.v.getUint32(at,true)!==0x02014b50)throw Error('Поврежденный каталог EPUB');let n=this.v.getUint16(at+28,true),x=this.v.getUint16(at+30,true),c=this.v.getUint16(at+32,true),name=new TextDecoder().decode(this.u.subarray(at+46,at+46+n));this.entries.set(name,{flags:this.v.getUint16(at+8,true),method:this.v.getUint16(at+10,true),size:this.v.getUint32(at+20,true),raw:this.v.getUint32(at+24,true),offset:this.v.getUint32(at+42,true)});at+=46+n+x+c}}
 async read(name){let r=this.entries.get(name);if(!r)throw Error('В EPUB не найден '+name);if(r.flags&1||r.raw>30*1024*1024)throw Error('Защищенный или слишком большой файл');let o=r.offset;if(this.v.getUint32(o,true)!==0x04034b50)throw Error('Поврежден EPUB');let start=o+30+this.v.getUint16(o+26,true)+this.v.getUint16(o+28,true),bytes=this.u.subarray(start,start+r.size);if(r.method===0)return bytes;if(r.method!==8)throw Error('Неподдерживаемое сжатие EPUB');let stream;try{stream=new DecompressionStream('deflate-raw')}catch{throw Error('Нужен современный Safari или Chrome с поддержкой EPUB ZIP')};return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())}
 async text(name){return new TextDecoder().decode(await this.read(name))}
}
const xml=t=>{let d=new DOMParser().parseFromString(t,'application/xml');if(d.getElementsByTagName('parsererror').length)throw Error('Не удалось разобрать XML EPUB');return d};
const tags=(d,n)=>[...d.getElementsByTagNameNS('*',n)];
function resolve(base,path){const u=new URL(path,'https://epub.invalid/'+base);if(u.origin!=='https://epub.invalid')return null;return decodeURIComponent(u.pathname.slice(1))}
function identifyBook(title,author){
  const names=norm(author).split(/[^а-я]+/),words=norm(title).split(/[^а-я]+/);
  if(names.includes('кун')&&words.join(' ').includes('легенды и мифы древней греции'))return 'k';
  if(!names.includes('фрай'))return null;
  if(words.includes('троя'))return 't';
  if(words.includes('герои'))return 'h';
  if(words.includes('миф')||words.includes('мифы'))return 'm';
  return null;
}
async function parseBook(blob,storedKey){
  const buf=await blob.arrayBuffer(),zip=new Zip(buf);
  const container=xml(await zip.text('META-INF/container.xml'));
  const opfPath=tags(container,'rootfile')[0]?.getAttribute('full-path');
  if(!opfPath)throw Error('Нет оглавления EPUB');
  const opf=xml(await zip.text(opfPath)),title=tags(opf,'title')[0]?.textContent||'';
  const key=storedKey||identifyBook(title,tags(opf,'creator')[0]?.textContent||'');
  if(!key)throw Error('Книга не распознана. Выберите EPUB «Мифы», «Герои» или «Троя» Стивена Фрая либо «Легенды и мифы древней Греции» Николая Куна');
  const hash=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),x=>x.toString(16).padStart(2,'0')).join(''):'';let manifest=new Map(tags(opf,'item').map(i=>[i.getAttribute('id'),i])),spine=tags(opf,'itemref').filter(i=>i.getAttribute('linear')!=='no').map(i=>manifest.get(i.getAttribute('idref'))).filter(Boolean).map(i=>resolve(opfPath,i.getAttribute('href'))).filter(Boolean);let ncx=[...manifest.values()].find(i=>i.getAttribute('media-type')==='application/x-dtbncx+xml'),toc=[];if(ncx){let path=resolve(opfPath,ncx.getAttribute('href')),doc=xml(await zip.text(path));for(let n of tags(doc,'navPoint')){let c=[...n.children].find(x=>x.localName==='content'),l=[...n.children].find(x=>x.localName==='navLabel');if(c){let [f,a]=c.getAttribute('src').split('#');let depth=0;for(let p=n.parentElement;p;p=p.parentElement)if(p.localName==='navPoint')depth++;toc.push({file:resolve(path,f),anchor:a||'',name:l?.textContent.trim()||f,depth})}}}if(!toc.length)toc=spine.map((f,i)=>({file:f,anchor:'',name:'Раздел '+(i+1),depth:0}));// Covers often appear in the spine but not in the NCX.
const cover=spine.find(f=>/(^|\/)cover\.x?html?$/i.test(f));
if(cover&&!toc.some(c=>c.file===cover))toc.unshift({file:cover,anchor:'',name:'Обложка',depth:0});
if(!toc.some(c=>zip.entries.has(c.file))){
  toc=spine.filter(file=>zip.entries.has(file)).map((file,i)=>({file,anchor:'',name:'Раздел '+(i+1),depth:0}));
  if(!toc.length)throw Error('В этом издании нет доступных разделов.');
}
// This edition splits Hercules across two files without an NCX entry for the continuation.
if(key==='k'&&hash===expected.k){
  const next=toc.findIndex(c=>c.file==='OPS/ch1-14.xhtml');
  if(next>0)toc.splice(next,0,{file:toc[next].file,anchor:'',name:'Геракл (продолжение)',depth:toc[next-1].depth});
}
return {key,hash,exact:hash===expected[key],title,zip,toc,spine,opfPath};}
async function getBook(k){if(opened.has(k))return opened.get(k);let row=await dbOp('readonly',s=>s.get(k));if(!row)throw Error('Сначала импортируй книгу');let b=await parseBook(row.blob,k);opened.set(k,b);return b}
async function initBooks(){for(let k of Object.keys(B)){let row=await dbOp('readonly',s=>s.get(k));if(row)books[k]={title:row.title,exact:row.exact}}}
const readerView=installReader({el,button,resume:resumeBook,remove:removeBook,bookProgress:key=>learning.bookProgress(key)});
async function resumeBook(k){
  try{
    const b=await getBook(k),p=positions[k]||b.toc[0];
    await navigate(k,p.file,p.anchor,p.p,false,null,p.offset);
  }catch(error){message(error.message)}
}
function forgetEdition(k){
  opened.delete(k);
  resetSearch();
  searchOrigin=null;
  readingHistory=readingHistory.filter(item=>item.b!==k);
  if(reading?.b===k){reading=null;clearChapter();$('reader').hidden=true}
}
const keepReading='Позиция, закладки и отметки глав сохранятся.';
async function removeBook(k){
  if(bookBusy||!confirm('Удалить локальный EPUB «'+B[k]+'»? '+keepReading))return;
  bookBusy=true;
  try{
    await dbOp('readwrite',s=>s.delete(k));
    delete books[k];
    forgetEdition(k);
    renderLibrary();
    message('Файл удалён. Позиция, закладки и отметки глав сохранены.');
    document.querySelector('#bookList [data-progress='+k+']')?.focus();
  }catch(error){message(error.message)}
  finally{bookBusy=false}
}
async function importFiles(input,report,source=null){
  const files=Array.from(input.files);
  if(bookBusy){input.value='';report('Дождись завершения импорта.');return}
  bookBusy=true;
  const results=[];
  try{
    await libraryReady;
    for(const file of files){
      try{
        if(file.size>100*1024*1024)throw Error('Файл больше 100 МБ');
        report('Импорт · '+file.name);
        const b=await parseBook(file),k=b.key;
        if(source&&k!==source.b)throw Error('Это «'+B[k]+'». Для этой ссылки нужен EPUB «'+B[source.b]+'».');
        const edition=b.exact?'Точные отсылки доступны.':'Другое издание: точные переходы отключены.';
        const prior=await dbOp('readonly',s=>s.get(k));
        if(prior&&!confirm('Заменить EPUB «'+B[k]+'»? '+edition+' '+keepReading+' В другом издании абзацы могут отличаться.')){
          results.push('Замена отменена · '+B[k]);
          continue;
        }
        await dbOp('readwrite',s=>s.put({blob:file,title:b.title,exact:b.exact},k));
        forgetEdition(k);
        books[k]={title:b.title,exact:b.exact};
        opened.set(k,b);
        renderLibrary();
        if(tab==='home')globalSearch();
        results.push('Книга добавлена · '+B[k]+'. '+edition);
        if(source&&b.exact&&source.current()){
          await source.open();
          return;
        }
      }catch(error){results.push(file.name+' · '+error.message)}
    }
    report(results.join(' '));
  }finally{bookBusy=false;input.value=''}
}
function sourceImport(source){
  pending=source;
  $('importEPUB').multiple=!source;
  $('importLabel').textContent=source?'Добавить EPUB · '+B[source.b]:'Добавить EPUB';
}
$('importEPUB').onchange=e=>{
  const source=pending;
  return importFiles(e.target,t=>{if(tab==='library'&&source===pending)message(t)},source);
};
$('persistBooks').onclick=async()=>{try{let v=await navigator.storage?.persist?.();message(v?'Браузер подтвердил постоянное хранение.':'Браузер не гарантирует сохранность. Храни исходные EPUB отдельно.')}catch{message('Запрос недоступен. Храни оригиналы отдельно.')}};
$('chapterSelect').onchange=()=>{let b=opened.get(reading.b),c=b.toc[+$('chapterSelect').value];navigate(reading.b,c.file,c.anchor)};
$('prevChapter').onclick=()=>step(-1);$('nextChapter').onclick=()=>step(1);$('readerBack').onclick=()=>{let x=readingHistory.pop();if(x)navigate(x.b,x.file,x.anchor,x.p,false,null,x.offset)};
$('focusReading').onclick=()=>{
  setFocusMode(true);
  document.documentElement.requestFullscreen?.().catch(()=>{});
};
const tools=$('readerTools');
function showTools(marks){
  tools.place=readingPlace();
  $('readerTitle').textContent=marks?'Закладки':'Чтение';
  $('typeOptions').hidden=marks;
  $('readerMarks').hidden=!marks;
  $('readerPath').textContent=B[reading.b]+' · '+(reading.chapter||reading.file)+' · абз. '+tools.place.p;
  renderMarks();
  tools.showModal();
  message('');
  tools.scrollTop=0;
}
$('readerMenu').onclick=()=>showTools(false);
$('showMarks').onclick=()=>showTools(true);
tools.onclose=()=>{
  const place=tools.place;
  tools.place=null;
  $('readerMarks').hidden=true;
  $('readerMarks').replaceChildren();
  message('');
  finishReadingSettings(place);
};
function finishReadingSettings(place){
  const changed=linkNames!==$('linkNames').checked;
  if(changed){
    linkNames=$('linkNames').checked;
    save('links',linkNames);
  }
  if(!place||!readerVisible())return;
  if(changed)navigate(place.b,place.file,place.anchor,place.p,false,null,place.offset);
  else restorePlace(place);
}
$('fontLess').onclick=()=>setFont(font-1);
$('fontMore').onclick=()=>setFont(font+1);
$('linkNames').checked=linkNames;
$('markPlace').onclick=async()=>{
  if(!reading)return;
  const mark={...tools.place,label:$('readerPath').textContent};
  if(!await update(data=>data.bookmarks.unshift(mark),true)){
    message('Не удалось сохранить закладку. Проверьте свободное место и разрешения браузера, затем повторите попытку.');
    return;
  }

  renderMarks();
  message('Закладка сохранена');
};
enableChapterSwipe($('readerContent'));
$('librarySearch').onclick=()=>openSearch('');
$('readerSearch').onclick=()=>openSearch(reading.b);
function renderMarks(matches){
  for(const id of ['marks','readerMarks','favList']){
    if(matches&&id!=='favList')continue;
    if(id==='favList'&&!$('v-favorites').querySelector('[data-saved=marks][aria-pressed=true]'))continue;
    const box=$(id),key=id==='readerMarks'?reading?.b:bookScope;
    box.replaceChildren();
    if(id==='readerMarks'&&$('readerMarks').hidden)continue;
    const {safe,done}=restrictions();
    let restricted=false;
    for(const m of bookmarks){
      if(key&&m.b!==key)continue;
      const row=el('div',null,'mnem-row');
      const hidden=visibility.value==='names'||safe&&!done.includes(chapterKey(m.b,m.file,m.anchor));
      const label=hidden?B[m.b]+' · абз. '+m.p:m.label;
      if(matches&&!matches({title:label}))continue;
      const open=button(label,()=>{
        if(id==='favList')switchSection('library');
        if(!books[m.b]){
          message('Добавь EPUB «'+B[m.b]+'», чтобы открыть закладку.');
          $('importEPUB').focus();
          return;
        }
        navigate(m.b,m.file,m.anchor,m.p,true,null,m.offset);
      });
      open.disabled=hidden;
      restricted||=hidden;
      const remove=button('×',async()=>{
        let index;
        if(!await update(data=>{
          index=data.bookmarks.findIndex(item=>JSON.stringify(item)===JSON.stringify(m));
          if(index>=0)data.bookmarks.splice(index,1);
        })||index<0)return;
        renderMarks(matches);
        savedView.notice('Закладка удалена',null,'Отменить',async()=>{
          if(await update(data=>data.bookmarks.splice(index,0,m)))renderMarks(matches);
        });
      });
      remove.setAttribute('aria-label','Удалить закладку '+label);
      row.append(open,remove);
      box.append(row);
    }
    if(restricted)box.prepend(el('p','Часть закладок скрыта настройками защиты.','muted'));
    if(!box.childElementCount)box.append(el('p','Нет закладок','muted'));
  }
}
function renderLibrary(){
  readerView.shelf(books,positions,load('lastBook',''));
  renderMarks();
}
const chooseName=el('dialog');
chooseName.setAttribute('aria-labelledby','chooseNameTitle');
document.body.append(chooseName);
let returnPoint=null;
function followName(source,ids,fromBook){
  ids=ids.filter(id=>D[id]);
  if(!ids.length)return;
  function visit(id){
    if(chooseName.open)chooseName.close();
    if(fromBook){rememberPosition();preview(id,source);return}
    if(sheet.open){preview(id);return}
    preview(id,source);
  }
  if(ids.length===1)return visit(ids[0]);
  const heading=el('h3',source.textContent+' — кого открыть?');
  heading.id='chooseNameTitle';
  chooseName.replaceChildren(heading);
  for(const id of ids){
    const o=D[id];
    chooseName.append(button(directory.restricted()?directory.personName(o):o.name+' · '+o.role,()=>visit(id),'control name-choice'));
  }
  chooseName.append(button('Закрыть',()=>chooseName.close()));
  chooseName.showModal();
}
document.addEventListener('click',event=>{
  const note=event.target.closest('[data-note-name]');
  if(note)followName(note,referenceNames.lookup(note.dataset.noteName,note.dataset.noteBook),false);
  const search=event.target.closest('[data-mentions]');
  if(search)findMentions(search);
});

// Search imported text on demand. Only the displayed snippets live in the DOM.
async function findMentions(control){
  const box=control.nextElementSibling;
  const id=control.dataset.mentions;
  const results=[];
  let shown=0;
  const seq=searchSeq,read=readLimit();
  const status=el('p','Ищу в локальных книгах…','muted');
  box.replaceChildren(status);
  control.disabled=true;
  const more=button('Показать ещё',page);
  function page(){
    more.remove();
    for(const result of results.slice(shown,shown+25)){
      const {book,file,p,label}=result;
      box.append(button(label,()=>navigate(book,file,'',p),'control name-choice'));
      shown++;
    }
    if(shown<results.length)box.append(more);
  }
  try{
    await dbPromise;
    const scanned=[];
    for(const book of Object.keys(B)){
      if(!books[book]||(bookScope&&book!==bookScope))continue;
      const b=await getBook(book);
      if(read&&!b.exact)continue;
      scanned.push(B[book]);
      for(const row of await indexBook(b)){
        if(!box.isConnected||seq!==searchSeq)return;
        if(!row.p||!rowAllowed(row,read))continue;
        const {file,p,text}=row,chapter=row.chapter?.name||file;
        const passage=b.exact?{book,file,p}:undefined;
        for(const {word,ids,index} of referenceNames.matches(text,undefined,passage)){
          if(!ids.includes(id))continue;
          const start=Math.max(0,index-36),end=index+word.length+48;
          const excerpt=(start?'…':'')+text.slice(start,end)+(end<text.length?'…':'');
          const label=B[book]+' · '+chapter+(ids.length>1?' · возможны тёзки':'')+' — '+excerpt;
          results.push({book,file,p,label});
          break;
        }
      }
    }
    status.textContent=scanned.length
      ?scanned.join(', ')+' · абзацев с совпадениями: '+results.length+'. Проверьте имя по контексту.'
      :read?'Для поиска по прочитанному нужно точное издание.':'Добавьте EPUB в библиотеке, чтобы искать по тексту.';
    page();
  }catch(error){status.textContent=error.message}
  finally{control.disabled=false}
}
function appendText(parent,text,passage){
  if(!linkNames){parent.append(document.createTextNode(text));return}
  let last=0;
  for(const {word,ids,index} of referenceNames.matches(text,id=>D[id],passage)){
    parent.append(document.createTextNode(text.slice(last,index)));
    const link=button(word,()=>followName(link,ids,true),'name-link');
    if(ids.length>1)link.setAttribute('aria-haspopup','dialog');
    parent.append(link);
    last=index+word.length;
  }
  parent.append(document.createTextNode(text.slice(last)));
}
const backToText=button('↩ К тексту',()=>{
  // Reuse the reader entry so its own Back still leads to the source.
  if(returnPoint?.link.isConnected&&depth>returnPoint.depth)history.go(returnPoint.depth-depth);
},'control back-to-text');
backToText.hidden=true;
document.body.append(backToText);
function cleanText(x){return x.textContent.replace(/\s+/g,' ').trim()}
// Read only archive entries. Never insert EPUB markup or external URLs.
const pictureView=el('dialog',null,'picture-view');
pictureView.setAttribute('aria-label','Иллюстрация');
const pictureBox=el('div',null,'picture-box'),largePicture=el('img');
const zoomPicture=button('Увеличить',()=>{
  const zoomed=pictureBox.classList.toggle('zoomed');
  zoomPicture.textContent=zoomed?'Вписать':'Увеличить';
});
const pictureBar=el('div',null,'home-line');
const downloadPicture=el('a','Сохранить');
pictureBar.append(zoomPicture,downloadPicture,button('Закрыть ×',()=>pictureView.close()));
pictureBox.append(largePicture);
pictureView.append(pictureBar,pictureBox);
document.body.append(pictureView);
pictureView.onclick=e=>{if(e.target===pictureView)pictureView.close()};
pictureView.onclose=()=>{largePicture.removeAttribute('src');downloadPicture.removeAttribute('href')};

function clearChapter(){
  pictureView.close();
  const content=$('readerContent');
  for(const img of content.querySelectorAll('img'))if(img.src)URL.revokeObjectURL(img.src);
  content.replaceChildren();
}
async function renderPicture(n,parent,b,file){
  const path=n.getAttribute('src')||n.getAttribute('href')||n.getAttributeNS('http://www.w3.org/1999/xlink','href');
  if(!path)return;
  const alt=n.getAttribute('alt')||n.getAttribute('title')||'Иллюстрация';
  const trigger=button('',()=>{
    pictureBox.classList.remove('zoomed');
    zoomPicture.textContent='Увеличить';
    largePicture.alt=alt;
    largePicture.src=img.src;
    downloadPicture.href=img.src;
    downloadPicture.download=entry.split('/').pop();
    pictureView.showModal();
    pictureBox.scrollTo(0,0);
  },'book-picture');
  trigger.setAttribute('aria-label','Открыть изображение · '+alt);
  trigger.disabled=true;
  const img=el('img');
  img.alt=alt;
  img.decoding='async';
  trigger.append(img);
  parent.append(trigger);
  let entry;
  try{
    entry=resolve(file,path);
    if(!entry||!b.zip.entries.has(entry))throw Error('Нет локальной иллюстрации');
    const bytes=await b.zip.read(entry);
    if(!trigger.isConnected)return;
    const type=({jpg:'jpeg',jpeg:'jpeg',png:'png',webp:'webp',gif:'gif',avif:'avif',svg:'svg+xml'})[entry.split('.').pop().toLowerCase()];
    if(!type)throw Error('Неизвестный формат');
    await new Promise((ok,fail)=>{
      img.onload=ok;img.onerror=fail;
      img.src=URL.createObjectURL(new Blob([bytes],{type:'image/'+type}));
    });
    trigger.disabled=false;
  }catch{
    if(img.src)URL.revokeObjectURL(img.src);
    trigger.replaceWith(el('span',alt+' · не удалось загрузить изображение','muted'));
  }
}
function renderNode(n,parent,b,file,para){if(n.nodeType===3){appendText(parent,n.nodeValue,b.exact?{book:b.key,file,p:para.n}:undefined);return}if(n.nodeType!==1)return;let name=n.localName.toLowerCase();if(name==='img'||name==='image'||name==='svg'){
  const images=name==='svg'?tags(n,'image'):[n];
  for(const image of images)para.images.push(renderPicture(image,parent,b,file));
  return;
}
if(['script','style','iframe','object','embed','link','meta','audio','video','form'].includes(name))return;let target=parent;let allowed=['p','h1','h2','h3','h4','h5','h6','em','i','strong','b','sup','sub','blockquote','ul','ol','li','br','hr','table','tr','td','th','thead','tbody','caption'];if(name==='div'&&!n.querySelector('img,svg,image')&&/^title/.test(n.getAttribute('class')||'')){target=el('h3',cleanText(n));if(n===para.hit)para.target=target;if(n.getAttribute('id'))target.dataset.anchor=n.getAttribute('id');parent.append(target);return}if(name==='a'&&!n.querySelector('img,svg,image')){let href=n.getAttribute('href');if(href){let [p,a]=href.split('#'),f=p?resolve(file,p):file;if(f&&b.zip.entries.has(f)){target=button(cleanText(n),()=>navigate(b.key,f,a||''),'note-link');parent.append(target);return}}}if(allowed.includes(name)){target=el(name==='h1'?'h2':name);parent.append(target)}else if(n.getAttribute('id')){target=el('span');parent.append(target)}if(n.getAttribute('id'))target.dataset.anchor=n.getAttribute('id');if(n===para.hit)para.target=target;if(name==='p'&&(para.allParagraphs||(n.getAttribute('class')||'').split(/\s+/).includes('p1')))target.dataset.para=++para.n;for(let child of n.childNodes)renderNode(child,target,b,file,para)}
function readerVisible(){
  return reading&&tab==='library'&&!$('reader').hidden;
}
function readingTop(){
  return document.querySelector('.reader-nav').offsetHeight+12;
}
function readingPlace(){
  const top=readingTop(),ps=$('readerContent').querySelectorAll('[data-para]');
  let first=ps[ps.length-1];
  for(const node of ps){
    if(node.getBoundingClientRect().bottom>top){first=node;break}
  }
  const rect=first?.getBoundingClientRect();
  const offset=rect?.height?Math.max(0,Math.min(1,(top-rect.top)/rect.height)):0;
  return {...reading,p:Number(first?.dataset.para||1),offset};
}
function restorePlace(place){
  const node=$('readerContent').querySelector('[data-para="'+place.p+'"]');
  if(!node)return;
  const rect=node.getBoundingClientRect();
  scrollBy(0,rect.top-readingTop()+place.offset*rect.height);
}
function savePosition(position){
  return update(data=>{
    data.lastBook=position.b;
    data.positions[position.b]=position;
  });
}
function rememberPosition(){
  if(!readerVisible()||tools.open||$('options').open)return;
  savePosition(readingPlace());
}
let scrollTimer;window.addEventListener('scroll',()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(rememberPosition,180)},{passive:true});window.addEventListener('pagehide',rememberPosition);
function scrollReaderTo(target){
  if(!target)return;
  const reader=$('reader');
  const height=reader.querySelector('.reader-nav').offsetHeight;
  reader.style.setProperty('--reader-nav-height',height+'px');
  target.scrollIntoView({block:'start'});
}
function setFont(n){
  const size=Math.max(15,Math.min(30,n));
  if(size!==font){font=size;save('font',font)}
  document.documentElement.style.setProperty('--reading-size',font+'px');
  $('fontSize').textContent=font+' px';
  $('fontLess').disabled=font===15;
  $('fontMore').disabled=font===30;
}
let atlasReading='';
const backToAtlas=button('← К адресу в атласе',previousScreen);
backToAtlas.id='backToAtlas';
backToAtlas.hidden=true;
$('reader').querySelector('.reader-nav').prepend(backToAtlas);
async function navigate(k,file,anchor='',p=null,push=true,hit=null,offset=0,fromAtlas=null){try{
  if(sheet.open)sheet.close();
  const allowed=()=>fromAtlas?fromAtlas():!bookScope||bookScope===k||
    (atlasReading===k&&readerVisible());
  if(!allowed())return false;
  const b=await getBook(k);
  const missing=!b.zip.entries.has(file);
  if(missing){
    const first=b.toc.find(c=>b.zip.entries.has(c.file));
    if(!first)throw Error('В этом издании нет доступных разделов.');
    file=first.file;
    anchor=first.anchor;
    p=null;
    hit=null;
  }
  if(push&&readerVisible()){
    const previous=tools.place||readingPlace();
    if(previous.b!==k)savePosition(previous);
    readingHistory.push(previous);
    if(readingHistory.length>100)readingHistory.shift();
  }
  const doc=xml(await b.zip.text(file)),body=tags(doc,'body')[0];
  if(!body)throw Error('Нет текста раздела');
  if(!allowed())return false;
  if(fromAtlas){
    if(missing||!(p?body.querySelectorAll('p.p1')[p-1]:searchBlocks(body)[hit.index]))return false;
    switchSection('library');
    atlasReading=k;
  }
  backToAtlas.hidden=!atlasReading;
  if(!readerVisible())readingHistory=[];
  if(tools.open){tools.place=null;tools.close()}
  reading={b:k,file,anchor};

  if(!fromAtlas){
    if(searchOrigin?.overlay&&tab!=='library')switchSection('library');
    else show('library');
  }
  $('reader').hidden=false;
  const back=$('studyReturn');
  if(back){
    $('reader').querySelector('.reader-nav').prepend(back);
    back.focus({preventScroll:true});
  }
  const sel=$('chapterSelect');
  sel.replaceChildren();
  b.toc.forEach((c,i)=>{let o=el('option','— '.repeat(c.depth)+c.name);o.value=i;sel.append(o)});
  let ix=b.toc.findIndex(c=>c.file===file&&c.anchor===anchor);
  if(ix<0)ix=b.toc.findIndex(c=>c.file===file);
  sel.selectedIndex=ix;
  $('readerBack').disabled=!readingHistory.length;
  $('prevChapter').disabled=ix<=0;
  $('nextChapter').disabled=ix>=b.toc.length-1;
  message(missing?'В этом издании нет нужной главы. Открыто начало книги.':'');
  reading.chapter=b.toc[ix]?.name||'';
  const content=$('readerContent');
  clearChapter();
  const counter={n:0,images:[],hit:hit&&searchBlocks(body)[hit.index],
    allParagraphs:!b.exact&&!body.querySelector('p.p1')};
  for(const n of body.childNodes)renderNode(n,content,b,file,counter);
  setFont(font);
  const target=counter.target||(p?content.querySelector('[data-para="'+Number(p)+'"]'):
    [...content.querySelectorAll('[data-anchor]')].find(x=>x.dataset.anchor===anchor));
  if(counter.target&&fromAtlas)target.classList.add('target');
  else if(counter.target)highlight(target,hit.terms);
  if(p&&target&&!counter.target)target.classList.add('target');
  const chapter=reading;
  offset=Number.isFinite(offset)&&!missing?Math.max(0,Math.min(1,offset)):0;
  const start=target&&!p?[...content.querySelectorAll('[data-para]')].find(node=>
    node===target||target.compareDocumentPosition(node)&Node.DOCUMENT_POSITION_FOLLOWING):null;
  const saved=savePosition({...reading,p:p||Number(start?.dataset.para||1),offset});
  learning.reader(b,ix,!missing&&!hit&&!p&&!!anchor);
  const scrollToPlace=()=>{
    if(!readerVisible()||reading!==chapter)return;
    const match=counter.target?.querySelector('mark');
    if(match)match.scrollIntoView({block:'center'});
    else if(target&&p)restorePlace({p,offset});
    else scrollReaderTo(target||$('reader'));
    if(fromAtlas)saveScreen();
    if(p&&!target&&counter.n)message('Абзац не найден. Открыт раздел.');
  };
  if(target&&counter.images.length)Promise.all(counter.images).then(scrollToPlace);
  else scrollToPlace();
  await saved;
  return reading===chapter;
}catch(e){message(e.message);return false}}
function step(d){if(!reading)return;let b=opened.get(reading.b),i=$('chapterSelect').selectedIndex,c=b.toc[i+d];if(c)navigate(reading.b,c.file,c.anchor)}
function sourceReturn(parent,label){
  $('studyReturn')?.remove();
  if(!label)return;
  const back=button(label,previousScreen);
  back.id='studyReturn';
  parent.prepend(back);
}
async function openRef(r,returnLabel='Назад к источнику'){
  if(bookScope&&bookScope!==r.b)return;
  if(sheet.open)sheet.close();
  $('refDialog').close();
  switchSection('library');
  sourceReturn($('v-library'),'← '+returnLabel);
  const source={b:r.b,current:()=>pending===source&&tab==='library',
    open:()=>navigate(r.b,'OPS/'+r.f,r.anchor,r.p)};
  sourceImport(source);
  await libraryReady;
  if(!source.current())return;
  if(books[r.b]?.exact)return source.open();
  message((books[r.b]?'Точное издание не совпадает. ':'')+
    'Импортируй «'+B[r.b]+'», чтобы открыть абзац '+r.p+'.');
  $('importEPUB').focus({preventScroll:true});
}
$('readRef').onclick=()=>{if(activeRef)openRef(activeRef)};
const searchDialog=el('dialog',null,'book-search');
searchDialog.setAttribute('aria-labelledby','searchTitle');
searchDialog.innerHTML=`
  <div class="home-line"><h2 id="searchTitle">Поиск по тексту</h2><button id="closeSearch">Закрыть ×</button></div>
  <form id="searchForm">
    <input type="search" id="bookQuery" aria-label="Слова или фраза" placeholder="Например, яблоко раздора" maxlength="160" required>
    <button class="control" id="bookSearch">Найти</button>
    <select id="searchScope" aria-label="Где искать"></select>
    <label><input type="checkbox" id="exactPhrase"> Точная фраза</label>
  </form>
  <p class="muted" id="searchStatus" role="status"></p>
  <div id="bookResults"></div>`;
document.body.append(searchDialog);
const query=$('bookQuery'),scope=$('searchScope'),results=$('bookResults'),statusLine=$('searchStatus');
const availableBooks=()=>Object.keys(B).filter(k=>books[k]&&(!bookScope||bookScope===k));
let searchSeq=0;
function resetSearch(){
  searchSeq++;
  results.replaceChildren();
  statusLine.textContent=$('exactPhrase').checked?'Слова подряд в указанном порядке.':'Все слова в одном абзаце, в любом порядке.';
}
function openSearch(key){
  const keys=availableBooks();
  if(!keys.length)return;
  if(scope.policy!==visibility.value)resetSearch();
  scope.policy=visibility.value;
  const previous=scope.value;
  scope.replaceChildren();
  if(keys.length>1)scope.add(new Option('Все книги',''));
  for(const k of keys)scope.add(new Option(B[k],k));
  const keepScope=query.value&&(!previous||keys.includes(previous))&&(!key||!previous||key===previous);
  scope.value=keepScope?previous:key;
  if(!keepScope)resetSearch();
  if(scope.selectedIndex<0)scope.selectedIndex=0;
  if(!statusLine.textContent)resetSearch();
  searchDialog.showModal();
  query.focus({preventScroll:true});
  query.select();
  results.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
}
$('closeSearch').onclick=()=>searchDialog.close();
query.oninput=resetSearch;
scope.onchange=$('exactPhrase').onchange=()=>query.value.trim()?searchBook():resetSearch();
$('searchForm').onsubmit=e=>{e.preventDefault();searchBook()};
document.addEventListener('keydown',e=>{
  if(tab!=='library'||!(e.ctrlKey||e.metaKey)||e.code!=='KeyF'||!availableBooks().length||document.querySelector('dialog[open]'))return;
  e.preventDefault();
  openSearch($('reader').hidden?'':reading.b);
});

// The atlas uses p1 numbering. Keep a separate index for headings, verse and other editions.
function searchBlocks(body){
  return [...body.querySelectorAll('p,h1,h2,h3,h4,h5,h6,div[class^="title"]')]
    .filter(n=>!n.parentElement.closest('div[class^="title"]:not(:has(img,svg,image))'));
}
function indexBook(b){
  // Rapid successive searches share the same in-flight scan.
  return b.searchIndex??=scanBook(b).catch(error=>{delete b.searchIndex;throw error});
}
async function scanBook(b){
  const rows=[];
  for(const file of new Set(b.spine)){
    if(!/\.x?html?$/i.test(file))continue;
    const body=tags(xml(await b.zip.text(file)),'body')[0];
    if(!body)continue;
    const chapters=b.toc.filter(c=>c.file===file);
    const anchors=new Map(chapters.map(c=>[c.anchor,c]));
    let chapter=anchors.get(''),p=0;
    const blocks=searchBlocks(body);
    const selector=!b.exact&&!body.querySelector('p.p1')?'p':'p.p1';
    let index=0;
    for(const node of body.querySelectorAll('*')){
      if(anchors.has(node.id)&&node.id)chapter=anchors.get(node.id);
      const paragraph=node.matches(selector);
      if(paragraph)p++;
      if(node!==blocks[index])continue;
      const text=cleanText(node);
      // A heading may contain the next anchor. Never attribute it to the preceding chapter.
      const certain=chapter&&![...node.querySelectorAll('[id]')].some(n=>anchors.has(n.id));
      if(text)rows.push({file,chapter,index,p:paragraph?p:null,text,lower:norm(text),
        chapterKey:b.exact&&certain?chapterKey(b.key,file,chapter.anchor):null});
      index++;
    }
  }
  return rows;
}
function highlight(root,terms){
  // Split text nodes only, preserving links to cards and inline formatting.
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];
  let text='';
  while(walker.nextNode()){
    const node=walker.currentNode;
    nodes.push({node,start:text.length});
    text+=node.data;
  }
  const lower=text.toLowerCase().replace(/ё/g,'е');
  const marked=new Uint8Array(text.length);
  for(const term of terms){
    const words=term.split(' ');
    let pos=0;
    while((pos=lower.indexOf(words[0],pos))>=0){
      let end=pos+words[0].length,ok=true;
      for(const word of words.slice(1)){
        if(!/\s/.test(lower[end]||'')){ok=false;break}
        while(/\s/.test(lower[end]||''))end++;
        if(!lower.startsWith(word,end)){ok=false;break}
        end+=word.length;
      }
      if(ok)marked.fill(1,pos,end);
      pos+=words[0].length;
    }
  }
  for(const {node,start} of nodes){
    const parts=[];
    for(let i=0,j;i<node.length;i=j){
      const on=marked[start+i];
      for(j=i+1;j<node.length&&marked[start+j]===on;j++);
      const part=node.data.slice(i,j);
      parts.push(on?el('mark',part):part);
    }
    node.replaceWith(...parts);
  }
}
async function searchBook(){
  resetSearch();
  const q=norm(query.value).replace(/\s+/g,' ');
  if(!q)return;
  if(visibility.value==='names'){statusLine.textContent='В режиме «Только знакомство» текст книг скрыт.';return}
  const terms=$('exactPhrase').checked?[q]:[...new Set(q.split(' '))];
  const seq=searchSeq,hits=[],read=readLimit();
  const keys=scope.value?[scope.value]:availableBooks();
  statusLine.textContent='Ищу в книгах…';
  let shown=0;
  function page(){
    more.remove();
    for(const {k,row} of hits.slice(shown,shown+25)){
      const {file,chapter,text,lower,p,index}=row;
      const pos=Math.min(...terms.map(t=>lower.indexOf(t)));
      const start=Math.max(0,pos-60),end=pos+Math.max(115,q.length+45);
      const excerpt=el('span',(start?'…':'')+text.slice(start,end)+(end<text.length?'…':''));
      highlight(excerpt,terms);
      const link=button('',async()=>{
        results.querySelector('[aria-current]')?.removeAttribute('aria-current');
        link.setAttribute('aria-current','true');
        searchDialog.close();
        await navigate(k,file,chapter?.anchor||'',p,true,{index,terms});
      },'search-hit');
      link.append(el('small',B[k]+' · '+(chapter?.name||file)),excerpt);
      results.append(link);
      shown++;
    }
    if(shown<hits.length)results.append(more);
  }
  const more=button('Показать ещё',page);
  try{
    for(const k of keys){
      const rows=await indexBook(await getBook(k));
      if(seq!==searchSeq)return;
      for(const row of rows)if(rowAllowed(row,read)&&terms.every(t=>row.lower.includes(t)))hits.push({k,row});
    }
    statusLine.textContent=!hits.length&&read?'Нет совпадений в прочитанных главах точного издания.':hits.length?'Найдено фрагментов: '+hits.length:'Ничего не найдено. Попробуй часть слова.';
    page();
    query.blur();
  }catch(e){if(seq===searchSeq)statusLine.textContent='Не удалось выполнить поиск. '+e.message}
}

// A horizontal flick on the text turns one section. Leave system edge gestures alone.
function enableChapterSwipe(content){
  let start;
  content.addEventListener('touchstart',e=>{
    const t=e.touches[0];
    start=e.touches.length===1&&t.clientX>24&&t.clientX<innerWidth-24
      ?{x:t.clientX,y:t.clientY,time:e.timeStamp,chapter:reading}:null;
  },{passive:true});
  content.addEventListener('touchmove',e=>{
    if(start&&(e.touches.length!==1||Math.abs(e.touches[0].clientY-start.y)>45))start=null;
  },{passive:true});
  content.addEventListener('touchcancel',()=>start=null);
  content.addEventListener('touchend',e=>{
    const from=start;
    start=null;
    if(!from||from.chapter!==reading||e.timeStamp-from.time>700||!getSelection().isCollapsed||window.visualViewport?.scale>1)return;
    const t=e.changedTouches[0],dx=t.clientX-from.x,dy=t.clientY-from.y;
    if(Math.abs(dx)>=Math.max(65,Math.abs(dy)*2.5))step(dx<0?1:-1);
  },{passive:true});
}

// Personal learning: favorite cards, active recall and scheduled reviews.
const stars=new WeakMap();
window.materialStar=(ref,{title,label,onChange}={})=>{
  // The atlas can temporarily show books outside the global selection.
  if(ref.type==='place'&&!learning.materialResolver()([ref]).length)return null;
  const star=button('',()=>savedView.toggle(ref,star,onChange));
  star.dataset.star=ref.type;
  if(label)star.setAttribute('aria-label',label);
  const render=()=>{
    const active=load('saved',[]).some(item=>item.type===ref.type&&item.key===ref.key&&item.version===ref.version);
    const text=title===undefined?(active?'★ В избранном':'☆ Избранное'):
      (active?'★':'☆')+(title?' '+title:'');
    star.setAttribute('aria-pressed',active);
    if(star.textContent!==text)star.textContent=text;
  };
  stars.set(star,render);
  render();
  return star;
};
function refreshButtons(){
  for(const root of [document,$('v-atlas').shadowRoot]){
    if(!root)continue;
    for(const star of root.querySelectorAll('[data-star]'))stars.get(star)?.();
  }
  for(const x of document.querySelectorAll('[data-fav]')){
    const active=favorites.has(x.dataset.fav);
    const label=active?'★ В избранном':'☆ Избранное';
    x.setAttribute('aria-pressed',active);
    if(x.textContent!==label)x.textContent=label;
  }
}
new MutationObserver(refreshButtons).observe($('out'),{childList:true,subtree:true});
function backupPanel(){
  const backup=el('div',null,'settings-copy backup');
  const exportStatus=el('p');exportStatus.role='status';
  backup.append(el('p','Профиль хранится только на устройстве, без аккаунта и синхронизации. Очистка данных браузера удалит профиль и книги. Скачай JSON с историей, коллекциями, закладками, позициями, настройками, результатами и текущим занятием с оценкой. EPUB сохрани отдельно.','muted'),
    button('Создать резервную копию',()=>exportData(exportStatus)),exportStatus,importControl());
  return backup;
}
document.addEventListener('click',event=>{
  const star=event.target.closest('[data-fav]');
  if(star)savedView.toggle({type:'person',key:star.dataset.fav},star);
});

function composition(data){
  const count=value=>Object.keys(value||{}).length;
  const parts=[];
  if(!directory.restricted()&&!bookScope){
    parts.push('звёзд '+(data.saved?.length??data.favorites.length+(data.learning?.stars.length||0)));
    if(data.collections)parts.push('коллекций '+data.collections.length);
    if('learning' in data)parts.push('вопросов с ответами '+count(data.learning?.reviews));
  }
  parts.push('позиций '+count(data.positions),'закладок '+data.bookmarks.length);
  if(data.local)parts.push('история '+(['mnem-visits','mnem-recent','mnem-history-facts'].some(k=>JSON.parse(data.local[k]||'[]').length)?'есть':'нет'),
    'занятие '+(data.practice?'есть':'нет'));
  return parts.join(', ');
}

function importControl(){
  const input=el('input');input.type='file';input.accept='.json';input.hidden=true;
  const panel=el('div'),status=el('p');status.role='status';
  panel.append(input,button('Восстановить из файла',()=>input.click()),status);
  input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    input.value='';
    status.textContent='';
    try{
      const data=JSON.parse(await file.text());
      const changes=backupChanges(data);
      const current=await profile.backup();
      const note=data.version===1?'Заменятся только избранные персонажи, позиции и закладки.':
        data.version===2?'Коллекции, последняя книга, история просмотров и оформление устройства сохранятся. Занятие сбросится.':
        data.version===3?'История просмотров и настройки устройства сохранятся. Занятие сбросится.':
        'Весь профиль будет заменён без объединения.';
      if(!confirm('Сейчас — '+composition(current)+'\nКопия v'+data.version+' — '+composition(changes)+
        '\n'+note+' EPUB останутся на устройстве. Чтобы сначала сохранить профиль, выбери «Отмена», затем «Создать резервную копию». Восстановить данные?'))return;
      await profile.restore(changes);
      window.removeEventListener('pagehide',rememberPosition);location.reload();
    }catch{status.textContent='Не удалось восстановить данные. Проверь файл и свободное место.'}
  };
  return panel;
}
async function exportData(status){
  status.textContent=learning.hasPendingAnswer()
    ?'Последний ответ не вошёл в копию. Вернитесь в тренировку, повторите запись и скачайте копию ещё раз.':'';
  try{
    const data=await profile.backup();
    backupChanges(data);
    userStorage.download(data);
  }catch{
    status.textContent='Не удалось прочитать сохранённые данные. Проверьте доступ к хранилищу и повторите скачивание.';
  }
}

const timeline=installHistory({el,button,load,openMaterial,resolve:items=>learning.materialResolver()(items)});

// A modal keeps the reading position and the question underneath intact.
const sheet=el('dialog',null,'person-sheet');
sheet.setAttribute('aria-labelledby','sheetTitle');
document.body.append(sheet);
let trail=[],origin=null,originY=0;
sheet.addEventListener('close',()=>{
  if(sheet.open)return;
  if(origin?.isConnected&&origin.getClientRects().length){
    origin.focus({preventScroll:true});
    window.scrollTo(0,originY);
  }
  origin=null;
});
function preview(id,source=null,back=false){
  if(!D[id])return;
  if(!sheet.open){trail=[];origin=source;originY=scrollY}
  if(!back&&trail.at(-1)!==id)trail.push(id);
  window.trackRecent(id);
  const o=D[id];
  sheet.innerHTML=`<div class="sheet-bar"><button class="control" id="sheetBack" ${trail.length<2?'hidden':''}>←</button><h2 id="sheetTitle">${esc(directory.personName(o))}</h2><button class="control" id="sheetClose" aria-label="Закрыть карточку">×</button></div>
    <div class="sheet-content"><div class="identity">${artwork(o)}<span>${directory.restricted()?'':esc(K[o.k])}</span></div>
    <div class="directory-card"></div>
    <div class="mnem-row"><button class="control" data-fav="${id}"></button><button class="control" id="fullCard">Полная карточка →</button></div></div>`;
  directory.mount(o,sheet.querySelector('.directory-card'),true);
  $('sheetClose').onclick=()=>sheet.close();
  $('sheetBack').setAttribute('aria-label','Предыдущий персонаж');
  $('sheetBack').onclick=()=>{trail.pop();preview(trail.at(-1),null,true)};
  $('fullCard').onclick=()=>leaveSheet(id,'card');
  if(!directory.restricted()){
    const center=button('В центр древа',()=>leaveSheet(id,'tree'));
    center.id='centerTree';
    $('fullCard').after(center);
  }
  refreshButtons();
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;
  $('sheetClose').focus({preventScroll:true});
  let start=null;
  const bar=sheet.querySelector('.sheet-bar');
  bar.onpointerdown=e=>{
    if(e.target.closest('button'))return;
    start=e.clientY;bar.setPointerCapture(e.pointerId);
  };
  bar.onpointerup=e=>{
    if(start!==null&&e.clientY-start>55)sheet.close();
    start=null;
  };
  bar.onpointercancel=()=>{start=null};
}
function leaveSheet(id,act){
  if(tab==='library'&&!$('atlasSearchPanel').open&&origin)returnPoint={link:origin,depth};
  sheet.close();
  if(tab==='personal'&&act===profileTab&&id===selected&&standaloneTree()){
    $('personaltree').querySelector('.focus')?.scrollIntoView({block:'center',inline:'center'});
    return;
  }
  go(id,act,origin);
}
sheet.addEventListener('click',e=>{
  if(e.target===sheet){
    const r=sheet.getBoundingClientRect();
    if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)sheet.close();
  }
  const link=e.target.closest('[data-person]');
  if(!link)return;
  e.stopPropagation();
  if(['tree','family'].includes(link.dataset.act))leaveSheet(link.dataset.person,link.dataset.act);
  else preview(link.dataset.person);
});
$('profile').addEventListener('click',event=>{
  const link=event.target.closest('[data-person]');
  if(!link||standaloneTree())return;
  event.stopPropagation();
  if(link.dataset.person===selected&&link.dataset.act)go(selected,link.dataset.act,link);
  else preview(link.dataset.person,link);
});
// Diagram nodes open a preview. Search results still navigate directly.
for(const root of [$('personaltree'),$('overviewcontent'),$('v-kin')]){
  root.addEventListener('click',event=>{
    const link=event.target.closest('[data-person]');
    if(!link||directory.restricted())return;
    event.stopPropagation();
    preview(link.dataset.person,link);
  });
}
const learning=createStudy({button,el,load,storedRound:()=>profile.practice,updateProfile:update,openRef,preview});
$('copySettings').append(backupPanel());
const savedView=installSaved({el,button,load,learning,update,renderMarks,timeline,openMaterial});
window.savedNavigation=savedView;
let settingsPlace=null;
const applyTheme=installSettings({load,save,renderSettings:learning.renderSettings,
  openReading(){
    settingsPlace=readerVisible()?readingPlace():null;
    setFont(font);
    $('typeOptions').hidden=false;
    $('readingStyle').append($('typeOptions'));
  },
  closeReading(){
    $('markPlace').before($('typeOptions'));
    finishReadingSettings(settingsPlace);
    settingsPlace=null;
  }
});
$('openLibrary').onclick=()=>{
  $('options').close();
  switchSection('library');
};
window.storyNavigation=learning.navigation;
const accessKey=state=>JSON.stringify([!!state?.safe,!!state?.intro,state?.done||[]]);
let lastIntro=!!profile.data.learning?.intro;
let lastAccess=accessKey(profile.data.learning),lastSafe=!!profile.data.learning?.safe;
profile.changed=data=>{
  favorites=new Set(data.favorites);
  positions=data.positions;
  bookmarks=data.bookmarks;
  if(tab==='library'&&$('reader').hidden)renderLibrary();
  refreshButtons();
  applyTheme();
  const access=accessKey(data.learning);
  if(access!==lastAccess){
    lastAccess=access;
    searchIndex=null;searchOrigin=null;temporary=false;
    for(const link of document.querySelectorAll('[data-mentions]'))link.nextElementSibling?.replaceChildren();
    searchVersion++;clearTimeout(searchTimer);
    $('globalResults').replaceChildren();
    $('globalCount').textContent='';
    resetSearch();
    const safe=!!data.learning?.safe;
    const intro=!!data.learning?.intro;
    if(lastIntro!==intro)visibility.value=intro?'names':safe?'read':'all';
    else if(lastSafe!==safe&&visibility.value!=='names')visibility.value=safe?'read':'all';
    lastIntro=intro;
    lastSafe=safe;
    timeline.renderRecent();
    if(sheet.open)sheet.close();
    for(const dialog of document.querySelectorAll('.portrait-browser[open],.enlarged[open],#refDialog[open]'))dialog.close();
    if(tab==='cards')renderCards();
    if(tab==='atlas')window.geography.enter(bookScope);
    if(tab==='library')show(tab);
  }
  learning.sync(data.learning);
  window.refreshBookContext(lastSafe);
};

const exitReading=button('Выйти',()=>setFocusMode(false));
exitReading.id='exitReading';
document.body.append(exitReading);
$('readerContent').onclick=e=>{
  if(!e.target.closest('button,a,input')&&getSelection().isCollapsed)setFocusMode(!document.body.classList.contains('reading-focus'));
};
function setFocusMode(active){
  const place=readerVisible()?readingPlace():null;
  document.body.classList.toggle('reading-focus',active);
  if(active)exitReading.focus({preventScroll:true});
  else if(place)$('focusReading').focus({preventScroll:true});
  if(!active&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  if(place)restorePlace(place);
}
document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement&&document.body.classList.contains('reading-focus'))setFocusMode(false);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.body.classList.contains('reading-focus'))setFocusMode(false);
});

installTreeControls(el,button);

window.savePlace=rememberPosition;
window.readerNavigation={
  async openAtlas(row,current,status){
    const unavailable='Не удалось открыть абзац';
    try{
      await libraryReady;
      if(!current())return unavailable;
      if(!books[row.book]?.exact){
        const root=status.getRootNode();
        root.querySelector('#atlasImport')?.remove();
        const input=$('importEPUB').cloneNode();
        input.multiple=false;
        input.removeAttribute('id');
        const add=button('Добавить EPUB · '+B[row.book],()=>input.click());
        add.id='atlasImport';
        input.onchange=()=>importFiles(input,t=>status.textContent=t,{
          b:row.book,current,open:async()=>{
            root.querySelector('[data-act=read]').focus({preventScroll:true});
            const error=await this.openAtlas(row,current,status);
            if(error)status.textContent=error;
          }
        });
        status.after(add);
        return books[row.book]?'Другое издание. Для сверки нужен исходный EPUB':'Добавьте книгу в библиотеку';
      }
      const target=await AtlasReader.resolve(row,await getBook(row.book),searchBlocks);
      if(!target||!current())return unavailable;
      const opened=await navigate(target.book,target.file,'',target.p,false,target.hit,0,current);
      return opened?'':unavailable;
    }catch{return unavailable}
  },
  snapshot(){
    if(!readerVisible())return null;
    return {place:tools.place||readingPlace(),atlas:atlasReading,sourceLabel:$('studyReturn')?.textContent,
      focus:document.body.classList.contains('reading-focus')};
  },
  restore(saved){
    const place=saved?.place;
    atlasReading=saved?.atlas||'';
    backToAtlas.hidden=!atlasReading;
    $('reader').hidden=!place||!books[place.b];
    sourceReturn($('reader').querySelector('.reader-nav'),!$('reader').hidden&&saved.sourceLabel);
    if(tools.open){tools.place=null;tools.close()}
    document.body.classList.toggle('reading-focus',!!saved?.focus&&!$('reader').hidden);
    if($('reader').hidden)return false;
    if(reading?.b===place.b&&reading.file===place.file&&reading.anchor===place.anchor)return false;
    readingHistory=[];
    navigate(place.b,place.file,place.anchor,place.p,false,null,place.offset);
    return true;
  }
};
let searchIndex=null,searchVersion=0,searchTimer,searchOrigin=null,temporary=false;
const homeInput=$('homeSearch'),visibility=$('visibility'),kind=$('resultKind');
// The home page and the dialog share one index, one set of controls and one visibility policy.
const panel=$('atlasSearchPanel'),slot=$('homeSearchSlot'),fields=$('atlasFields');
let underlying=null,restoreHit=null;
function currentQuery(){
  const selector='.search-hit,[data-source-book],#compareQuery';
  const link=underlying?.hit||fields.querySelector(':is('+selector+'):focus')||
    (fields.contains(lastControl)&&lastControl.matches(selector)?lastControl:null);
  const counts={};
  for(const group of $('globalResults').querySelectorAll('section[data-type]')){
    const type=group.dataset.type;
    counts[type]=(counts[type]||0)+group.querySelectorAll('.search-hit').length;
  }
  return {query:homeInput.value,kind:kind.value,filters:$('searchFilters').open,counts,
    top:scrollY,merged:$('globalResults').hasAttribute('data-merged'),
    type:link?.closest('[data-type]')?.dataset.type,key:link?.dataset.key||link?.dataset.personKey,source:link?.dataset.sourceBook};
}
function panelSnapshot(){
  return underlying?{...currentQuery(),top:panel.scrollTop}:null;
}
function openAtlasPanel(saved){
  if(underlying)return;
  if(!restoringScreen)saveScreen();
  underlying={search:currentQuery(),y:scrollY,policy:visibility.value,origin:searchOrigin};
  slot.style.height=slot.offsetHeight+'px';
  panel.insertBefore(fields,$('atlasHint'));
  const initial=saved||(tab==='home'?underlying.search:{query:'',kind:''});
  homeInput.value=initial.query;
  kind.value=initial.kind;
  $('searchFilters').open=!!initial.filters;
  openLayer(panel);
  panel.scrollTop=0;
  homeInput.focus({preventScroll:true});
  restoreHit=saved||null;
  resetTemporary();
}
function dismissAtlasPanel(navigating=false){
  if(!underlying)return;
  const {search,y,policy,origin}=underlying;
  underlying=restoreHit=null;
  if(panel.open)panel.close();
  slot.append(fields);
  slot.style.height='';
  homeInput.value=search.query;
  kind.value=search.kind;
  $('searchFilters').open=search.filters;
  searchVersion++;
  clearTimeout(searchTimer);
  if(temporary){temporary=false;searchIndex=null}
  if(navigating)return;
  if(tab==='home'){
    if(policy!==visibility.value)renderHome();
    else globalSearch();
  }
  else if(tab==='library'){
    searchOrigin=policy===visibility.value?origin:null;
    backToSearch.hidden=!searchOrigin;
  }else if(policy!==visibility.value)show(tab);
  $('findAtlas').focus({preventScroll:true});
  scrollTo(0,y);
}
window.atlasPanel={homeQuery:()=>underlying?.search||currentQuery(),snapshot:panelSnapshot,
  restoreHome:saved=>{restoreHit=saved;$('searchFilters').open=!!saved.filters},
  open:openAtlasPanel,dismiss:()=>dismissAtlasPanel(true)};
$('findAtlas').onclick=()=>openAtlasPanel();
$('findAtlas').setAttribute('aria-haspopup','dialog');
document.addEventListener('keydown',e=>{
  if(e.key!=='/'||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('input,textarea,select,[contenteditable]')||
    document.querySelector('dialog[open]'))return;
  e.preventDefault();
  openAtlasPanel();
});
$('closeAtlasSearch').onclick=()=>dismissAtlasPanel();
panel.oncancel=e=>{e.preventDefault();dismissAtlasPanel()};
panel.onkeydown=e=>{
  if(e.key==='Escape'){
    e.preventDefault();
    e.stopPropagation();
    dismissAtlasPanel();
  }
};
panel.onclick=e=>{
  if(e.target!==panel)return;
  const r=panel.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismissAtlasPanel();
};
const backToSearch=button('← К результатам поиска',()=>{
  if(searchOrigin?.overlay){
    if(searchOrigin.tab==='library'){
      backToSearch.hidden=true;
      openAtlasPanel(searchOrigin.overlay);
    }
    else history.back();
  }else switchSection('home');
});
backToSearch.id='backToSearch';
backToSearch.hidden=true;
function restrictions(){
  const {done=[],safe=false}=load('learning',{});
  return {done,safe:safe||visibility.value==='read',namesOnly:visibility.value==='names'&&!temporary};
}
function openHit(hit,link){
  rememberQuery();
  if(underlying)underlying.hit=link;
  if(hit.type==='place'){
    link.focus({preventScroll:true});
    return window.openGeography({name:hit.key,book:bookScope},link);
  }
  if(hit.type==='person'){
    go(hit.key,'card',link);
  }else if(hit.type==='relation')go(hit.person,'family');
  else if(hit.type==='episode')learning.openEpisode(hit.key,restrictions().safe);
  else if(hit.type==='fact')learning.story(hit.key);
  else if(hit.type==='question')learning.launchQuestion(hit.key);
  else{
    searchOrigin={link,y:scrollY,tab,overlay:panelSnapshot()};
    const {row,terms}=hit;
    navigate(hit.book,row.file,row.chapter?.anchor||'',row.p,!!readerVisible(),{index:row.index,terms}).then(ok=>{
      if(!ok&&(tab==='home'||panel.open)&&link.isConnected){
        searchOrigin=null;
        $('globalCount').textContent='Не удалось открыть раздел';
      }
    });
  }
}
const searchLabels={person:'Персонажи',fact:'Факты',episode:'Эпизоды',relation:'Связи',question:'Тренировки',place:'Места',book:'В книгах'};
function searchThumbnail(link,hit){
  if(visibility.value!=='all')return;
  if(hit.type==='person')link.insertAdjacentHTML('beforeend',portrait(D[hit.key]));
  if(hit.type==='episode')link.insertAdjacentHTML('beforeend',episodeArt({id:hit.key,title:hit.title}));
  if(hit.type==='place'&&hit.thumb){
    const img=el('img');
    img.src='assets/atlas/'+hit.thumb;
    img.alt='';
    link.append(img);
  }
}
function searchGroup(hits,offset=0,leading=false){
  if(!hits.length)return;
  const type=hits[0].type;
  const section=el('section');
  section.dataset.type=type;
  const title=hits[0].answer?(hits.length===1?'Ответ':'Ответы по книгам'):searchLabels[type];
  section.append(el('h2',title+(leading?'':' · '+(hits.length+offset))));
  let shown=0;
  const more=button('Показать ещё',()=>{section.dataset.expanded='';page()});
  function page(){
    more.remove();
    const limit=leading?hits.length:shown?shown+4:4-(offset%4);
    for(const hit of hits.slice(shown,limit)){
      const inline=temporary&&['fact','question','episode','relation'].includes(hit.type);
      const link=inline?el('article',null,'search-hit'):button('',()=>openHit(hit,link),'search-hit');
      link.dataset.key=hit.key;
      const label=hit.book?(B[hit.book]||'Несколько книг')+' · '+hit.title:hit.title;
      link.append(el('strong',label),el('span',hit.detail));
      for(const field of link.children)atlasSearch.emphasize(field,homeInput.value);
      if(hit.answer)link.dataset.answer='';
      if(hit.books){
        link.dataset.books=hit.books;
        link.append(el('small',[...hit.books].map(b=>B[b]).join(' · '),'source-books'));
      }
      searchThumbnail(link,hit);
      section.append(link);
      if(hit.refs?.length&&!temporary){
        const sources=el('div',null,'search-sources');
        for(const ref of hit.refs){
          const source=button(B[ref.b]+' · §'+ref.p,()=>{
            rememberQuery();
            source.focus({preventScroll:true});
            if(underlying)underlying.hit=source;
            openRef(ref);
          },'source-link');
          source.setAttribute('aria-label','Открыть источник · '+hit.title+' · '+B[ref.b]+', абзац '+ref.p);
          source.dataset.sourceBook=ref.b;
          source.dataset.personKey=hit.key;
          sources.append(source);
        }
        section.append(sources);
      }
      shown++;
    }
    if(shown<hits.length)section.append(more);
  }
  page();
  $('globalResults').append(section);
  const count=restoreHit?.counts?.[type]-offset;
  while(shown<count&&shown<hits.length)page();
  if(restoreHit?.type===type){
    const index=hits.findIndex(hit=>hit.key===restoreHit.key);
    if(index<0)return;
    while(shown<=index)page();
    const link=section.querySelectorAll('.search-hit')[index];
    const source=restoreHit.source&&link.nextElementSibling?.querySelector('[data-source-book="'+restoreHit.source+'"]');
    (source||link).focus({preventScroll:true});
    restoreHit.type=null;
  }
}
// Keep the first four in score order. Count them towards each group's first page.
function rankedGroups(hits){
  hits.sort((a,b)=>b.score-a.score);
  const lead=hits.slice(0,4);
  const groups=new Map();
  for(const hit of hits){
    if(!groups.has(hit.type))groups.set(hit.type,[]);
    groups.get(hit.type).push(hit);
  }
  if(lead.every(h=>h.type===lead[0].type&&!h.answer)){
    for(const rows of groups.values())searchGroup(rows);
    return;
  }
  const offsets=new Map();
  for(let i=0;i<lead.length;){
    const {type,answer}=lead[i];
    let end=i+1;
    while(end<lead.length&&lead[end].type===type&&!!lead[end].answer===!!answer)end++;
    const run=lead.slice(i,end);
    searchGroup(run,0,true);
    offsets.set(type,(offsets.get(type)||0)+run.length);
    i=end;
  }
  for(const [type,rows] of groups){
    const offset=offsets.get(type)||0;
    searchGroup(rows.slice(offset),offset);
  }
}
function readLimit(){
  const state=load('learning',{});
  if(visibility.value==='names')return new Set();
  return state.safe||visibility.value==='read'?new Set(state.done):null;
}
function rowAllowed(row,read){
  return !read||row.chapterKey&&read.has(row.chapterKey);
}
async function searchVolumes(query,keys,read,version,entries){
  const phrase=norm(query);
  const matches=atlasSearch.paragraphMatcher(query),hits=[];
  let failed=false;
  for(const key of keys){
    try{
      const book=await getBook(key);
      if(version!==searchVersion)return;
      if(read&&!book.exact)continue;
      const rows=await indexBook(book);
      if(version!==searchVersion)return;
      for(const row of rows){
        if(!rowAllowed(row,read))continue;
        const terms=matches(row);
        if(!terms)continue;
        const pos=Math.min(...terms.map(t=>row.lower.indexOf(t)));
        const start=Math.max(0,pos-55),end=pos+125;
        const detail=(start?'…':'')+row.text.slice(start,end)+(end<row.text.length?'…':'');
        hits.push({type:'book',key:key+':'+row.file+':'+row.index,book:key,row,terms,
          title:row.chapter?.name||row.file,detail,score:row.lower===phrase?80:row.lower.includes(phrase)?0.8:0.5});
      }
    }catch{failed=true}
  }
  if(version!==searchVersion)return;
  hits.sort((a,b)=>b.score-a.score);
  const results=$('globalResults');
  // A verbatim passage may beat a passing mention. Don't move a result
  // someone is already using or a group they have expanded.
  if(restoreHit?.merged||hits[0]?.score>1&&entries.length&&!restoreHit&&
    !results.contains(document.activeElement)&&!results.querySelector('[data-expanded]')){
    results.replaceChildren();
    results.dataset.merged='';
    rankedGroups(entries.concat(hits));
  }else searchGroup(hits);
  searchCount(entries.length+hits.length);
  if(restoreHit){
    if(panel.open)panel.scrollTop=restoreHit.top;
    else if(restoreHit.merged||restoreHit.counts?.book)scrollTo(0,restoreHit.top);
    restoreHit=null;
  }
  if(failed)$('globalResults').append(el('p','Не все книги удалось открыть.','muted'));
}
function searchCount(total){
  if($('compareQuery'))total++;
  $('globalCount').textContent=total?'Найдено · '+total:'Совпадений нет';
  if(!total){
    const restricted=visibility.value!=='all';
    $('globalResults').append(el('p',restricted?'Отметь прочитанные главы в настройках или измени режим сведений в фильтрах.':'Попробуй другое имя или меньше деталей.','muted'));
  }
}
function searchPlaces(query){
  const view=Atlas.select(bookScope?[bookScope]:undefined);
  const term=norm(query);
  const hits=[];
  for(const name of view.search(query)){
    const card=view.card(name);
    if(!card.mentions.length)continue;
    const score=norm(name.split(' (')[0])===term||norm(name)===term?94:card.forms.some(form=>norm(form)===term)?84:65;
    const thumb=card.panorama&&view.graphic(card.panorama)&&atlasSamples.find(item=>item.id===card.panorama)?.thumb;
    hits.push({type:'place',key:name,title:name,detail:'Атлас · есть спойлеры',score,thumb});
  }
  return hits;
}
function globalSearch(){
  if(underlying)underlying.hit=null;
  const version=++searchVersion;
  clearTimeout(searchTimer);
  searchOrigin=null;
  const query=homeInput.value.trim();
  $('globalSearch').hidden=!query;
  if(!panel.open)$('homeContent').hidden=!!query;
  $('atlasHint').hidden=!!query;
  $('globalResults').replaceChildren();
  $('compareQuery')?.remove();
  delete $('globalResults').dataset.merged;
  $('globalCount').textContent='';
  const locked=!!load('learning',{}).safe;
  visibility.options[0].disabled=locked;
  if(locked&&visibility.value==='all')visibility.value='read';
  suggestQueries();
  const filters=[bookScope&&B[bookScope],kind.value&&kind.selectedOptions[0].text,visibility.value!=='all'&&visibility.selectedOptions[0].text];
  $('searchFilters').querySelector('summary').textContent=['Фильтры',...filters.filter(Boolean)].join(' · ');
  if(!query){
    if(!panel.open)renderHomeIndex();
    return;
  }
  const {safe,done,namesOnly}=restrictions();
  $('searchPolicy').textContent=temporary?'Раскрыта только выдача этого запроса. Для перехода к сюжетам и вопросам измени режим сведений.':namesOnly?'Только имена. Сюжетные сведения скрыты.':
    safe?'Только отмеченные главы. Связи без точных источников скрыты.':'';
  $('revealSearch').hidden=visibility.value!=='names';
  $('revealSearch').textContent=temporary?'Снова скрыть':'Раскрыть для этого запроса';
  const type=kind.value;
  const keys=availableBooks().filter(k=>!safe||books[k].exact);
  let hits=[];
  if(type!=='book'&&type!=='place'){
    searchIndex??=atlasSearch.build({episodes:learning.episodes,people:L,facts:catalog.facts,questions:learning.questions(),book:bookScope,safe,done,namesOnly});
    hits=searchIndex.find(query).filter(x=>!type||x.type===type);
    if(!type||type==='relation'){
      const pair=pairSearch(query);
      if(pair){
        // This action stays above the ranking, even when EPUB matches arrive later.
        const compare=button('Как связаны · '+pair.a.name+' и '+pair.b.name,()=>{
          rememberQuery();
          if(underlying)underlying.hit=compare;
          openPair(pair.a.id,pair.b.id);
        });
        compare.id='compareQuery';
        compare.dataset.key='pair:'+pair.a.id+':'+pair.b.id;
        $('globalResults').before(compare);
        if(restoreHit?.key===compare.dataset.key)compare.focus({preventScroll:true});
      }
    }
    if(!type||type==='person'){
      const kin=kinSearch(query,{book:bookScope,safe,namesOnly});
      const ids=new Set(kin.map(h=>h.key));
      hits=kin.concat(hits.filter(h=>h.type!=='person'||!ids.has(h.key)));
    }
  }
  // Atlas addresses count every paragraph and have no reliable chapter boundary.
  if(!safe&&(!type||type==='place')){
    const places=searchPlaces(query);
    hits.push(...places);
  }else if(type==='place'){
    $('globalCount').textContent='Места скрыты в режиме «По прочитанному».';
    return;
  }
  const volumes=!namesOnly&&(!type||type==='book')&&keys.length;
  if(!volumes||!restoreHit?.merged)rankedGroups(hits);
  if(panel.open&&restoreHit)panel.scrollTop=restoreHit.top;
  if(volumes){
    $('globalCount').textContent='Ищу в книгах…';
    searchTimer=setTimeout(()=>searchVolumes(query,keys,safe?new Set(done):null,version,hits),220);
  }else{
    restoreHit=null;
    searchCount(hits.length);
    if(type==='book'&&!keys.length)$('globalResults').append(el('p',safe?'Для поиска по прочитанному нужно точное издание.':'Добавь EPUB в библиотеке.','muted'));
  }
}
function resetTemporary(){
  if(temporary){temporary=false;searchIndex=null}
  globalSearch();
}
// Queries stay in this tab, separated by book. Never suggest private text under protection.
const recentQueries=new Map();
const tips=$('searchTips');
function rememberQuery(){
  const q=homeInput.value.trim();
  if(!q||visibility.value!=='all')return;
  const previous=recentQueries.get(bookScope)||[];
  recentQueries.set(bookScope,[q,...previous.filter(item=>norm(item)!==norm(q))].slice(0,5));
}
function suggestQueries(){
  tips.replaceChildren();
  tips.hidden=!!homeInput.value.trim()||!fields.contains(document.activeElement);
  if(tips.hidden)return;
  const unrestricted=visibility.value==='all';
  function suggest(q){
    tips.append(button(q,()=>{
      homeInput.value=q;
      homeInput.focus({preventScroll:true});
      homeInput.oninput();
    },'suggestion'));
  }
  const recent=unrestricted&&recentQueries.get(bookScope);
  if(recent?.length){
    tips.append(el('strong','Недавние запросы'));
    recent.forEach(suggest);
    tips.append(button('Очистить запросы',()=>{
      recentQueries.clear();
      homeInput.focus({preventScroll:true});
      suggestQueries();
    },'suggestion'));
  }
  const examples=unrestricted?['Ахилл','отец Ахилла','лабиринт']:directory.candidates().slice(0,2).map(p=>directory.personName(p));
  if(examples.length){
    tips.append(el('strong','Например'));
    examples.forEach(suggest);
  }else tips.append(el('p','Отметь прочитанные главы или измени режим сведений.'));
}
homeInput.onfocus=suggestQueries;
homeInput.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)rememberQuery()};
// Collapsing on pointer-down would move the next button before the click.
document.addEventListener('click',e=>{if(!fields.contains(e.target))tips.hidden=true},true);
fields.addEventListener('focusout',e=>{
  if(!fields.contains(e.relatedTarget)&&!document.querySelector(':active'))tips.hidden=true;
});
homeInput.oninput=()=>{restoreHit=null;resetTemporary()};
visibility.onchange=()=>{
  searchIndex=null;
  temporary=false;
  if(panel.open)globalSearch();
  resetSearch();
  learning.policyChanged();
  timeline.renderRecent();
  if(tab==='atlas')window.geography.enter(bookScope);
  if(!panel.open)show(tab);
  else if(tab==='library')renderLibrary();
};
kind.onchange=()=>{restoreHit=null;globalSearch()};
$('revealSearch').onclick=()=>{temporary=!temporary;searchIndex=null;globalSearch()};
$('clearGlobal').onclick=()=>{homeInput.value='';kind.value='';resetTemporary();homeInput.focus()};
function homeMaterials(){
  const people=directory.candidates();
  const names=$('visibility').value==='names';
  const facts=learning.daily();
  const episodes=names?new Map():learning.episodeIndex().byId;
  return {people,episodes,facts};
}
function openMaterial({type,key,version},link){
  if(type==='person')go(key,'card',link);
  if(type==='episode')learning.openEpisode(key,false,version);
  if(type==='place')window.openGeography({name:key},link);
  if(type==='fact')switchSection('facts',{single:key,saved:tab==='favorites',back:true});
}
function renderHomeIndex(){
  const materials=homeMaterials();
  renderHomeRecent(materials);
  renderDaily(materials);
  renderSurprise(materials);
}
function renderHomeRecent(materials){
  const {episodes}=materials;
  const rows=timeline.rows().slice(0,3);
  const focus=$('homeList').contains(document.activeElement)?document.activeElement.id:null;
  $('homeRecent').hidden=!rows.length;
  $('homeList').replaceChildren();
  for(const item of rows){
    const tile=button('',()=>openMaterial(item,tile),'tile');
    tile.id='home-'+item.type+'-'+encodeURIComponent(item.key);
    tile.dataset.kind=item.type;
    tile.dataset.key=item.key;
    if(item.type==='person')tile.innerHTML=portrait(D[item.key]);
    else {
      if(item.type==='episode'&&!directory.restricted())tile.innerHTML=episodeArt(episodes.get(item.key));
      if(!tile.children.length)tile.innerHTML=glyph(item.type==='place'?27:16);
      tile.append(el('small',{place:'Место',episode:'Эпизод',fact:'Деталь'}[item.type]));
    }
    tile.append(el('b',item.title));
    $('homeList').append(tile);
  }
  if(focus)$(focus)?.focus({preventScroll:true});
}
$('allHistory').onclick=()=>savedView.history();
document.querySelector('.episode').addEventListener('close',()=>{
  if(tab==='home'&&!$('homeContent').hidden)renderHomeRecent(homeMaterials());
});
function renderDaily({people,episodes,facts}){
  const now=new Date();
  const day=Math.floor((now.getTime()-now.getTimezoneOffset()*60000)/86400000);
  const pick=list=>list.length?list[day%list.length]:null;
  const pictured=people.filter(p=>portraitIndex.has(p.id));
  const options=pictured.length?pictured:people;
  const candidates=new Map(options.map(p=>[p.id,p]));
  // A detail and its story must come from the same accessible version.
  const pairs=[];
  for(const episode of episodes.values()){
    for(const version of episode.versions){
      for(const fact of version.items){
        if(fact.fact.length>200)continue;
        const person=fact.people.map(id=>candidates.get(id)).find(p=>p&&version.people.includes(p.id)&&
          fact.fact.includes(p.name.split(' (')[0]));
        if(person)pairs.push({person,episode,version,fact});
      }
    }
  }
  const pair=pick(pairs);
  const fallback=pair?null:pick(facts.filter(f=>f.people.some(id=>candidates.has(id))));
  const person=pair?.person||fallback?.people.map(id=>candidates.get(id)).find(Boolean)||pick(options);
  const detail=pair?.fact||fallback;
  const feature=$('featured'),story=$('dailyStory');
  feature.hidden=!person;
  feature.replaceChildren();
  delete feature.dataset.person;
  if(person){
    feature.dataset.person=person.id;
    feature.innerHTML=portrait(person)+'<span class="daily-name"><small>Персонаж дня</small><strong>'+
      esc(directory.personName(person))+'</strong>'+(directory.restricted()?'':esc(person.role))+'</span>';
    if(detail)feature.append(el('span',detail.fact,'detail'));
  }
  story.hidden=!pair;
  story.replaceChildren();
  story.onclick=null;
  if(pair){
    const {episode,version,fact}=pair;
    if(!directory.restricted())story.innerHTML=episodeArt(episode);
    const label=el('span');
    label.append(el('small','Связанная история · '+B[fact.book]),episode.title);
    story.append(label);
    story.onclick=()=>learning.openEpisode(episode.id,false,version.id);
  }
}
function renderSurprise({people,episodes,facts}){
  const choices=[...people.map(p=>({type:'person',key:p.id})),
    ...[...episodes.keys()].map(key=>({type:'episode',key})),
    ...facts.map(f=>({type:'fact',key:f.key}))];
  $('surprise').hidden=!choices.length;
  $('surprise').onclick=!choices.length?null:()=>{
    const choice=choices[Math.floor(Math.random()*choices.length)];
    if(choice.type==='fact')learning.surprise(facts,facts.find(f=>f.key===choice.key));
    else openMaterial(choice,$('surprise'));
  };
}
function renderHome(){
  if(panel.open)return;
  if(searchOrigin?.link.isConnected&&!searchOrigin.overlay){
    const {link,y}=searchOrigin;
    searchOrigin=null;
    requestAnimationFrame(()=>{
      if(tab!=='home'||!link.isConnected)return;
      link.focus({preventScroll:true});
      scrollTo(0,y);
    });
  }else globalSearch();
}
window.mnemTab=t=>{
  sourceImport(null);
  const back=$('studyReturn');
  if(t!=='library')back?.remove();
  else if(back&&$('reader').hidden)$('v-library').prepend(back);
  if(t!=='atlas')window.geography.leave();
  if(t!=='library'||$('reader').hidden)atlasReading='';
  dismissAtlasPanel(true);
  document.querySelector('.episode[open]')?.close();
  if(t==='home')renderHome();
  else if(t!=='library'||!searchOrigin){
    searchOrigin=null;
    searchVersion++;clearTimeout(searchTimer);
  }
  if(t!=='home'&&temporary){temporary=false;searchIndex=null;$('globalResults').replaceChildren();$('globalCount').textContent=''}
  backToSearch.hidden=t!=='library'||!searchOrigin;
  if(!['cards','personal'].includes(t))returnPoint=null;
  if((t!=='library'||$('reader').hidden)&&document.body.classList.contains('reading-focus'))setFocusMode(false);
  backToText.hidden=!returnPoint?.link.isConnected;
  if(t==='library'){
    renderLibrary();message('');
    if(!backToSearch.hidden)$('reader').querySelector('.reader-nav').prepend(backToSearch);
  }
  if(t==='study'||t==='stats')learning.render();
  if(t==='facts')learning.showFeed();
  if(t==='personal'&&profileTab==='card'&&!directory.restricted())learning.profile(selected);
  if(t==='favorites')savedView.render();
  refreshButtons();
};
function selectBook(value){
  searchIndex=null;searchOrigin=null;temporary=false;
  rememberPosition();
  returnPoint=null;sourceImport(null);reading=null;readingHistory=[];resetSearch();
  if($('reader')){
    $('reader').hidden=true;
    clearChapter();
    message('');
  }
  depth=0;
  tabScreens.clear();
  if(tab==='personal'&&!peopleForBook(value).some(o=>o.id===selected))tab='cards';
  applyScope(value);
  learning.refresh();
  if(tab==='atlas')window.geography.enter(bookScope);
  window.scrollTo(0,0);
  saveScreen();
  timeline.renderRecent();
  if($('readerStatus'))renderLibrary();
  if(profile.data.bookScope!==bookScope)save('bookScope',bookScope);
}
$('book').onchange=()=>selectBook($('book').value);
window.episodeNavigation={
  openAtlas(id,version){
    learning.openEpisode(id,false,version);
    if(!learning.episodeState())return false;
    return true;
  },
  snapshot:learning.episodeState,
  restore(saved){
    if(!saved)return;
    const {safe,namesOnly}=restrictions();
    if(namesOnly||tab==='atlas'&&directory.restricted())return;
    learning.restoreEpisode({...saved,readChaptersOnly:safe||saved.readChaptersOnly});
  }
};
window.directory=createDirectory({learning,load,el,button,openRef,previewPerson:preview});
timeline.renderRecent();
const savedBook=load('bookScope','');
tab='home';
if(savedBook)selectBook(savedBook);
if(initial&&directory.candidates().some(p=>p.id===initial))go(initial);
else show('home');
window.refreshBookContext(lastSafe);
const libraryReady=initBooks().then(()=>{if(tab==='home')renderHome();if(tab==='library')renderLibrary()}).catch(e=>{if(tab==='library')message('Локальное хранилище недоступно: '+e.message)});
const status=el('p','Автономный режим: проверка…','mnem-status');
$('options').querySelector('section[data-page=about]').append(status);
if('serviceWorker' in navigator&&location.protocol!=='file:'){
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(async registration=>{
    await navigator.serviceWorker.ready;
    status.textContent='Автономный режим подготовлен. Книги и прогресс хранятся на устройстве.';
    const update=async()=>{
      if(!navigator.onLine||bookBusy||registration.installing)return;
      try{await registration.update()}catch{/* Retry when connectivity returns. */}
    };
    document.addEventListener('visibilitychange',()=>{
      if(document.visibilityState==='visible')update();
      else rememberPosition();
    });
    window.addEventListener('online',update);
    window.addEventListener('pageshow',event=>{if(event.persisted)update()});
    const check=button('Проверить обновления',async()=>{
      check.disabled=true;
      try{
        await registration.update();
        status.textContent=registration.installing?'Загружается обновление…':'Установлена актуальная версия.';
      }catch{status.textContent='Не удалось проверить обновления. Проверь подключение к интернету.'}
      finally{check.disabled=false}
    });
    status.after(check);
  }).catch(()=>{status.textContent='Автономный режим недоступен. Открой сайт по HTTPS.'});
}else status.textContent='Для установки и автономного режима открой сайт по HTTPS.';
})();
