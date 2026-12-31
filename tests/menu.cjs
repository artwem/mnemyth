'use strict';
module.exports=async function openMenu(page,item,category){
  if(item==='study')return page.click('.primary-nav [data-tab=study]');
  await page.click('#moreMenu');
  const selector=item==='library'?'[data-tab=library]':'#'+item;
  await page.click('#sections '+selector);
  if(category)await page.click('#settingsIndex [data-page='+category+']');
};

module.exports.category=async function category(page,name){
  await page.click('#settingsBack');
  await page.click('#settingsIndex [data-page='+name+']');
};

module.exports.protection=async function protection(page,mode){
  await page.selectOption('#protectionMode',mode);
  await page.waitForFunction(mode=>{
    const control=document.querySelector('#protectionMode');
    return !control.disabled&&control.value===mode;
  },mode);
};

module.exports.selectBook=async function selectBook(page,value){
  await page.click('#moreMenu');
  await page.selectOption('#sections #book',value);
  await page.waitForSelector('#sections',{state:'hidden'});
};
