'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const buildWorker=require('../tools/cache.cjs');
const {assetContent}=buildWorker;

const current=buildWorker();
const binary=current.paths.filter(path=>/\.(webp|png)$/.test(path));
assert(binary.some(path=>path.endsWith('.webp')));
for(const path of binary){
  const bytes=fs.readFileSync(path);
  assert.deepEqual(assetContent(path,bytes),bytes,path);
}
for(const ending of ['\n','\r\n']){
  const worker=buildWorker(path=>{
    const data=fs.readFileSync(path);
    return binary.includes(path)?data:data.toString().replace(/\r?\n/g,ending);
  });
  assert.equal(worker.cache,current.cache);
}
console.log(current.paths.length,'assets,',binary.length,'binary images intact, LF/CRLF OK');
