'use strict';

function installReader({el,button,resume,remove,bookProgress}){
  $('v-library').innerHTML=`
    <section class="mnem-panel" id="shelf">
      <div class="home-line"><h2>Мои книги</h2><small id="bookCount" title="EPUB на устройстве"></small></div>
      <p class="sub">Отмечай прочитанное без файла. Для сверки с текстом добавь свой EPUB. Он останется на устройстве.</p>
      <label class="book-import control">${glyph(2)} <span id="importLabel">Добавить EPUB</span><input type="file" id="importEPUB" accept=".epub,application/epub+zip" multiple></label>
      <button class="control" id="librarySearch">${glyph(4)} Поиск по книгам</button>
      <details><summary>Закладки</summary><div id="marks"></div></details>
      <div id="bookList"></div>
      <p id="readerStatus" class="mnem-status" role="status"></p>
      <button class="control" id="persistBooks">Запросить постоянное хранение</button>
    </section>
    <section id="reader" class="mnem-panel" hidden>
      <div class="reader-nav">
        <div class="reading-actions">
          <button id="toShelf" aria-label="Мои книги" title="Мои книги">${glyph(18)}</button>
          <button id="readerBack" aria-label="К предыдущему месту" title="К предыдущему месту">${glyph(24)}</button>
          <button id="readerSearch" aria-label="Поиск по тексту" title="Поиск по тексту (Ctrl+F)">${glyph(4)}</button>
          <button id="showMarks" aria-label="Закладки" title="Закладки">${glyph(22)}</button>
          <button id="readerMenu" aria-label="Настройки чтения и закладки" title="Настройки чтения">Аа</button>
          <button id="focusReading" aria-label="Скрыть панели" title="Скрыть панели">${glyph(21)}</button>
        </div>
        <div class="chapter-line">
          <button id="prevChapter" aria-label="Предыдущий раздел">${glyph(7)}</button>
          <select id="chapterSelect" aria-label="Оглавление"></select>
          <button id="nextChapter" aria-label="Следующий раздел">${glyph(6)}</button>
        </div>
      </div>
      <dialog id="readerTools" aria-labelledby="readerTitle">
        <div class="home-line"><h2 id="readerTitle">Чтение</h2><button id="closeReaderTools" aria-label="К тексту">×</button></div>
        <p class="mnem-status" id="readerPath"></p>
        <div id="typeOptions">
          <div class="home-line"><button id="fontLess" aria-label="Уменьшить шрифт">А−</button><output id="fontSize"></output><button id="fontMore" aria-label="Увеличить шрифт">А+</button></div>
          <label>Шрифт<select id="typeface"><option value="serif">Антиква</option><option value="sans">Без засечек</option></select></label>
          <label>Интервал<select id="leading"><option>1.4</option><option>1.65</option><option>2</option></select></label>
          <label>Ширина<select id="measure"><option value="46">Узкая</option><option value="62">Обычная</option><option value="80">Широкая</option></select></label>
          <p id="typeSample">Над Элладой встаёт солнце. Вдали уже видны вершины Олимпа.</p>
          <label><input type="checkbox" id="linkNames"> Имена → карточки</label>
        </div>
        <button class="control" id="markPlace">＋ Закладка</button>
        <div id="readerMarks" hidden></div>
        <div class="home-line"><button id="readingHome">Главная</button><button id="readingMenu">Меню</button></div>
      </dialog>
      <article class="reader-content" id="readerContent"></article>
    </section>`;
  $('readingHome').onclick=()=>{
    $('readerTools').close();
    switchPrimary('home');
  };
  $('readingMenu').onclick=()=>{
    $('readerTools').close();
    $('moreMenu').click();
  };
  $('toShelf').onclick=()=>switchSection('library');
  $('closeReaderTools').onclick=()=>$('readerTools').close();
  const preferences={typeface:'serif',leading:'1.65',measure:'62'};
  function preview(){
    const {typeface,leading,measure}=preferences;
    const style=document.documentElement.style;
    style.setProperty('--reading-font',typeface==='sans'?'system-ui, sans-serif':'Georgia, serif');
    style.setProperty('--reading-leading',leading);
    style.setProperty('--reading-width',measure+'ch');
  }
  for(const key of Object.keys(preferences)){
    const select=$(key);
    try{select.value=userStorage.local.getItem('mnem-reader-'+key)||preferences[key]}catch{}
    select.value=preferences[key]=select.value||preferences[key];
    select.onchange=()=>{
      preferences[key]=select.value;
      preview();
      try{userStorage.local.setItem('mnem-reader-'+key,select.value)}catch{}
    };
  }
  preview();
  function shelf(books,positions,last){
    const keys=Object.keys(B).filter(k=>!bookScope||bookScope===k);
    const count=keys.filter(k=>books[k]).length;
    $('bookCount').textContent=count+' из '+keys.length;
    $('librarySearch').hidden=!count;
    $('bookList').replaceChildren();
    for(const k of keys){
      const row=el('div',null,'mnem-book'),info=el('div'),p=positions[k];
      row.dataset.book=k;
      const status=!books[k]?'EPUB не добавлен':books[k].exact?'Точные ссылки':'Импортировано · другое издание';
      info.append(el('small',k==='k'?'Николай Кун':'Стивен Фрай'),
        el('b',k==='k'?'Легенды и мифы древней Греции':B[k]),el('div',status,'mnem-status'));
      if(books[k]&&!books[k].exact)info.append(el('div','Можно открыть текст. Переходы к источникам и поиск по прочитанному отключены.','mnem-status'));
      if(p)info.append(el('div',(!directory.restricted()&&p.chapter||'Место чтения')+' · абз. '+p.p,'saved-place'));
      row.append(info);
      if(books[k]){
        if(p&&last===k)row.classList.add('last-book');
        const read=button(p?'Читать дальше':'Читать',()=>resume(k),'control primary');
        if(p&&last===k)read.id='resumeReading';
        const discard=button('Удалить EPUB',()=>remove(k));
        discard.setAttribute('aria-label','Удалить EPUB · '+B[k]);
        row.append(read,discard);
      }
      row.append(bookProgress(k));
      $('bookList').append(row);
    }
  }
  return {shelf};
}
