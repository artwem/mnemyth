// Each question has one answer and an independent fact for the browsing view.
function quizEntries(){
  const entries=[
    ['ariadne','Кто дал Тесею нить, чтобы он нашёл дорогу из лабиринта?','Нить Ариадны','Тесей закрепил конец нити у входа и разматывал клубок по пути. После победы над Минотавром та же нить вывела его обратно.'],
    ['daedalus','Кто построил критский лабиринт для царя Миноса?','Две выдумки одного мастера','Дедал придумал лабиринт, из которого трудно выбраться. Чтобы самому бежать с Крита, он сделал себе и сыну крылья из перьев и воска.'],
    ['icarus','Кто подлетел слишком близко к солнцу на крыльях, сделанных отцом?','Между солнцем и морем','Дедал предупредил Икара о двух опасностях. Вверху жар мог растопить воск, а у самой воды брызги утяжелили бы перья.'],
    ['athena','Кто появился на свет из головы Зевса уже в доспехах?','Мудрость в доспехах','Зевс проглотил Метиду, когда та ждала ребёнка. Позже из головы Зевса появилась вооружённая Афина.'],
    ['prometheus','Кто похитил огонь для людей и был прикован к скале?','Огонь внутри стебля','Прометей спрятал огонь в полом стебле фенхеля. Его сухая сердцевина долго тлеет, так что в ней можно переносить огонь.'],
    ['pandora','Кто открыл сосуд, из которого по свету разлетелись беды?','Что осталось на дне','В раннем греческом рассказе Пандора открывает большой сосуд, хотя привычное выражение говорит о ящике. Под крышкой остаётся надежда.'],
    ['atlas','Какой титан держал на плечах небесный свод?','Ноша Атланта','После поражения титанов Атлант получил особое наказание. Его братьев отправили в Тартар, а ему пришлось удерживать небо над землёй.'],
    ['heracles','Кто очистил Авгиевы конюшни за один день?','Две реки вместо метлы','Геракл направил через конюшни воду двух рек. Эврисфей отказался засчитать подвиг, потому что герой договорился с Авгием о плате.'],
    ['perseus','Кто отсёк голову Медузы, глядя на её отражение?','Взгляд через щит','Персей видел отражение Медузы в начищенном щите. Даже после смерти горгоны её голова сохраняла способность обращать в камень.'],
    ['pegasus','Какой крылатый конь появился при гибели Медузы?','Брат крылатого коня','Вместе с Пегасом на свет появился Хрисаор. Позже крылатый конь помог Беллерофонту одолеть Химеру.'],
    ['orpheus','Кто пытался вернуть Эвридику из мира мёртвых с помощью музыки?','Последний взгляд','Орфею разрешили увести Эвридику при одном условии. Он должен был идти впереди и не оглядываться, пока оба не выйдут на свет.'],
    ['sisyphus','Кто вечно катит в гору камень, который срывается у вершины?','Когда смерть попала в плен','Сизиф сумел заковать самого Танатоса. Пока смерть была в плену, люди перестали умирать.'],
    ['midas','Кто попросил, чтобы всё под его рукой превращалось в золото?','Ужин царя Мидаса','Мидас понял, чем обернулся его дар, за обеденным столом. Золотом становились даже еда и питьё. Избавиться от дара помогла река Пактол.'],
    ['echo','Какая нимфа могла повторять лишь последние слова собеседника?','Чужие слова','Гера лишила Эхо возможности заговорить первой. Когда нимфа встретила Нарцисса, ей пришлось ждать его слов, чтобы выразить свои чувства.'],
    ['narcissus','Кто влюбился в собственное отражение в воде?','Любовь у источника','Нарцисс пытался коснуться юноши в воде, и от каждого прикосновения отражение исчезало. На месте его гибели вырос цветок.'],
    ['arachne','Какая ткачиха вызвала Афину на состязание в мастерстве?','Узор Арахны','Арахна изобразила на ткани обманы богов. После состязания с Афиной она превратилась в паука и продолжила ткать.'],
    ['demeter','Кто искал пропавшую дочь Персефону, пока на земле перестали всходить посевы?','Земля в ожидании','Пока Деметра горевала о Персефоне, земля не давала урожая. Даже боги ощутили последствия голода, ведь люди перестали приносить им дары.'],
    ['persephone','Кто съел зёрна граната в царстве Аида и стал возвращаться туда каждый год?','Цена нескольких зёрен','Персефона отведала гранат в подземном мире. Из-за этой трапезы часть года она проводит с Аидом, а часть — с матерью Деметрой.'],
    ['hermes','Кто ещё младенцем украл коров Аполлона?','Музыка примирения','Гермес сделал лиру из панциря черепахи. Звучание так понравилось Аполлону, что лира помогла братьям помириться после кражи коров.'],
    ['hephaestus','Кто из олимпийцев выковал новые доспехи Ахилла по просьбе Фетиды?','Мир на щите','Гефест поместил на щит Ахилла целый мир. Среди изображений были два города, свадьба, жатва и хоровод.'],
    ['chiron','Какой кентавр был наставником Ахилла и Асклепия?','Учитель героев','Хирон обучал героев врачеванию и охоте. У него особая родословная среди кентавров — его родители Кронос и Филира.'],
    ['atalanta','Кого удалось обогнать, бросая на беговой дорожке золотые яблоки?','Три остановки','Аталанта соглашалась выйти замуж за того, кто обгонит её. Гиппомен по одному бросал золотые яблоки, а она теряла время, подбирая их.'],
    ['jason','Кто возглавил плавание аргонавтов за золотым руном?','Человек в одной сандалии','Ясон потерял сандалию на переправе, когда переносил через реку старуху. Под её видом скрывалась Гера. Именно человека в одной сандалии боялся царь Пелий.'],
    ['medea','Кто помог Ясону справиться с огнедышащими быками в Колхиде?','Защита от огня','Медея дала Ясону волшебное снадобье. На время испытания оно защищало его от огня и позволяло подойти к быкам.'],
    ['oedipus','Кто разгадал загадку Сфинкса у Фив?','Три возраста','Эдип узнал человека в существе, которое утром ходит на четырёх ногах, днём на двух, а вечером на трёх. Третья опора старика — посох.'],
    ['paris','Кто присудил Афродите золотое яблоко в споре трёх богинь?','Суд на горе Ида','Парис выбирал между Герой, Афиной и Афродитой. Афродита пообещала ему любовь Елены, и этот выбор стал одной из причин Троянской войны.'],
    ['cassandra','Чьим верным пророчествам о гибели Трои никто не верил?','Правда без доверия','Кассандра получила от Аполлона способность предвидеть будущее. В наказание он сделал так, что даже самым точным её словам никто не верил.'],
    ['achilles','Чьи доспехи надел Патрокл, чтобы троянцы решили, что герой вернулся в бой?','Чужие доспехи','Ахилл позволил Патроклу надеть свои доспехи и повести мирмидонян в бой. Гибель друга заставила самого Ахилла вернуться к сражению.'],
    ['hector','Кто из сыновей Приама простился с Андромахой и маленьким Астианактом у стен Трои?','Шлем отца','Маленький Астианакт испугался конского гребня на шлеме Гектора. Гектор снял шлем, чтобы взять сына на руки.'],
    ['odysseus','Кто пытался уклониться от похода, изображая безумие за плугом?','Пахарь с Итаки','Одиссей пахал землю, запрягши вместе вола и осла. Когда Паламед поставил на их пути корзину с маленьким Телемахом, Одиссей отвёл плуг в сторону.'],
    ['penelope','Чьим голосом Елена звала Одиссея из деревянного коня?','Голос у стен Трои','Елена подражала голосам жён ахейцев. Одиссей услышал голос Пенелопы, но не выдал себя и удержал своих спутников от ответа.'],
    ['phaethon','Кто уговорил отца Гелиоса дать ему на день солнечную колесницу?','Слишком близко к земле','Фаэтон не справился с конями Гелиоса. Колесница то поднималась слишком высоко, то опускалась так низко, что земля загоралась.']
  ].map(([id,question,title,fact])=>({id,question,title,fact}));
  const firstBooks={
    m:'athena prometheus pandora atlas sisyphus midas echo narcissus arachne demeter persephone hermes phaethon',
    h:'ariadne daedalus icarus heracles perseus pegasus orpheus chiron atalanta jason medea oedipus',
    t:'hephaestus paris cassandra achilles hector odysseus penelope'
  };
  for(const entry of entries){
    entry.book=Object.keys(firstBooks).find(k=>firstBooks[k].split(' ').includes(entry.id));
  }
  for(const [book,text] of Object.entries(storyBank)){
    for(const line of text.trim().split('\n')){
      const [id,question,fact]=line.split('|');
      entries.push({book,id,question,fact});
    }
  }
  return entries;
}

function quizPool(entries){
    const pool=entries.filter(item=>(!bookScope||bookScope===item.book)&&D[item.id])
      .map(item=>({...item,category:'story',answer:D[item.id].name}));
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

function createQuiz({button,el,preview}){
  const entries=quizEntries();
  function shuffle(list){
    const result=[...list];
    for(let i=result.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [result[i],result[j]]=[result[j],result[i]];
    }
    return result;
  }
  const box=$('v-study');
  const categories={story:'Сюжеты',family:'Родство',roman:'Римские имена'};
  let round=[],answers=[],facts=[],position=0,mode='quiz',category='story',scope=null,pool=[];
  function draw(list,count){
    const key='mnem-questions-'+(bookScope||'all')+'-'+category;
    let queue=[];
    try{queue=JSON.parse(localStorage.getItem(key))||[]}catch{}
    const byQuestion=new Map(list.map(item=>[item.question,item]));
    queue=Array.isArray(queue)?queue.filter(q=>byQuestion.has(q)):[];
    const chosen=[];
    while(chosen.length<count){
      if(!queue.length)queue=shuffle([...byQuestion.keys()]);
      let index=queue.findIndex(q=>!chosen.some(item=>item.id===byQuestion.get(q).id));
      if(index<0)index=queue.length-1;
      chosen.push(byQuestion.get(queue.splice(index,1)[0]));
    }
    try{localStorage.setItem(key,JSON.stringify(queue))}catch{}
    return chosen;
  }
  function start(){
    const list=pool.filter(x=>x.category===category);
    round=draw(list,Math.min(5,list.length)).map(item=>{
      const other=list.filter(x=>x.id!==item.id&&(!item.book||x.book===item.book)&&!item.exclude?.includes(x.answer));
      const choices=[...new Set(shuffle(other).map(x=>x.answer))].filter(name=>name!==item.answer);
      return {...item,options:shuffle([item.answer,...choices.slice(0,3)])};
    });
    answers=[];
    mode='quiz';
    render();
  }
  function person(item){
    return button(D[item.id].name+' · карточка →',()=>preview(item.id),'control fact-person');
  }
  function render(){
    if(scope!==bookScope){
      scope=bookScope;pool=quizPool(entries);round=[];answers=[];
      facts=shuffle(pool.filter(x=>x.category==='story'));position=0;
    }
    const quiz=mode==='quiz';
    box.innerHTML='<div class="quiz-tabs"></div><section class="mnem-panel quiz-body"></section>';
    const tabs=box.firstChild,body=box.lastChild;
    for(const [key,label] of [['quiz','Проверка знаний'],['facts','Факты']]){
      const tabButton=button(label,()=>{mode=key;render()},'control');
      tabButton.setAttribute('aria-pressed',mode===key);
      tabs.append(tabButton);
    }
    if(!quiz){
      const item=facts[position];
      const move=step=>{position=(position+step+facts.length)%facts.length;render()};
      const nav=el('div',null,'mnem-row');
      nav.append(button('← Назад',()=>move(-1)),button('Ещё факт →',()=>move(1),'control primary'));
      body.append(el('div',B[item.book]+' · '+(position+1)+' из '+facts.length,'muted'),
        el('h2',item.title||D[item.id].name),el('p',item.fact),person(item),nav);
      return;
    }
    if(!round.length)return start();
    const select=el('select');
    select.setAttribute('aria-label','Тема вопросов');
    for(const [key,label] of Object.entries(categories)){
      const size=pool.filter(x=>x.category===key).length;
      if(size)select.add(new Option(label+' · '+size,key));
    }
    select.value=category;
    select.onchange=()=>{category=select.value;start()};
    tabs.after(select);
    if(answers.length===round.length){
      const missed=round.filter((item,i)=>item.answer!==answers[i]);
      body.append(el('h2','Верно '+(round.length-missed.length)+' из '+round.length),button('Новая пятёрка',start,'control primary'));
      if(missed.length)body.append(el('h3','О чём узнать больше'));
      for(const item of missed)body.append(el('p',item.question),person(item));
      return;
    }
    const item=round[answers.length];
    const head=el('div','Вопрос '+(answers.length+1)+' из '+round.length+(item.book?' · '+B[item.book]:''),'muted');
    const choices=el('div',null,'quiz-choices');
    if(item.options.every(x=>x.length<=12))choices.classList.add('short-answers');
    const info=el('div',null,'quiz-info');
    info.setAttribute('aria-live','polite');
    body.append(head,el('h2',item.question),choices,info);
    function answer(value,restoring=false){
      if(item.answered&&!restoring)return;
      item.answered=true;
      item.choice=value;
      for(const option of choices.children){
        option.disabled=true;
        if(option.textContent===item.answer)option.classList.add('right');
        else if(value&&option.textContent===value)option.classList.add('wrong');
      }
      const result=value===item.answer?'Верно! ':value?'Правильный ответ — ':'Ответ — ';
      info.append(el('strong',result+item.answer),el('p',item.fact),person(item));
      const next=button(answers.length===round.length-1?'Показать результат':'Дальше →',()=>{
        answers.push(value);render();box.scrollIntoView({block:'start'});
      },'control primary');
      info.append(next);
      if(!restoring&&info.getBoundingClientRect().bottom>innerHeight-90)info.scrollIntoView({block:'center'});
    }
    for(const label of item.options)choices.append(button(label,()=>answer(label)));
    choices.append(button('Не знаю',()=>answer(null),'control unsure'));
    if(item.answered)answer(item.choice,true);
  }
  return render;
}
