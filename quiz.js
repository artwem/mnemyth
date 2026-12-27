// Задания, которые строятся из справочника для выбранной книги.
function quizPool(){
    const pool=[];
    for(const o of L){
      const name=o.name.split(' (')[0];
      if(o.roman&&!o.roman.includes('(')&&!o.roman.split(', ').includes(name)){
        pool.push({category:'roman',id:o.id,answer:o.name,
          question:'Кому соответствует римское имя «'+o.roman.split(',')[0]+'»?',
          title:o.name+' и '+o.roman.split(',')[0],
          fact:o.name+' — '+o.role+'. В римской традиции встречается соответствие «'+o.roman+'».'});
      }
      if(o.fryCheck==='parents'&&o.parents.length===2){
        const answer=names(o.parents);
        pool.push({category:'family',id:o.id,answer,
          question:o.name+'. Кто родители по основной версии '+(bookScope?'в книге «'+B[bookScope]+'»':'справочника')+'?',
          title:'Семья · '+o.name,
          fact:o.name+' — '+o.role+'. Родители — '+answer+'.'+(o.alt.length?' Варианты происхождения есть в карточке.':''),
          exclude:o.alt.map(a=>names(a.parents))});
      }
    }
    return pool;
  }
