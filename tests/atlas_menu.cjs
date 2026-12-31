'use strict';
module.exports=async function menu(root){
  const summary=root.locator('.map-menu:not([open]) summary');
  if(await summary.count())await summary.click();
};
