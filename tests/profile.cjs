const profile = page => page.evaluate(async () => {
  const store = await userStorage.open();
  try { return store.data; } finally { store.close(); }
});

// Inject an error into the next matching transaction in this isolated page.
const failOnce = (page,method,field) => page.evaluate(([method,field]) => {
  const original = IDBObjectStore.prototype[method];
  IDBObjectStore.prototype[method] = function(...args) {
    const row = args[0];
    if (this.name === 'profile' && (!field || row[field] || row.data[field]?.length)) {
      IDBObjectStore.prototype[method] = original;
      throw new DOMException('Full','QuotaExceededError');
    }
    return original.apply(this,args);
  };
}, [method,field]);

async function bookHashes(page,keys){
  return page.evaluate(async keys=>{
    const read=request=>new Promise((resolve,reject)=>{
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    const db=await read(indexedDB.open('MNEMYTH-local'));
    try{
      const books=db.transaction('books').objectStore('books');
      keys??=Object.keys(B);
      const [count,...rows]=await Promise.all([read(books.count()),...keys.map(key=>read(books.get(key)))]);
      if(count!==keys.length)throw Error('Unexpected EPUB count');
      return Promise.all(rows.map(async (row,i)=>{
        const key=keys[i];
        if(!row?.exact)throw Error('Missing exact EPUB '+key);
        const hash=await crypto.subtle.digest('SHA-256',await row.blob.arrayBuffer());
        return [key,...new Uint8Array(hash)];
      }));
    }finally{db.close()}
  },keys);
}

module.exports = {profile,failOnce,bookHashes};
