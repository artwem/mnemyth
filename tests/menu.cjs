'use strict';
module.exports=async function openMenu(page,item){
  await page.click('#moreMenu');
  const selector=['study','library'].includes(item)?'[data-tab='+item+']':'#'+item;
  await page.click('#sections '+selector);
};
