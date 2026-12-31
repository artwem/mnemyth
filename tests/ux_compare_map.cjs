'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

// Isolate the effect of clicking twice in the same task. Keep the release benchmark unchanged.
async function measure(browser,legacy,settle){
  const root=legacy?(process.argv[2]||'work/ux10base'):'.';
  const page=await browser.newPage({viewport:{width:375,height:670},colorScheme:'light'});
  try{
    await page.goto(pathToFileURL(path.join(root,'index.html')).href);
    await page.waitForFunction(()=>!!window.mnemTab);
    return await page.evaluate(async({legacy,settle})=>{
      const atlas=document.querySelector('#v-atlas').shadowRoot;
      document.documentElement.style.fontSize='20px';
      document.querySelector(legacy?'#openAtlas':'.primary-nav [data-tab=great]').click();
      if(settle)await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const start=performance.now();
      (legacy?atlas.querySelector('[data-act=start]'):document.querySelector('#treeAtlas')).click();
      const sync=performance.now();
      await atlas.querySelector('.earth-map img').decode();
      const end=performance.now();
      return {sync:sync-start,wait:end-sync,total:end-start};
    },{legacy,settle});
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch();
  try{
    console.log('Chromium',browser.version(),'median ms, n = 9');
    for(const legacy of [true,false])for(const settle of [false,true]){
      const rows=[];
      for(let i=0;i<9;i++)rows.push(await measure(browser,legacy,settle));
      const median=key=>rows.map(row=>row[key]).sort((a,b)=>a-b)[4].toFixed(1);
      console.log(legacy?'1.8':'2.0',settle?'2 frames':'immediate',
        'sync',median('sync'),'wait',median('wait'),'total',median('total'));
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
