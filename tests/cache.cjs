'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const buildWorker=require('../tools/cache.cjs');
const {assetContent}=buildWorker;

const current=buildWorker();
const binary=current.paths.filter(path=>/\.(webp|png)$/.test(path));
assert(current.paths.includes('data/portraits.js'));
const sheets=require('node:vm').runInNewContext(fs.readFileSync('data/portraits.js','utf8')+'\nportraitSheets');
const ids=new Set();
for(const [name,cuts,order,columns] of sheets){
  assert(binary.includes('icons/'+name+'.webp'),name);
  assert.equal(cuts.length,4);
  assert(cuts[0]===0 && cuts[1]>0 && cuts[2]>cuts[1] && cuts[3]>cuts[2],name);
  for(const [row,edges] of Object.entries(columns||{})){
    assert(['0','1','2'].includes(row)&&edges.length===5&&edges[0]===0&&edges[4]===1448,name);
    assert(edges.every((x,i)=>!i||x>edges[i-1]),name);
  }
  const cells=order.split(' ');
  assert(cells.length<=12,name);
  for(const id of cells){
    assert(id && !ids.has(id),id);
    ids.add(id);
  }
}
const {places,objects}=require('../data/directory.json');
const entries=[...require('../data/people.json'),...places,...objects];
const events=require('../data/episodes.json').slice(0,420).map(e=>'episode-'+e.id);
assert.deepEqual([...ids].filter(id=>id.startsWith('episode-')),events);
assert.deepEqual([...ids].sort(),entries.map(item=>item.id).concat(events).sort());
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
