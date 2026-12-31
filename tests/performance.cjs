'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');

async function measure(browser){
  const page=await browser.newPage({viewport:{width:375,height:670},colorScheme:'light'});
  try{
    await page.goto(pathToFileURL('index.html').href);
    await page.waitForFunction(()=>!!window.mnemTab);
    if(process.argv.includes('--atlas')){
      return await page.evaluate(async()=>{
        const root=document.querySelector('#v-atlas').shadowRoot;
        document.documentElement.style.fontSize='20px';
        document.querySelector('.primary-nav [data-tab=great]').click();
        document.querySelector('#treeAtlas').click();
        const stats={};
        const start=performance.now();
        root.querySelector('[data-act=start]').click();
        await root.querySelector('.earth-map img').decode();
        stats.map=performance.now()-start;
        const search=performance.now();
        root.querySelector('[data-act=search]').click();
        stats.list=performance.now()-search;
        const card=performance.now();
        root.querySelector('.result[data-value="Дельфы"]').click();
        await root.querySelector('img[data-art=p04]').decode();
        stats.panorama=performance.now()-card;
        return stats;
      });
    }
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
      if(!process.argv.includes('--atlas')) assert.equal(row.questions,2997);
      rows.push(row);
    }
    console.log('Chromium',browser.version(),'median ms, n =',rows.length);
    for(const key of process.argv.includes('--atlas')?['map','list','panorama']:['ready','build','first','details','repeat']){
      const times=rows.map(row=>row[key]).sort((a,b)=>a-b);
      console.log(key,times[Math.floor(times.length/2)].toFixed(1));
    }
  }finally{await browser.close()}
})();
