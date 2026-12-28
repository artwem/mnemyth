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

module.exports = {profile,failOnce};
