'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');

async function measure(browser){
  const page=await browser.newPage({viewport:{width:375,height:670},colorScheme:'light'});
  try{
    await page.goto(pathToFileURL('index.html').href);
    await page.waitForFunction(()=>!!window.mnemTab);
    return await page.evaluate(()=>{
      const stats={ready:performance.now()};
      const build=atlasSearch.build;
      atlasSearch.build=options=>{
        stats.questions=options.questions.length;
        const start=performance.now();
        const index=build(options);
        stats.build=performance.now()-start;
        return index;
      };
      const input=document.querySelector('#homeSearch');
      function search(query,key){
        input.value=query;
        const start=performance.now();
        input.dispatchEvent(new Event('input',{bubbles:true}));
        const elapsed=performance.now()-start;
        if(document.querySelector('#globalResults .search-hit')?.dataset.key!==key)throw Error(query);
        return elapsed;
      }
      stats.first=search('Зевс','zeus');
      stats.details=search('камень гора наказание','sisyphus');
      stats.repeat=search('Зевс','zeus');
      return stats;
    });
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch();
  try{
    const rows=[];
    for(let i=0;i<9;i++){
      const row=await measure(browser);
      assert.equal(row.questions,2997);
      rows.push(row);
    }
    console.log('Chromium',browser.version(),'median ms, n =',rows.length);
    for(const key of ['ready','build','first','details','repeat']){
      const times=rows.map(row=>row[key]).sort((a,b)=>a-b);
      console.log(key,times[Math.floor(times.length/2)].toFixed(1));
    }
  }finally{await browser.close()}
})();
