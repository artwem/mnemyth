'use strict';

const userStorage = (() => {
  const legacyDefaults = {favorites:[], bookmarks:[], positions:{}, learning:null,
    font:19, links:true, theme:null, bookScope:''};
  const empty = () => ({...structuredClone(legacyDefaults), collections:[], lastBook:''});

  // The committed row selects a namespace. A stale page can only write its old keys.
  const options = {
    'fry-atlas-v4-audit':['0','1'], 'mnem-tree':['great','personal','parts','kin','atlas','close','overview'],
    'mnem-help-seen':['1'], 'mnem-directory-view':['gallery','list','cards'],
    'mnem-size':['100','112','125'], 'mnem-olympus':['true','false'], 'mnem-density':['normal','compact','roomy'],
    'mnem-contrast':['normal','high'], 'mnem-motion':['system','off'], 'mnem-ornament':['on','off'],
    'mnem-reader-typeface':['serif','sans'], 'mnem-reader-leading':['1.4','1.65','2'],
    'mnem-reader-measure':['46','62','80'], 'mnem-recent':null, 'mnem-visits':null,
    'mnem-history-enabled':['0','1'], 'mnem-history-facts':null
  };
  function validLocal(local) {
    return Object.entries(local).every(([key,value])=>{
      if(!Object.hasOwn(options,key)||typeof value!=='string')return false;
      if(options[key])return options[key].includes(value);
      const list=JSON.parse(value);
      return Array.isArray(list)&&list.every(v=>key==='mnem-recent'?typeof v==='string':
        key==='mnem-history-facts'?typeof v?.key==='string'&&Number.isFinite(v.at):
        ['person','episode','place'].includes(v?.type)&&typeof v.key==='string'&&
        Number.isFinite(v.at)&&(v.version===undefined||typeof v.version==='string'));
    });
  }
  function preferences(row) {
    const prefix=row.local?'mnem-profile-'+row.namespace+'-':'';
    return {
      getItem(key) { return localStorage.getItem(prefix+key)??row.local?.[key]??null; },
      setItem(key,value) { localStorage.setItem(prefix+key,value); },
      removeItem(key) { localStorage.removeItem(prefix+key); },
      snapshot() {
        return Object.fromEntries(Object.keys(options).map(k=>[k,this.getItem(k)]).filter(([,v])=>v!==null));
      }
    };
  }
  function packPractice(round) {
    if(!round)return null;
    const {settings,selection}=round;
    return {...round,selection:selection?[...selection]:null,settings:{...settings,
      focus:settings.focus?.key==='tasks'?{...settings.focus,value:[...settings.focus.value]}:settings.focus,
      limit:settings.limit===Infinity?'all':settings.limit,excluded:[...settings.excluded]}};
  }

  function readLegacy() {
    const data = {version:2};
    let found = false;
    for (const [key, fallback] of Object.entries(legacyDefaults)) {
      const raw = localStorage.getItem('mnem-' + key);
      if (raw !== null) found = true;
      try { data[key] = raw === null ? fallback : JSON.parse(raw); }
      catch { data[key] = raw; } // Preserve malformed values for export and validation.
    }
    return found ? data : null;
  }

  function download(data) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:'application/json'}));
    link.download = 'mnemyth-' + new Date().toISOString().slice(0,10) + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  async function firstRun() {
    const legacy = readLegacy();
    if (!legacy) return empty();
    const dialog = document.createElement('dialog');
    dialog.id = 'storageUpgrade';
    dialog.innerHTML = '<h2>Переход на новое хранилище</h2>' +
      '<p>Сначала скачайте прежнюю копию. Будущие версии могут не поддерживать её формат.</p>' +
      '<p>Можно перенести данные или начать с пустым прогрессом. Старые записи и книги EPUB останутся на устройстве. Закройте вкладки прежней версии.</p>' +
      '<p role="alert"></p>';
    dialog.oncancel = event => event.preventDefault();
    document.body.append(dialog);
    return new Promise(resolve => {
      function action(label, run) {
        const button = document.createElement('button');
        button.className = 'control';
        button.textContent = label;
        button.onclick = run;
        dialog.append(button);
      }
      function finish(data) {
        dialog.close();
        dialog.remove();
        resolve(data);
      }
      action('Скачать прежнюю копию', () => download(legacy));
      action('Перенести данные', () => {
        try {
          let lastBook;
          try { lastBook = JSON.parse(localStorage.getItem('mnem-lastBook')); } catch {}
          const data = {...empty(), ...backupChanges(legacy)};
          if (typeof lastBook === 'string' && Object.hasOwn(data.positions,lastBook)) data.lastBook = lastBook;
          finish(data);
        } catch {
          dialog.querySelector('[role=alert]').textContent = 'Не удалось прочитать данные. Скачайте прежнюю копию.';
        }
      });
      action('Начать заново', () => {
        if (confirm('Начать без переноса прогресса, закладок, избранного и настроек?')) finish(empty());
      });
      dialog.showModal();
    });
  }

  async function open(initialize = firstRun) {
    const db = await new Promise((resolve,reject) => {
      const request = indexedDB.open('MNEMYTH-user', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('profile');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    db.onversionchange = () => db.close();

    // A synchronous change runs inside the read transaction. Publish only after commit.
    function transaction(change) {
      return new Promise((resolve,reject) => {
        const tx = db.transaction('profile', change ? 'readwrite' : 'readonly');
        const store = tx.objectStore('profile');
        const request = store.get('current');
        let row, failure;
        request.onsuccess = () => {
          row = request.result;
          if (!change) return;
          try {
            row = change(row);
            if (row) store.put(row, 'current');
          } catch (error) {
            failure = error;
            tx.abort();
          }
        };
        tx.oncomplete = () => resolve(row);
        tx.onabort = () => reject(failure || tx.error || Error('Запись отменена'));
      });
    }

    let current = await transaction();
    if (!current) {
      const data = await initialize();
      current = await transaction(row => row || {generation:0, revision:0, data});
    }
    if(window.materials&&!current.data.saved){
      current=await transaction(row=>{
        window.materials.migrate(row.data);
        return row;
      });
    }
    const local=preferences(current);
    const generation = current.generation;
    const channel = new BroadcastChannel('MNEMYTH-user');
    function accept(row) {
      if (row.generation !== generation) {
        api.stale?.();
        throw Error('Данные восстановлены в другой вкладке');
      }
      if (row.revision > current.revision) {
        current = row;
        api.changed?.(row.data);
      }
      return row.data;
    }
    async function write(change, replace) {
      let stale;
      const row = await transaction(row => {
        if (row.generation !== generation) { stale = row; return; }
        if (replace) {
          const {local:restored,practice,...fields}=replace;
          Object.assign(row.data,fields);
          row.local=restored??local.snapshot();
          row.namespace=row.generation+1;
          if(practice){
            row.practice=practice;
            // Do not let the next update reuse the restored token.
            row.revision=Math.max(row.revision,practice.token);
          }
          else if('learning' in fields)delete row.practice;
          row.generation++;
        } else {
          change(row.data,row);
        }
        if(replace&&!replace.local)window.materials?.migrate(row.data);
        else window.materials?.sync(row.data);
        row.revision++;
        return row;
      });
      if (stale) return accept(stale);
      channel.postMessage(row.revision);
      if (!replace) return accept(row);
    }
    const api = {
      local,
      async backup() {
        const row=await transaction();
        accept(row);
        return {version:4,...row.data,local:local.snapshot(),practice:packPractice(row.practice)};
      },
      get practice() { return current.practice; },
      get data() { return current.data; },
      read: async () => accept(await transaction()),
      update: change => write(change),
      restore: data => write(null,data),
      close() { channel.close(); db.close(); }
    };
    channel.onmessage = () => api.read().catch(error => console.warn(error));
    return api;
  }
  return {open, empty, download, validLocal};
})();
