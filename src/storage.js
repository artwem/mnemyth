'use strict';

const userStorage = (() => {
  const legacyDefaults = {favorites:[], bookmarks:[], positions:{}, learning:null,
    font:19, links:true, theme:null, bookScope:''};
  const empty = () => ({...structuredClone(legacyDefaults), collections:[], lastBook:''});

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
          Object.assign(row.data, replace);
          delete row.practice;
          row.generation++;
        } else {
          change(row.data,row);
        }
        row.revision++;
        return row;
      });
      if (stale) return accept(stale);
      channel.postMessage(row.revision);
      if (!replace) return accept(row);
    }
    const api = {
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
  return {open, empty, download};
})();
