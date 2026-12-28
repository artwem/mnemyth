'use strict';
// Номера разделов без заданий и номера файлов в проверенных изданиях.
// Остальные названия и координаты уже есть в банке.
function chapterList(book){
  const sections={
    m:{2:4,20:7,57:11,65:13,75:15,91:17,97:18,106:19,112:19,115:19,121:21,134:23,155:25,165:26,176:30,182:33,183:34},
    h:{4:6,12:9,17:11,34:14,40:16,45:18,46:19,65:24,70:26,76:28,79:29,100:35,104:35,112:35,116:36,119:39,120:40},
    t:{2:2,3:2,4:2,8:4,35:11,67:15,74:18,77:20,81:24,82:25},
    k:{3:4,4:5,23:10,54:16,114:28,134:33,139:34,147:37}
  };
  const names=new Map(Object.values(DATA.sourceLocations).filter(r=>r.b===book).map(r=>[r.anchor,r.c]));
  const rows=new Map();
  for(const [b,file,anchor,title] of Object.values(chapters)){
    if(b!==book)continue;
    // У Куна продолжение главы о Геракле идёт перед id40 без своего якоря.
    const order=anchor?Number(anchor.slice(2)):39.5;
    rows.set(order,{file,anchor,name:title});
  }
  for(const [id,file] of Object.entries(sections[book])){
    const anchor='id'+id;
    rows.set(+id,{file:'ch1-'+file+'.xhtml',anchor,name:names.get(anchor)||'Раздел '+id});
  }
  return [...rows].sort(([a],[b])=>a-b).map(([,row])=>row);
}
