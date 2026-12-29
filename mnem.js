'use strict';
(async () => {
document.body.inert=true;
let profile;
try{
  profile=await userStorage.open();
}catch(error){
  console.warn(error);
  const retry=document.createElement('button');
  retry.textContent='Не удалось открыть хранилище. Проверьте доступ и повторите попытку.';
  retry.onclick=()=>location.reload();
  document.body.replaceChildren(retry);
  return;
}finally{document.body.inert=false}
const load=(key,def)=>profile.data[key]??def;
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
  if(!$('reader').hidden)$('readerTools').before(x);
  else $('bookList').after(x);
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
async function parseBook(blob){const buf=await blob.arrayBuffer(),zip=new Zip(buf);const container=xml(await zip.text('META-INF/container.xml')),opfPath=tags(container,'rootfile')[0]?.getAttribute('full-path');if(!opfPath)throw Error('Нет оглавления EPUB');const opf=xml(await zip.text(opfPath)),title=tags(opf,'title')[0]?.textContent||'',author=tags(opf,'creator')[0]?.textContent||'',t=norm(title);const key=norm(author).split(/[^а-я]+/).includes('кун')&&t.includes('легенды и мифы древней греции')?'k':!norm(author).includes('фра')?null:t.includes('троя')?'t':t.includes('герои')?'h':t.includes('миф')?'m':null;if(!key)throw Error('Выберите EPUB «Мифы», «Герои» или «Троя» Стивена Фрая либо «Легенды и мифы древней Греции» Николая Куна');const hash=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),x=>x.toString(16).padStart(2,'0')).join(''):'';let manifest=new Map(tags(opf,'item').map(i=>[i.getAttribute('id'),i])),spine=tags(opf,'itemref').filter(i=>i.getAttribute('linear')!=='no').map(i=>manifest.get(i.getAttribute('idref'))).filter(Boolean).map(i=>resolve(opfPath,i.getAttribute('href'))).filter(Boolean);let ncx=[...manifest.values()].find(i=>i.getAttribute('media-type')==='application/x-dtbncx+xml'),toc=[];if(ncx){let path=resolve(opfPath,ncx.getAttribute('href')),doc=xml(await zip.text(path));for(let n of tags(doc,'navPoint')){let c=[...n.children].find(x=>x.localName==='content'),l=[...n.children].find(x=>x.localName==='navLabel');if(c){let [f,a]=c.getAttribute('src').split('#');let depth=0;for(let p=n.parentElement;p;p=p.parentElement)if(p.localName==='navPoint')depth++;toc.push({file:resolve(path,f),anchor:a||'',name:l?.textContent.trim()||f,depth})}}}if(!toc.length)toc=spine.map((f,i)=>({file:f,anchor:'',name:'Раздел '+(i+1),depth:0}));// Covers often appear in the spine but not in the NCX.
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
async function getBook(k){if(opened.has(k))return opened.get(k);let row=await dbOp('readonly',s=>s.get(k));if(!row)throw Error('Сначала импортируй книгу');let b=await parseBook(row.blob);opened.set(k,b);return b}
async function initBooks(){for(let k of Object.keys(B)){let row=await dbOp('readonly',s=>s.get(k));if(row)books[k]={title:row.title,exact:row.exact}}}
function libraryShell(){if($('readerStatus'))return; $('v-library').innerHTML=`<div class="mnem-panel"><h2>Библиотека</h2><p class="sub">Книги EPUB остаются на этом устройстве.</p><button class="control" id="librarySearch">${glyph(4)} Поиск по книгам</button><div id="bookList"></div><div class="mnem-row"><label>Добавить EPUB <input type="file" id="importEPUB" accept=".epub,application/epub+zip" multiple></label></div><p id="readerStatus" class="mnem-status" aria-live="polite"></p><details><summary>Закладки</summary><div id="marks"></div></details><div class="mnem-row"><button class="control" id="persistBooks">Запросить постоянное хранение</button><button class="control" id="resumeReading" hidden>Вернуться к тексту ↓</button></div></div><div id="reader" class="mnem-panel" hidden><div class="reader-nav"><div class="mnem-row"><button class="control" id="prevChapter">← Раздел</button><button class="control" id="nextChapter">Раздел →</button><button class="control" id="readerBack">↶ Назад</button><button class="control" id="focusReading" aria-label="На весь экран" title="На весь экран">⛶</button></div><div class="chapter-line"><select id="chapterSelect" aria-label="Оглавление"></select><button class="control" id="readerSearch" title="Поиск по тексту (Ctrl+F)">${glyph(4)} Поиск</button><button class="control" id="readerMenu" aria-label="Настройки чтения и закладки">Аа</button></div></div><details id="readerTools"><summary>Шрифт и закладки</summary><div class="mnem-row"><button class="control" id="fontLess">А−</button><button class="control" id="fontMore">А+</button><button class="control" id="markPlace">＋ Закладка</button><label><input type="checkbox" id="linkNames"> Имена → карточки</label></div><p class="mnem-status" id="readerPath"></p></details><article class="reader-content" id="readerContent"></article></div>`;
$('importEPUB').onchange=async e=>{if(bookBusy)return;bookBusy=true;try{for(const f of e.target.files){try{if(f.size>100*1024*1024)throw Error('Файл больше 100 МБ');message('Импорт: '+f.name);let b=await parseBook(f);await dbOp('readwrite',s=>s.put({blob:f,title:b.title,exact:b.exact},b.key));books[b.key]={title:b.title,exact:b.exact};opened.set(b.key,b);resetSearch();searchOrigin=null;if(tab==='home')globalSearch();message('Книга добавлена · '+B[b.key]+'. '+(b.exact?'Точные отсылки доступны.':'Другое издание: точные переходы отключены.'));renderLibrary();if(pending?.b===b.key&&b.exact){let r=pending;pending=null;await openRef(r)}}catch(err){message(f.name+': '+err.message)}}}finally{bookBusy=false;e.target.value=''}};
$('resumeReading').onclick=()=>{if(reading){let p=positions[reading.b];navigate(reading.b,p?.file||reading.file,p?.anchor||reading.anchor,p?.p,false)}};
$('persistBooks').onclick=async()=>{try{let v=await navigator.storage?.persist?.();message(v?'Браузер подтвердил постоянное хранение.':'Браузер не гарантирует сохранность. Храни исходные EPUB отдельно.')}catch{message('Запрос недоступен. Храни оригиналы отдельно.')}};
$('chapterSelect').onchange=()=>{let b=opened.get(reading.b),c=b.toc[+$('chapterSelect').value];navigate(reading.b,c.file,c.anchor)};
$('prevChapter').onclick=()=>step(-1);$('nextChapter').onclick=()=>step(1);$('readerBack').onclick=()=>{let x=readingHistory.pop();if(x)navigate(x.b,x.file,x.anchor,x.p,false)};
$('focusReading').onclick=()=>setFocusMode(true);
$('readerMenu').onclick=()=>{
  const tools=$('readerTools');
  if(!tools.open){rememberPosition();tools.para=currentPara()}
  tools.open=!tools.open;
  if(tools.open)scrollReaderTo(tools);
  else scrollReaderTo($('readerContent').querySelector('[data-para="'+tools.para+'"]'));
};
$('fontLess').onclick=()=>setFont(font-1);$('fontMore').onclick=()=>setFont(font+1);$('linkNames').checked=linkNames;$('linkNames').onchange=()=>{linkNames=$('linkNames').checked;save('links',linkNames);if(reading)navigate(reading.b,reading.file,reading.anchor,$('readerTools').para||currentPara(),false)};
$('markPlace').onclick=async()=>{
  if(!reading)return;
  const mark={...reading,p:$('readerTools').para||currentPara(),label:$('readerPath').textContent};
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
}
function renderMarks(){let box=$('marks');if(!box)return;box.replaceChildren();if(!bookmarks.some(m=>!bookScope||bookScope===m.b))box.append(el('p','Нет закладок','muted'));bookmarks.forEach((m,i)=>{if(bookScope&&m.b!==bookScope)return;let r=el('div',null,'mnem-row');r.append(button(m.label,()=>navigate(m.b,m.file,m.anchor,m.p)),button('×',async()=>{
  if(await update(data=>{
    const index=data.bookmarks.findIndex(item=>JSON.stringify(item)===JSON.stringify(m));
    if(index>=0)data.bookmarks.splice(index,1);
  }))renderMarks();
}));box.append(r)})}
function renderLibrary(){libraryShell();$('librarySearch').hidden=!availableBooks().length;$('resumeReading').hidden=!reading;let box=$('bookList');box.replaceChildren();for(let k of Object.keys(B)){if(bookScope&&bookScope!==k)continue;let row=el('div',null,'mnem-book'),a=el('div');a.append(el('b',k==='k'?'Н. А. Кун · Легенды и мифы древней Греции':B[k]),el('div',books[k]?(books[k].exact?'Точные ссылки':'Импортировано · другое издание'):'Нет на устройстве','mnem-status'));row.append(a);if(books[k])row.append(button('Читать',async()=>{try{let b=await getBook(k),p=positions[k],c=b.toc[0];await navigate(k,p?.file||c.file,p?.anchor||c.anchor,p?.p)}catch(e){message(e.message)}}),button('Удалить',async()=>{if(!confirm('Удалить локальную копию '+B[k]+'?'))return;try{await dbOp('readwrite',s=>s.delete(k));delete books[k];opened.delete(k);resetSearch();searchOrigin=null;if(reading?.b===k){reading=null;clearChapter();$('reader').hidden=true}renderLibrary()}catch(e){message(e.message)}}));box.append(row)}renderMarks()}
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
    chooseName.append(button(o.name+' · '+o.role,()=>visit(id),'control name-choice'));
  }
  chooseName.append(button('Закрыть',()=>chooseName.close()));
  chooseName.showModal();
}
document.addEventListener('click',event=>{
  const note=event.target.closest('[data-note-name]');
  if(note)followName(note,referenceNames.lookup(note.dataset.noteName),false);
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
        for(const {word,ids,index} of referenceNames.matches(text)){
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
function appendText(parent,text){
  if(!linkNames){parent.append(document.createTextNode(text));return}
  let last=0;
  for(const {word,ids,index} of referenceNames.matches(text,id=>D[id])){
    parent.append(document.createTextNode(text.slice(last,index)));
    const link=button(word,()=>followName(link,ids,true),'name-link');
    if(ids.length>1)link.setAttribute('aria-haspopup','dialog');
    parent.append(link);
    last=index+word.length;
  }
  parent.append(document.createTextNode(text.slice(last)));
}
const backToText=button('↩ К тексту',()=>{
  const target=returnPoint;
  if(!target?.isConnected)return;
  switchSection('library');$('reader').hidden=false;
  target.scrollIntoView({block:'center'});
  target.focus({preventScroll:true});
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
function renderNode(n,parent,b,file,para){if(n.nodeType===3){appendText(parent,n.nodeValue);return}if(n.nodeType!==1)return;let name=n.localName.toLowerCase();if(name==='img'||name==='image'||name==='svg'){
  const images=name==='svg'?tags(n,'image'):[n];
  for(const image of images)para.images.push(renderPicture(image,parent,b,file));
  return;
}
if(['script','style','iframe','object','embed','link','meta','audio','video','form'].includes(name))return;let target=parent;let allowed=['p','h1','h2','h3','h4','h5','h6','em','i','strong','b','sup','sub','blockquote','ul','ol','li','br','hr','table','tr','td','th','thead','tbody','caption'];if(name==='div'&&!n.querySelector('img,svg,image')&&/^title/.test(n.getAttribute('class')||'')){target=el('h3',cleanText(n));if(n===para.hit)para.target=target;if(n.getAttribute('id'))target.dataset.anchor=n.getAttribute('id');parent.append(target);return}if(name==='a'&&!n.querySelector('img,svg,image')){let href=n.getAttribute('href');if(href){let [p,a]=href.split('#'),f=p?resolve(file,p):file;if(f&&b.zip.entries.has(f)){target=button(cleanText(n),()=>navigate(b.key,f,a||''),'note-link');parent.append(target);return}}}if(allowed.includes(name)){target=el(name==='h1'?'h2':name);parent.append(target)}else if(n.getAttribute('id')){target=el('span');parent.append(target)}if(n.getAttribute('id'))target.dataset.anchor=n.getAttribute('id');if(n===para.hit)para.target=target;if(name==='p'&&(n.getAttribute('class')||'').split(/\s+/).includes('p1'))target.dataset.para=++para.n;for(let child of n.childNodes)renderNode(child,target,b,file,para)}
function currentPara(){let ps=[...document.querySelectorAll('#readerContent [data-para]')];const top=document.body.classList.contains('reading-focus')?12:document.querySelector('.reader-nav')?.offsetHeight||110;let best=ps.find(x=>x.getBoundingClientRect().bottom>top);return +(best?.dataset.para||ps.at(-1)?.dataset.para||1)}
function savePosition(position){
  return update(data=>{
    data.lastBook=position.b;
    data.positions[position.b]=position;
  });
}
function rememberPosition(){if(reading&&tab==='library'&&!$('reader').hidden&&!$('readerTools').open){savePosition({...reading,p:currentPara()})}}
let scrollTimer;window.addEventListener('scroll',()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(rememberPosition,180)},{passive:true});window.addEventListener('pagehide',rememberPosition);
function scrollReaderTo(target){
  if(!target)return;
  const reader=$('reader');
  const height=reader.querySelector('.reader-nav').offsetHeight;
  reader.style.setProperty('--reader-nav-height',height+'px');
  target.scrollIntoView({block:'start'});
}
function setFont(n){font=Math.max(15,Math.min(30,n));save('font',font);$('readerContent').style.fontSize=font+'px'}
async function navigate(k,file,anchor='',p=null,push=true,hit=null){try{
  if(sheet.open)sheet.close();
  if(bookScope&&bookScope!==k)return false;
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
  if(reading&&push&&!$('reader').hidden){
    rememberPosition();
    readingHistory.push({...reading,p:$('readerTools').para||currentPara()});
    if(readingHistory.length>100)readingHistory.shift();
  }
  const doc=xml(await b.zip.text(file)),body=tags(doc,'body')[0];
  if(!body)throw Error('Нет текста раздела');
  if(bookScope&&k!==bookScope)return false;
  reading={b:k,file,anchor};

  if(searchOrigin?.overlay&&tab!=='library')switchSection('library');
  else show('library');
  $('reader').hidden=false;
  $('resumeReading').hidden=false;
  const sel=$('chapterSelect');
  sel.replaceChildren();
  b.toc.forEach((c,i)=>{let o=el('option','— '.repeat(c.depth)+c.name);o.value=i;sel.append(o)});
  let ix=b.toc.findIndex(c=>c.file===file&&c.anchor===anchor);
  if(ix<0)ix=b.toc.findIndex(c=>c.file===file);
  sel.selectedIndex=ix;
$('readerBack').disabled=!readingHistory.length;
$('prevChapter').disabled=ix<=0;
$('nextChapter').disabled=ix>=b.toc.length-1;
$('readerTools').open=false;$('readerTools').para=null;
message(missing?'В этом издании нет нужной главы. Открыто начало книги.':'');
reading.chapter=b.toc[ix]?.name||'';let content=$('readerContent');clearChapter();let counter={n:0,images:[],hit:hit&&searchBlocks(body)[hit.index]};for(let n of body.childNodes)renderNode(n,content,b,file,counter);setFont(font);$('readerPath').textContent=B[k]+' · '+(b.toc[ix]?.name||file);let target=counter.target||(p?content.querySelector('[data-para="'+Number(p)+'"]'):[...content.querySelectorAll('[data-anchor]')].find(x=>x.dataset.anchor===anchor));
if(counter.target)highlight(target,hit.terms);
if(p&&target&&!counter.target)target.classList.add('target');
const chapter=reading;
await savePosition({...reading,p:p||1});
if(reading!==chapter)return false;
learning.reader(b,ix,!missing&&!hit&&!p&&!!anchor);
const scrollToPlace=()=>{
  if(tab!=='library'||reading!==chapter||$('reader').hidden)return;
  const match=counter.target?.querySelector('mark');
  if(match)match.scrollIntoView({block:'center'});
  else scrollReaderTo(missing?$('reader'):target||$('reader'));
  if(p&&!target&&counter.n)message('Абзац не найден; открыт раздел.');
};
if(target&&counter.images.length)Promise.all(counter.images).then(scrollToPlace);
else requestAnimationFrame(scrollToPlace);return true}catch(e){message(e.message);return false}}
function step(d){if(!reading)return;let b=opened.get(reading.b),i=$('chapterSelect').selectedIndex,c=b.toc[i+d];if(c)navigate(reading.b,c.file,c.anchor)}
async function openRef(r){if(sheet.open)sheet.close();switchSection('library');$('refDialog').close();pending=r;if(!books[r.b]){message('Импортируй «'+B[r.b]+'», чтобы открыть отсылку: '+r.path.join(' → '));$('v-library').scrollIntoView();return}if(!books[r.b].exact){message('Точное издание не совпадает. Импортируй исходный EPUB, чтобы открыть абзац.');return}pending=null;await navigate(r.b,'OPS/'+r.f,r.anchor,r.p)}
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
    let index=0;
    for(const node of body.querySelectorAll('*')){
      if(anchors.has(node.id)&&node.id)chapter=anchors.get(node.id);
      if(node.matches('p.p1'))p++;
      if(node!==blocks[index])continue;
      const text=cleanText(node);
      // A heading may contain the next anchor. Never attribute it to the preceding chapter.
      const certain=chapter&&![...node.querySelectorAll('[id]')].some(n=>anchors.has(n.id));
      if(text)rows.push({file,chapter,index,p:node.matches('p.p1')?p:null,text,lower:norm(text),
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
    statusLine.textContent=hits.length?'Найдено фрагментов: '+hits.length:'Ничего не найдено. Попробуй часть слова.';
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
function refreshButtons(){
  for(const x of document.querySelectorAll('[data-fav]')){
    const active=favorites.has(x.dataset.fav);
    const label=active?'★ В избранном':'☆ Избранное';
    x.setAttribute('aria-pressed',active);
    if(x.textContent!==label)x.textContent=label;
  }
}
new MutationObserver(refreshButtons).observe($('out'),{childList:true,subtree:true});
// Avoid mutation observer loops by updating labels only on actual changes.
function renderFavorites(){let box=$('v-favorites');box.innerHTML='<div class="mnem-panel"><button class="control" id="favoritesBack" type="button">← Назад</button><h2>Избранное</h2><p class="sub">Сохраненные персонажи для быстрого доступа.</p><div id="favList"></div></div>';let l=$('favList');if(![...favorites].some(id=>D[id]))l.append(el('p',bookScope?'В выбранной книге нет избранных персонажей.':'Пока пусто. Открой карточку и нажми «Избранное».','muted'));for(let id of [...favorites].filter(id=>D[id]).sort((a,b)=>sort(D[a],D[b]))){let r=el('div',null,'mnem-book');let a=el('div');a.append(button(D[id].name,()=>go(id,'card')),el('div',D[id].role,'muted'));r.append(a,button('Древо',()=>go(id,'tree')),button('×',async()=>{if(await setFavorite(id,false))renderFavorites()}));l.append(r)}$('favoritesBack').onclick=previousScreen;
  learning.stars(l);
  box.firstChild.append(backupPanel('backup'));
}
function backupPanel(className){
  const backup=el('div',null,className);
  const exportStatus=el('p');exportStatus.role='status';
  backup.append(el('h3','Сохранить данные'),el('p','Копия содержит избранное, закладки, позиции чтения, личные коллекции, результаты тренировок и настройки. Файлы EPUB не включаются.','muted'),
    button('Скачать JSON',()=>exportData(exportStatus)),exportStatus,importControl());
  return backup;
}
function setFavorite(id,enabled){
  return update(data=>{
    const ids=new Set(data.favorites);
    enabled?ids.add(id):ids.delete(id);
    data.favorites=[...ids];
  });
}
document.addEventListener('click',event=>{
  const id=event.target.closest('[data-fav]')?.dataset.fav;
  if(id)setFavorite(id,!favorites.has(id));
});

function importControl(){
  const input=el('input');input.type='file';input.accept='.json';input.hidden=true;
  const panel=el('div'),status=el('p');status.role='status';
  panel.append(input,button('Восстановить из JSON',()=>input.click()),status);
  input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    input.value='';
    try{
      const data=JSON.parse(await file.text());
      const changes=backupChanges(data);
      const note=data.version===1?'Копия v1 заменит только избранных персонажей, позиции и закладки.':
        data.version===2?'В копии v2 нет личных коллекций. Они сохранятся.':'Текущий профиль будет заменён.';
      if(!confirm(note+' Восстановить данные? Книги EPUB останутся на устройстве.'))return;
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
    const data={version:3,...await profile.read()};
    backupChanges(data);
    userStorage.download(data);
  }catch{
    status.textContent='Не удалось прочитать сохранённые данные. Проверьте доступ к хранилищу и повторите скачивание.';
  }
}

const scheme=matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){
  const dark=load('theme',scheme.matches?'dark':'light')==='dark';
  document.documentElement.dataset.theme=dark?'dark':'light';
  document.querySelector('meta[name=theme-color]').content=dark?'#181e25':'#f9f4e9';
  $('theme').textContent=dark?'☀ Светлая':'☾ Ночная';
  $('theme').title=dark?'Светлая тема':'Ночная тема';
  $('theme').setAttribute('aria-label',$('theme').title);
}
$('theme').onclick=()=>{
  save('theme',document.documentElement.dataset.theme==='dark'?'light':'dark');
};
scheme.addEventListener('change',applyTheme);
applyTheme();

let recent=[];
try{recent=JSON.parse(localStorage.getItem('mnem-recent')||'[]').filter(id=>D[id])}catch{}
function renderRecent(){
  const visible=recent.filter(id=>D[id]);
  $('recent').hidden=!visible.length;
  $('recentList').innerHTML=chips(visible);
}
window.trackRecent=id=>{
  if(!D[id]||recent[0]===id)return;
  recent=[id,...recent.filter(i=>i!==id)].slice(0,12);
  try{localStorage.setItem('mnem-recent',JSON.stringify(recent))}catch{}
  renderRecent();
};
renderRecent();
if(initial&&D[initial])window.trackRecent(initial);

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
  sheet.innerHTML=`<div class="sheet-bar"><button class="control" id="sheetBack" ${trail.length<2?'hidden':''}>←</button><h2 id="sheetTitle">${esc(o.name)}</h2><button class="control" id="sheetClose" aria-label="Закрыть карточку">×</button></div>
    <div class="sheet-content"><div class="identity">${artwork(o)}<span>${esc(K[o.k])}</span></div>
    <div class="mnem-row"><button class="control" data-fav="${id}"></button><button class="control" id="fullCard">Полная карточка →</button></div>
    <div class="directory-card"></div></div>`;
  directory.mount(o,sheet.querySelector('.directory-card'),true);
  $('sheetClose').onclick=()=>sheet.close();
  $('sheetBack').setAttribute('aria-label','Предыдущий персонаж');
  $('sheetBack').onclick=()=>{trail.pop();preview(trail.at(-1),null,true)};
  $('fullCard').onclick=()=>leaveSheet(id,'card');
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
  returnPoint=tab==='library'&&!$('atlasSearchPanel').open?origin:null;
  sheet.close();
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
const learning=createStudy({button,el,load,updateProfile:update,openRef,preview});
$('copySettings').append(backupPanel('settings-copy'));
$('openCollections').onclick=()=>learning.collections();
$('settings').onclick=()=>{
  learning.renderSettings();
  $('options').showModal();
  $('options').scrollTop=0;
};
$('openLibrary').onclick=()=>{
  $('options').close();
  switchSection('library');
};
const accessKey=state=>JSON.stringify([!!state?.safe,state?.done||[]]);
let lastAccess=accessKey(profile.data.learning),lastSafe=!!profile.data.learning?.safe;
profile.changed=data=>{
  favorites=new Set(data.favorites);
  positions=data.positions;
  bookmarks=data.bookmarks;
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
    if(lastSafe!==safe&&visibility.value!=='names')visibility.value=safe?'read':'all';
    lastSafe=safe;
    if(sheet.open)sheet.close();
    if(tab==='cards')renderCards();
  }
  learning.sync(data.learning);
};

const focusBar=el('div',null,'focus-bar');
focusBar.append(button('←',()=>step(-1)),button('А−',()=>setFont(font-1)),button('А+',()=>setFont(font+1)),
  button('☾',()=>$('theme').click()),button('Выйти',()=>setFocusMode(false)),button('→',()=>step(1)));
['Предыдущий раздел','Уменьшить шрифт','Увеличить шрифт','Сменить тему','Выйти из полноэкранного режима','Следующий раздел']
  .forEach((label,i)=>focusBar.children[i].setAttribute('aria-label',label));
document.body.append(focusBar);
function setFocusMode(active){
  const first=$('readerContent')?.querySelector('[data-para="'+currentPara()+'"]');
  document.body.classList.toggle('reading-focus',active);
  if(active)document.documentElement.requestFullscreen?.().catch(()=>{});
  else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  if(tab==='library')scrollReaderTo(first);
}
document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement&&document.body.classList.contains('reading-focus'))setFocusMode(false);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.body.classList.contains('reading-focus'))setFocusMode(false);
});

let legendOpen=false;
function addTreeLegend(controls,frame){
  const panel=el('div',null,'tree-legend');
  panel.id='legend-'+frame.closest('[id]').id;
  for(const [key,label] of Object.entries(K)){
    panel.append(el('span',label,'k-'+key));
  }
  if(frame.closest('#personaltree'))panel.append(el('span','Выбранный персонаж','legend-focus'));
  const toggle=button('Легенда',()=>{
    legendOpen=!legendOpen;
    for(const panel of document.querySelectorAll('.tree-legend')){
      panel.hidden=!legendOpen;
      panel.previousElementSibling.querySelector('.legend-toggle').setAttribute('aria-expanded',String(legendOpen));
    }
  },'legend-toggle');
  toggle.setAttribute('aria-expanded',String(legendOpen));
  toggle.setAttribute('aria-controls',panel.id);
  panel.hidden=!legendOpen;
  controls.prepend(toggle);
  frame.before(panel);
}

// Zoom the diagram independently of the page, preserving its scrollable bounds.
function attachZoom(content){
  if(content.closest('.zoom-window'))return;
  const frame=el('div',null,'zoom-window'),controls=el('div',null,'zoom-controls');
  content.before(controls,frame);
  frame.append(content);
  let scale=1,gesture=null;
  const reset=button('100%',()=>zoom(1));
  function zoom(value){
    scale=Math.max(.55,Math.min(2.5,value));
    content.style.zoom=scale;
    content.style.width=scale>1?frame.clientWidth+'px':'100%';
    reset.textContent=Math.round(100*scale)+'%';
  }
  frame.restoreZoom=zoom;
  controls.append(button('−',()=>zoom(scale-.15)),reset,button('+',()=>zoom(scale+.15)));
  ['Уменьшить древо','Исходный масштаб','Увеличить древо'].forEach((name,i)=>controls.children[i].setAttribute('aria-label',name));
  addTreeLegend(controls,frame);
  new ResizeObserver(()=>{if(frame.clientWidth)zoom(scale)}).observe(frame);
  const span=([a,b])=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  frame.addEventListener('touchstart',e=>{
    if(e.touches.length===2)gesture={distance:span(e.touches),scale};
  },{passive:true});
  frame.addEventListener('touchmove',e=>{
    if(e.touches.length!==2||!gesture||!gesture.distance)return;
    if(e.cancelable)e.preventDefault();
    zoom(gesture.scale*span(e.touches)/gesture.distance);
  },{passive:false});
  for(const type of ['touchend','touchcancel'])frame.addEventListener(type,()=>{gesture=null});
}
function prepareDiagram(){
  const diagram=$('personaltree').querySelector('.familydiagram');
  if(diagram)attachZoom(diagram);
}
window.restoreDiagram=(root,state)=>{
  prepareDiagram();
  const frame=root.querySelector('.zoom-window');
  if(!frame)return;
  frame.restoreZoom(Number(state.scale)||1);
  frame.scrollLeft=state.left||0;
};
new MutationObserver(prepareDiagram).observe($('personaltree'),{childList:true});
attachZoom($('branchcontent'));
attachZoom($('overviewcontent'));

window.savePlace=rememberPosition;
let searchIndex=null,searchVersion=0,searchTimer,searchOrigin=null,temporary=false;
const homeInput=$('homeSearch'),visibility=$('visibility'),kind=$('resultKind');
// The home page and the dialog share one index, one set of controls and one visibility policy.
const panel=$('atlasSearchPanel'),slot=$('homeSearchSlot'),fields=$('atlasFields');
let underlying=null,restoreHit=null;
function currentQuery(){return {query:homeInput.value,kind:kind.value}}
function panelSnapshot(){
  if(!underlying)return null;
  const active=underlying.hit||panel.querySelector('.search-hit:focus');
  return {...currentQuery(),top:panel.scrollTop,key:active?.dataset.key,type:active?.parentElement.dataset.type};
}
function openAtlasPanel(saved){
  if(underlying)return;
  underlying={search:currentQuery(),y:scrollY,policy:visibility.value,origin:searchOrigin};
  slot.style.height=slot.offsetHeight+'px';
  panel.insertBefore(fields,$('atlasHint'));
  const initial=saved||(tab==='home'?underlying.search:{query:'',kind:''});
  homeInput.value=initial.query;
  kind.value=initial.kind;
  panel.showModal();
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
  searchVersion++;
  clearTimeout(searchTimer);
  if(temporary){temporary=false;searchIndex=null}
  if(navigating)return;
  if(tab==='home'){
    globalSearch();
    if(policy!==visibility.value)renderHomeIndex();
  }
  else if(tab==='library'){
    searchOrigin=policy===visibility.value?origin:null;
    backToSearch.hidden=!searchOrigin;
  }else if(policy!==visibility.value&&['cards','personal','parts','overview'].includes(tab))show(tab);
  $('findAtlas').focus({preventScroll:true});
  scrollTo(0,y);
}
window.atlasPanel={homeQuery:()=>underlying?.search||currentQuery(),snapshot:panelSnapshot,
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
  if(underlying)underlying.hit=link;
  if(hit.type==='person'){
    preview(hit.key,link);
  }else if(hit.type==='relation')go(hit.person,'family');
  else if(hit.type==='episode')learning.openEpisode(hit.key,restrictions().safe);
  else if(hit.type==='fact')learning.story(hit.key);
  else if(hit.type==='question')learning.launchQuestion(hit.key);
  else{
    searchOrigin={link,y:scrollY,tab,overlay:panelSnapshot()};
    const {row,terms}=hit;
    navigate(hit.book,row.file,row.chapter?.anchor||'',row.p,false,{index:row.index,terms}).then(ok=>{
      if(!ok&&(tab==='home'||panel.open)&&link.isConnected){
        searchOrigin=null;
        $('globalCount').textContent='Не удалось открыть раздел';
      }
    });
  }
}
function searchGroup(title,hits){
  if(!hits.length)return;
  const section=el('section');
  section.dataset.type=hits[0].type;
  section.append(el('h2',title+' · '+hits.length));
  let shown=0;
  const more=button('Показать ещё',page);
  function page(){
    more.remove();
    for(const hit of hits.slice(shown,shown+4)){
      const link=button('',()=>openHit(hit,link),'search-hit');
      link.dataset.key=hit.key;
      const label=hit.book?(B[hit.book]||'Несколько книг')+' · '+hit.title:hit.title;
      link.append(el('strong',label),el('span',hit.detail));
      for(const field of link.children)atlasSearch.emphasize(field,homeInput.value);
      section.append(link);
      shown++;
    }
    if(shown<hits.length)section.append(more);
  }
  page();
  $('globalResults').append(section);
  if(restoreHit?.type===section.dataset.type){
    const index=hits.findIndex(hit=>hit.key===restoreHit.key);
    while(shown<=index)page();
    section.querySelectorAll('.search-hit')[index]?.focus({preventScroll:true});
    panel.scrollTop=restoreHit.top;
    restoreHit=null;
  }
}
function readLimit(){
  const state=load('learning',{});
  return state.safe?new Set(state.done):null;
}
function rowAllowed(row,read){
  return !read||row.chapterKey&&read.has(row.chapterKey);
}
async function searchVolumes(query,keys,read,version,total){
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
          title:row.chapter?.name||row.file,detail});
      }
    }catch{failed=true}
  }
  if(version!==searchVersion)return;
  searchGroup('В книгах',hits);
  searchCount(total+hits.length);
  if(failed)$('globalResults').append(el('p','Не все книги удалось открыть.','muted'));
}
function searchCount(total){
  $('globalCount').textContent=total?'Найдено · '+total:'Совпадений нет';
  if(!total)$('globalResults').append(el('p','Попробуй другое имя или меньше деталей.','muted'));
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
  $('globalCount').textContent='';
  const locked=!!load('learning',{}).safe;
  visibility.options[0].disabled=locked;
  if(locked&&visibility.value==='all')visibility.value='read';
  if(!query)return;
  const {safe,done,namesOnly}=restrictions();
  $('searchPolicy').textContent=namesOnly?'Только имена. Сюжетные сведения скрыты.':
    safe?'Только отмеченные главы. Связи без точных источников скрыты.':'';
  $('revealSearch').hidden=visibility.value!=='names';
  $('revealSearch').textContent=temporary?'Снова скрыть':'Раскрыть для этого запроса';
  const type=kind.value;
  const keys=availableBooks().filter(k=>!safe||books[k].exact);
  let hits=[];
  if(type!=='book'){
    searchIndex??=atlasSearch.build({episodes:learning.episodes,people:L,facts:catalog.facts,questions:learning.questions(),book:bookScope,safe,done,namesOnly});
    hits=searchIndex.find(query).filter(x=>!type||x.type===type);
    for(const [key,label] of Object.entries({person:'Персонажи',fact:'Факты',episode:'Эпизоды',relation:'Связи',question:'Тренировки'}))
      searchGroup(label,hits.filter(x=>x.type===key));
  }
  if(!namesOnly&&(!type||type==='book')&&keys.length){
    $('globalCount').textContent='Ищу в книгах…';
    searchTimer=setTimeout(()=>searchVolumes(query,keys,safe?new Set(done):null,version,hits.length),220);
  }else{
    searchCount(hits.length);
    if(type==='book'&&!keys.length)$('globalResults').append(el('p',safe?'Для поиска по прочитанному нужно точное издание.':'Добавь EPUB в библиотеке.','muted'));
  }
}
function resetTemporary(){
  if(temporary){temporary=false;searchIndex=null}
  globalSearch();
}
homeInput.oninput=()=>{restoreHit=null;resetTemporary()};
visibility.onchange=()=>{
  searchIndex=null;
  resetTemporary();
  if(tab==='home'&&!panel.open)renderHomeIndex();
};
kind.onchange=globalSearch;
$('revealSearch').onclick=()=>{temporary=!temporary;searchIndex=null;globalSearch()};
$('clearGlobal').onclick=()=>{homeInput.value='';kind.value='';resetTemporary();homeInput.focus()};
function renderHomeIndex(){
  const people=directory.candidates();
  const counts=new Map();
  for(const p of people)counts.set(p.k,(counts.get(p.k)||0)+1);
  const index=$('homeKinds');
  index.replaceChildren();
  for(const [key,label] of Object.entries(kindLabels)){
    if(!counts.has(key))continue;
    const item=button(label,()=>{
      resetFilters();
      on=new Set([key]);
      renderLegend();
      switchSection('cards');
    },'index-kind');
    item.dataset.category=key;
    item.append(el('span',String(counts.get(key))));
    index.append(item);
  }
  if(!people.length)index.append(el('p','Отметь прочитанные главы в настройках, чтобы увидеть персонажей.','muted'));
  const allowed=new Set(people.map(p=>p.id));
  const ids=recent.filter(id=>allowed.has(id));
  const portraits=art.filter(id=>allowed.has(id));
  const list=(ids.length?ids:portraits).slice(0,3);
  $('recentTitle').parentElement.hidden=!list.length;
  $('recentTitle').textContent=ids.length?'Недавние':'Персонажи';
  $('homeList').innerHTML=list.map(id=>tile(D[id])).join('');
  const now=new Date();
  const day=Math.floor((now.getTime()-now.getTimezoneOffset()*60000)/86400000);
  const featured=portraits.length?D[portraits[day%portraits.length]]:people[0];
  $('featured').hidden=!featured;
  $('featured').replaceChildren();
  if(featured){
    $('featured').dataset.person=featured.id;
    const role=directory.restricted()?'':esc(featured.role);
    $('featured').innerHTML=`${portrait(featured)}<span><small>Персонаж дня</small><strong>${esc(featured.name)}</strong>${role}</span>`;
  }
  const {done,safe}=restrictions();
  const facts=visibility.value==='names'?[]:learning.daily().filter(f=>availableStory(f,bookScope,done,safe));
  $('daily').hidden=!facts.length;
  if(!facts.length){
    $('dailyPerson').replaceChildren();
    $('dailyTitle').textContent=$('dailyText').textContent='';
    return;
  }
  const item=facts[day%facts.length];
  $('daily').open=false;
  $('dailyTitle').textContent=item.title||item.question;
  $('dailyText').textContent=item.fact;
  const person=D[item.people[0]];
  $('dailyPerson').innerHTML=person&&!directory.restricted()?personRow(person):'';
  const link=$('dailyPerson').querySelector('[data-person]');
  if(link)link.onclick=e=>{e.stopPropagation();preview(person.id,link)};
  $('dailyPerson').append(button('К истории →',()=>learning.story(item.key)));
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
  const keys=Object.keys(books).filter(k=>!bookScope||bookScope===k);
  const last=load('lastBook','');
  const k=keys.includes(last)?last:keys.find(i=>positions[i])||keys[0];
  const p=positions[k];
  const chapter=typeof p?.chapter==='string'?p.chapter.trim():'';
  $('resume').innerHTML=`<small>${(k||bookScope)==='k'?'Николай Кун':k||bookScope?'Стивен Фрай':'Библиотека'}${chapter&&k!=='k'?' · '+B[k]:''}</small><strong>${esc(chapter||((k||bookScope)==='k'?'Легенды и мифы древней Греции':B[k||bookScope])||'От Хаоса до Трои')}</strong><span>${p?'Продолжить чтение':k?'Начать читать':'Открыть библиотеку'} →</span>`;
  $('resume').onclick=async()=>{
    switchSection('library');
    if(!k)return;
    try{
      const chapter=(await getBook(k)).toc[0];
      await navigate(k,p?.file||chapter.file,p?.anchor||chapter.anchor,p?.p,false);
    }catch(error){message(error.message)}
  };
  $('resume').classList.toggle('no-book',!k);
  renderHomeIndex();
  const practice=learning.home();
  $('practice').innerHTML=glyph(17)+practice.label+' →';
  $('practice').disabled=!practice.enabled;
  $('practice').onclick=practice.launch;
  $('knowledge').textContent=practice.progress;
}
window.mnemTab=t=>{
  dismissAtlasPanel(true);
  document.querySelector('.episode[open]')?.close();
  if(t==='home')renderHome();
  else if(t!=='library'||!searchOrigin){
    searchOrigin=null;
    searchVersion++;clearTimeout(searchTimer);
    if(temporary){temporary=false;searchIndex=null;$('globalResults').replaceChildren();$('globalCount').textContent=''}
  }
  backToSearch.hidden=t!=='library'||!searchOrigin;
  if(t==='library')returnPoint=null;
  if(t!=='library' && document.body.classList.contains('reading-focus'))setFocusMode(false);
  backToText.hidden=!returnPoint?.isConnected||!['cards','personal'].includes(t);
  if(t==='library'){
    renderLibrary();message('');
    if(!backToSearch.hidden)$('reader').querySelector('.reader-nav').prepend(backToSearch);
  }
  if(t==='study'||t==='stats')learning.render();
  if(t==='facts')learning.showFeed();
  if(t==='personal'&&profileTab==='card'&&!directory.restricted())learning.profile(selected);
  if(t==='favorites')renderFavorites();
  refreshButtons();
};
function selectBook(value){
  searchIndex=null;searchOrigin=null;temporary=false;
  rememberPosition();
  returnPoint=null;pending=null;reading=null;readingHistory=[];resetSearch();
  if($('reader')){
    $('reader').hidden=true;
    clearChapter();
    message('');
  }
  depth=0;
  if(tab==='personal'&&!peopleForBook(value).some(o=>o.id===selected))tab='cards';
  applyScope(value);
  saveScreen();
  window.scrollTo(0,0);
  renderRecent();
  if($('readerStatus'))renderLibrary();
  if(profile.data.bookScope!==bookScope)save('bookScope',bookScope);
}
$('book').onchange=()=>selectBook($('book').value);
window.episodeNavigation={
  snapshot:learning.episodeState,
  restore(saved){
    if(!saved)return;
    const {safe,namesOnly}=restrictions();
    if(!namesOnly)learning.restoreEpisode({...saved,readChaptersOnly:safe||saved.readChaptersOnly});
  }
};
window.directory=createDirectory({learning,load,el,button,openRef,previewPerson:preview,resetSearch(){
  searchIndex=null;
  resetTemporary();
}});
const savedBook=load('bookScope','');
tab='home';
if(savedBook)selectBook(savedBook);
if(initial&&D[initial])go(initial);
else show('home');
initBooks().then(()=>{if(tab==='home')renderHome();if(tab==='library')renderLibrary()}).catch(e=>{if(tab==='library')message('Локальное хранилище недоступно: '+e.message)});
const status=el('p','Автономный режим: проверка…','mnem-status');
$('options').append(status);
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
