'use strict';

const main = document.querySelector('main');
const header = document.querySelector('header');
const nav = document.querySelector('nav');
const dialog = document.querySelector('dialog');
const paths = {
  home:'M2 10 12 3l10 7H2Zm3 3v6m5-6v6m4-6v6m5-6v6M2 22h20',
  people:'M16 21v-2a7 7 0 0 0-14 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm4-3q6 4 0 8m1 3q4 1 4 6',
  stories:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
  world:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0Zm0 0h20M12 2q-9 10 0 20 9-10 0-20',
  repeat:'M20 9a9 9 0 1 0 0 7M20 3v6h-6M9 12l2 2 4-5',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  star:'m12 2 3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1Z',
  demo:'M3 6h18M3 12h18M3 18h18', back:'M20 12H4m7-7-7 7 7 7'
};
const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`;
const button = (action, text, attrs = '') => `<button data-do="${action}" ${attrs}>${text}</button>`;
const tool = (action, label, glyph = action) => button(action, icon(glyph), `aria-label="${label}"`);
const row = (action, id, name, detail) => button(action,
  art(id) + `<span><b>${name}</b><small>${detail}</small></span><i aria-hidden="true">›</i>`, 'class="row"');
const person = (id, detail = byId[id].role) => row('person:' + id, id, byId[id].name, detail);
const episode = () => row('episode', 'episode-' + story.id, story.title, 'Н. А. Кун');
const entry = id => id === story.id ? episode() : person(id);
const input = placeholder => `<label class="field">${icon('search')}<input type="search" aria-label="${placeholder}" placeholder="${placeholder}" autocomplete="off"></label>`;
const globalSearch = () => input('Что хочешь вспомнить?');
const tabNames = {home:'Глав<wbr>ная', people:'Персо<wbr>нажи', stories:'Исто<wbr>рии', world:'Мир', repeat:'Повто<wbr>рение'};

function home() {
  const hero = byId.achilles;
  return `${globalSearch()}<div id="home-content"><aside hidden id="examples">Например, ${button('example', 'Ахилл')}</aside>
    ${recent.length ? `<section id="recent"><h2>Недавнее</h2><div class="rail">${recent.map(entry).join('')}</div></section>` : ''}
    <section id="daily"><h2>Персонаж дня</h2>
    ${button('person:achilles', art(hero.id) + `<span><strong>Ахилл</strong><small>${hero.role}</small>
      В схватке с рекой Скамандром Ахилл едва не погиб.</span>`, 'class="feature"')}</section>
    <h2>Связанная история</h2>${episode()}</div>`;
}

function people() {
  return `<h1>Персонажи</h1>${input('Имя или роль')}
    <select id="category" aria-label="Категория"><option value="all">Все персонажи</option>
    <option value="heroes">Герои</option><option value="gods">Олимпийцы</option></select>
    <div class="switch">${button('grid','Галерея')}${button('list','Список')}</div>
    <div id="results"></div>`;
}

function results() {
  const target = document.querySelector('#results');
  const q = state.query.trim().toLowerCase();
  const search = state.screen === 'search';
  const matches = roster.filter(p => (search || state.category === 'all' ||
    p.k === (state.category === 'heroes' ? 'r' : 'o')) &&
    (p.name + ' ' + p.role).toLowerCase().includes(q));
  if (search && !q) {
    target.innerHTML = button('example','Например, Ахилл');
  } else if (search && q.startsWith('ахилл')) {
    target.innerHTML = person('achilles') + '<h2>Связанные персонажи</h2>' +
      related.slice(1).map(id => person(id)).join('') + '<h2>Эпизод</h2>' + episode();
  } else {
    target.innerHTML = matches.map(p => person(p.id)).join('') ||
      '<p>В примере совпадений нет.</p>' + button('clear','Сбросить поиск');
  }
  if (!search) {
    target.className = state.view;
    for (const b of document.querySelectorAll('.switch button'))
      b.setAttribute('aria-pressed', b.dataset.do === state.view);
  }
}

function star() {
  const on = saved.has(state.id);
  return button('save', icon('star'), `aria-label="${on ? 'Убрать из сохранённого' : 'Сохранить'}" aria-pressed="${on}"`);
}

function profile() {
  const p = byId[state.id];
  return `<div class="identity">${art(p.id)}<div><h1>${p.name}</h1><small>${p.role}</small>${star()}</div></div>
    <p>${p.note}</p>
    ${p.id === 'achilles' ? '<h2>Родители</h2><div class="parents">' +
      p.parents.map((id,i) => row('mini:' + id, id, byId[id].name, i ? 'Мать' : 'Отец')).join('') + '</div>' : ''}
    ${version.people.includes(p.id) ? '<h2>Истории</h2>' + episode() : ''}`;
}

function scene() {
  return `<small>Н. А. Кун · Троянская война</small><h1>${story.title}</h1>
    ${art('episode-' + story.id)}<p>${version.summary}</p><h2>Участники</h2>
    ${['athena', ...version.people.filter(id => id !== 'athena')].map(id =>
      row('mini:' + id, id, byId[id].name, byId[id].role)).join('')}`;
}

function panel(action) {
  if (action === 'demo') return ['Пример 2.0',
    '<p>Данные хранятся до перезагрузки. Доступны главная и персонажи.</p>' +
    button('first','Первый вход') + button('returning','Возвращение с историей') +
    button('reset','Сбросить пример') + '<a href="compare.html" target="_top">Сравнить варианты ↗</a>'];
  if (action === 'saved') return ['Сохранённое', [...saved].map(entry).join('') || '<p>Нажми звезду в профиле персонажа.</p>'];
  const p = byId[action.split(':')[1]];
  return [p.name, art(p.id) + `<small>${p.role}</small><p>${p.note}</p>`];
}

const searchBody = '<small>Демонстрационная выдача</small><div id="results"></div>';
const screens = {
  home, people, profile, episode:scene,
  search:() => globalSearch() + searchBody
};
let state, recent, saved;
const frames = new Map();
const embedded = window !== window.top;
const localStack = [];
const tabs = new Map();
const fresh = screen => ({screen, query:'', category:'all', view:'grid', y:0, tab:screen});
history.scrollRestoration = 'manual';

// В истории только уникальный ключ. В сравнении у каждой колонки свой стек.
function record(next, replace = false) {
  if (embedded) {
    if (!replace) localStack.push(state);
    state = next;
    return;
  }
  state = next;
  const key = crypto.randomUUID();
  frames.set(key, state);
  if (replace) history.replaceState(key, '');
  else history.pushState(key, '');
}

function back() {
  if (!embedded) return history.back();
  state = localStack.pop();
  render();
}

function reset(returning) {
  frames.clear();
  tabs.clear();
  localStack.length = 0;
  recent = returning ? ['athena', story.id, 'achilles'] : [];
  saved = new Set();
  record(fresh('home'), true);
  render();
}

function remember() {
  state.y = main.scrollTop;
  state.x = main.querySelector('.rail')?.scrollLeft || 0;
  if (!state.layer) tabs.set(state.tab, state);
}

function render() {
  if (dialog.open) dialog.close();
  dialog.replaceChildren();
  const {screen, layer, tab} = state;
  header.innerHTML = (screen !== 'home' ? tool('back','Назад') : '') +
    '<b class="brand">MNEMYTH</b>' +
    (['home','search'].includes(screen) ? '' : tool('search','Поиск')) +
    tool('saved','Сохранённое','star') + tool('demo','Меню примера');
  header.querySelector('[data-do=saved]').classList.toggle('filled', saved.size > 0);
  nav.innerHTML = Object.entries(tabNames).map(([id,name]) =>
    button(id, icon(id) + name, id === tab ? 'aria-current="page"' :
      ['home','people'].includes(id) ? '' : 'disabled')).join('');
  main.dataset.screen = screen;
  main.innerHTML = screens[screen]();
  const field = main.querySelector('input');
  if (field) field.value = state.query;
  if (screen === 'people') document.querySelector('#category').value = state.category;
  if (screen === 'search' || screen === 'people') results();
  const rail = main.querySelector('.rail');
  if (rail) rail.scrollLeft = state.x || 0;
  const target = state.focusKey ? document.querySelector(state.focusKey) : null;
  (target || (screen === 'search' ? field : main)).focus({preventScroll:true});
  main.scrollTop = state.y;
  if (layer) {
    const [title, content] = panel(layer);
    dialog.innerHTML = `<div class="sheet-head"><h2 id="sheet-title">${title}</h2>
      ${button('close','Закрыть')}</div>${content}`;
    dialog.showModal();
  }
}

function openFrame(next, origin) {
  remember();
  state.focusKey = origin.closest('#daily') ? '#daily button' :
    origin.closest('#home-content') && !origin.closest('#recent') ? '#home-content > .row' :
    origin.dataset.do ? `[data-do="${origin.dataset.do}"]` : 'input';
  record(next);
  render();
}

window.addEventListener('popstate', e => {
  if (!frames.has(e.state)) return reset(false);
  state = frames.get(e.state);
  render();
});

main.addEventListener('focusin', e => {
  if (main.dataset.screen === 'home' && e.target.type === 'search')
    document.querySelector('#examples').hidden = false;
});

main.addEventListener('input', e => {
  if (e.target.type !== 'search') return;
  if (state.screen === 'home') {
    // Оставляем тот же input и курсор при появлении результатов.
    remember();
    state.focusKey = 'input';
    record({...fresh('search'), tab:'home'});
    main.dataset.screen = 'search';
    header.insertAdjacentHTML('afterbegin', tool('back','Назад'));
    document.querySelector('#home-content').outerHTML = searchBody;
  }
  state.query = e.target.value;
  results();
  main.scrollTop = 0;
});
main.addEventListener('change', e => {
  if (e.target.id === 'category') {
    state.category = e.target.value;
    results();
  }
});
dialog.addEventListener('cancel', e => {
  e.preventDefault();
  back();
});
dialog.addEventListener('click', e => {
  const box = dialog.getBoundingClientRect();
  if (e.target === dialog && (e.clientY < box.top || e.clientX < box.left || e.clientX > box.right)) back();
});

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const action = b.dataset.do;
  const [kind, id] = action.split(':');
  switch (kind) {
    case 'back': case 'close': return back();
    case 'first': case 'reset': case 'returning': return reset(kind === 'returning');
    case 'demo': case 'saved': case 'mini':
      return openFrame({...state, y:main.scrollTop, layer:action}, b);
    case 'home': case 'people':
      return openFrame(kind !== state.tab && tabs.has(kind) ? {...tabs.get(kind)} : fresh(kind), b);
    case 'search':
      return openFrame({...fresh('search'), tab:state.tab}, b);
    case 'clear':
      state.query = '';
      state.category = 'all';
      render();
      return;
    case 'example': {
      const field = main.querySelector('input');
      field.value = 'Ахилл';
      field.focus();
      field.dispatchEvent(new Event('input',{bubbles:true}));
      return;
    }
    case 'grid': case 'list':
      state.view = kind;
      results();
      return;
    case 'save':
      if (saved.has(state.id)) saved.delete(state.id);
      else saved.add(state.id);
      b.outerHTML = star();
      main.querySelector('[data-do=save]').focus({preventScroll:true});
      header.querySelector('[data-do=saved]').classList.toggle('filled', saved.size > 0);
      return;
    case 'episode': case 'person': {
      const key = id || story.id;
      recent = [key, ...recent.filter(item => item !== key)].slice(0, 5);
      return openFrame({...fresh(id ? 'profile' : 'episode'), tab:state.tab, id:key}, b);
    }
  }
});
reset(false);

// Начальная точка сравнения. Собираем тот же путь, что при ручном переходе.
if (embedded) {
  const preview = new URLSearchParams(location.search).get('preview');
  if (preview === 'recent') reset(true);
  if (preview === 'people') nav.querySelector('[data-do=people]').click();
  if (['search', 'profile', 'episode'].includes(preview)) {
    main.querySelector('[data-do=example]').click();
    if (preview !== 'search') main.querySelector('[data-do="person:achilles"]').click();
    if (preview === 'episode') main.querySelector('[data-do=episode]').click();
  }
}
