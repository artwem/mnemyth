// Задания, которые строятся из справочника для выбранной книги.
const referenceLevels={
  roman:{
    1:new Set('aphrodite hera hades poseidon zeus athena artemis hermes dionysus ares hephaestus eros2 heracles odysseus'.split(' ')),
    3:new Set('uranus phobos deimos aether hemera oneiroi apate geras clotho lachesis atropos boreas zephyrus notus eurus eosphorus peitho eirene hedone'.split(' '))
  },
  family:{
    1:new Set('hestia demeter hera hades poseidon zeus apollo artemis hermes persephone heracles achilles telemachus'.split(' ')),
    3:new Set('electraP meropeP sterope taygete endeis phocus nicippe chalciope argusA schoeneus melicertes deucalionC acamas chrysippus cleopatraT assaracus polydorusT deliad cychreus callirhoeT idmon corythus eurysaces polydoraP promachus laonome eryx asacus eurymedonG crommyonian alcion thessalus phrixidae eurytusM cteatus nicostratus eurypylus myceneIo'.split(' '))
  }
};
function referenceLevel(category,id){
  const levels=referenceLevels[category];
  return levels[1].has(id)?1:levels[3].has(id)?3:2;
}
function quizPool(people=L,book=bookScope,personNames=names){
    const pool=[];
    for(const o of people){
      const name=o.name.split(' (')[0];
      if(o.roman&&!o.roman.includes('(')&&!o.roman.split(', ').includes(name)){
        pool.push({category:'roman',id:o.id,level:referenceLevel('roman',o.id),answer:o.name,
          question:'Кому соответствует римское имя «'+o.roman.split(',')[0]+'»?',
          title:o.name+' и '+o.roman.split(',')[0],
          fact:o.name+' — '+o.role+'. В римской традиции встречается соответствие «'+o.roman+'».'});
      }
      if(o.fryCheck==='parents'&&o.parents.length===2){
        const answer=personNames(o.parents);
        pool.push({category:'family',id:o.id,level:referenceLevel('family',o.id),answer,
          question:o.name+'. Кто родители по основной версии '+(book?'в книге «'+B[book]+'»':'справочника')+'?',
          title:'Семья · '+o.name,
          fact:o.name+' — '+o.role+'. Родители — '+answer+'.'+(o.alt.length?' Варианты происхождения есть в карточке.':''),
          exclude:o.alt.map(a=>personNames(a.parents))});
      }
    }
    return pool;
  }
