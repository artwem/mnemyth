'use strict';
module.exports=async function openMenu(page,item){
  if(item==='study')return page.click('.primary-nav [data-tab=study]');
  await page.click('#moreMenu');
  const selector=item==='library'?'[data-tab=library]':'#'+item;
  await page.click('#sections '+selector);
};

module.exports.selectBook=async function selectBook(page,value){
  await page.click('#moreMenu');
  await page.selectOption('#sections #book',value);
  await page.waitForSelector('#sections',{state:'hidden'});
};
