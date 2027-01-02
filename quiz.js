// Задания, которые строятся из справочника для выбранной книги.
const referenceLevels={
  roman:{
    1:new Set('aphrodite hera hades poseidon zeus athena artemis hermes dionysus ares hephaestus eros2 heracles odysseus'.split(' ')),
    3:new Set('uranus phobos deimos aether hemera oneiroi apate geras clotho lachesis atropos boreas zephyrus notus eurus eosphorus peitho eirene hedone'.split(' '))
  },
  family:{
    1:new Set('hestia demeter hera hades poseidon zeus apollo artemis hermes persephone heracles achilles telemachus'.split(' ')),
    3:new Set('electraP meropeP endeis phocus nicippe chalciope schoeneus melicertes deucalionC acamas chrysippus assaracus deliad cychreus callirhoeT idmon corythus eurysaces polydoraP promachus laonome eryx asacus crommyonian thessalus phrixidae eurytusM nicostratus eurypylus myceneIo'.split(' '))
  }
};
function referenceLevel(category,id){
  const levels=referenceLevels[category];
  return levels[1].has(id)?1:levels[3].has(id)?3:2;
}

// Вопросы о группе заменяют повторы по каждому из её членов.
// Имена в родительном падеже заодно отличают тёзок без имени родителя.
const familySubjects={
  hypnos:'Гипноса',
  thanatos:'Танатоса',
  nemesis:'Немезиды',
  nereus:'Нерея',
  oceanus:'Океана',
  coeus:'Коя',
  crius:'Крия',
  hyperion:'Гипериона',
  iapetus:'Иапета',
  cronus:'Кроноса',
  tethys:'Тефиды',
  phoebe:'Фебы',
  theia:'Тейи',
  rhea:'Реи',
  themis:'Фемиды',
  mnemosyne:'Мнемосины',
  cyclopes:'циклопов-кузнецов',
  hecatoncheires:'сторуких великанов',
  oceanids:'океанид',
  metis:'Метиды',
  styx:'Стикс',
  atlas:'Атланта',
  prometheus:'Прометея',
  nereids:'нереид',
  hestia:'Гестии',
  demeter:'Деметры',
  hera:'Геры',
  hades:'Аида',
  poseidon:'Посейдона',
  zeus:'Зевса',
  maia:'Майи',
  semele:'Семелы',
  athena:'Афины',
  apollo:'Аполлона',
  artemis:'Артемиды',
  hermes:'Гермеса',
  dionysus:'Диониса',
  persephone:'Персефоны',
  muses:'муз',
  ares:'Ареса',
  hebe:'Гебы',
  eileithyia:'Илифии',
  hephaestus:'Гефеста',
  phobos:'Фобоса',
  harmonia:'Гармонии, жены Кадма',
  eros2:'крылатого Эрота',
  aether:'Эфира',
  hemera:'Гемеры',
  eris:'Эриды',
  charon:'Харона',
  oneiroi:'ониров',
  phorcys:'Форкия',
  ceto:'Кето',
  doris:'Дориды',
  thetis:'Фетиды',
  pleione:'Плейоны',
  pleiades:'Плеяд',
  electraP:'Электры из числа Плеяд',
  meropeP:'Меропы из числа Плеяд',
  circe:'Кирки',
  aeetes:'Ээта',
  pasiphae:'Пасифаи',
  hecate:'Гекаты',
  iris:'Ириды',
  harpies:'гарпий',
  medusa:'Медузы',
  gorgons:'горгон',
  graeae:'грай',
  pegasus:'Пегаса',
  geryon:'Гериона',
  typhon:'Тифона, противника Зевса',
  echidna:'Ехидны',
  cerberus:'Кербера',
  orthrus:'Орфруса',
  hydra:'Лернейской гидры',
  chimera:'Химеры',
  sphinx:'фиванского Сфинкса',
  nemean:'Немейского льва',
  ladon:'дракона Ладона',
  hesperides:'Гесперид',
  scylla:'Сциллы',
  charybdis:'Харибды',
  argusPan:'Аргуса Панопта',
  endeis:'Эндеиды',
  aeacus:'Эака',
  peleus:'Пелея',
  telamon:'Теламона',
  phocus:'Фока',
  chiron:'Хирона',
  philyra:'Филиры',
  io:'Ио',
  perseus:'Персея',
  heracles:'Геракла',
  iphicles:'Ификла',
  eurystheus:'Эврисфея',
  nicippe:'Никиппы',
  hyllus:'Гилла',
  hippolyta:'царицы амазонок Ипполиты',
  antiopeA:'амазонки Антиопы',
  aristaeus:'Аристея',
  glaucusS:'коринфского царя Главка',
  bellerophon:'Беллерофонта',
  sarpedonT:'ликийского героя Сарпедона',
  orpheus:'Орфея',
  linus:'певца Лина',
  jason:'Ясона',
  pelias:'Пелия',
  neleus:'Нелея',
  phrixus:'Фрикса',
  helle:'Геллы',
  goldenRam:'барана с золотым руном',
  medea:'Медеи',
  absyrtus:'Абсирта',
  chalciope:'Халкиопы',
  schoeneus:'Схенея',
  atalanta:'Аталанты',
  meleager:'Мелеагра',
  diomedes:'Диомеда',
  ino:'Ино',
  autonoe:'Автонои',
  agave:'Агавы',
  polydorus:'фиванского царя Полидора',
  melicertes:'Меликерта',
  pentheus:'Пенфея',
  labdacus:'Лабдака',
  oedipus:'Эдипа',
  antigone:'Антигоны из Фив',
  eteocles:'Этеокла',
  polynices:'Полиника',
  amphion:'Амфиона',
  zethus:'Зефа из Фив',
  minos:'Миноса I',
  rhadamanthus:'Радаманта',
  ariadne:'Ариадны',
  phaedra:'Федры',
  androgeus:'Андрогея',
  deucalionC:'критского царя Девкалиона',
  pittheus:'Питфея',
  hippolytus:'Ипполита',
  acamas:'Акаманта',
  pirithous:'Пирифоя',
  pelops:'Пелопа',
  hippodamia:'Гипподамии, жены Пелопа',
  atreus:'Атрея',
  thyestes:'Фиеста',
  chrysippus:'Хрисиппа',
  helen:'Елены Прекрасной',
  iphigenia:'Ифигении',
  dardanus:'Дардана',
  ilus:'Ила, основателя Илиона',
  assaracus:'Ассарака',
  ganymede:'Ганимеда',
  aeneas:'троянца Энея',
  hector:'Гектора',
  paris:'Париса',
  cassandra:'Кассандры',
  helenus:'Гелена',
  deiphobus:'Деифоба',
  troilus:'Троила',
  polyxena:'Поликсены',
  ascanius:'Аскания',
  astyanax:'Астианакса',
  memnon:'Мемнона',
  achilles:'Ахилла',
  patroclus:'Патрокла',
  lycomedes:'Ликомеда',
  neoptolemus:'Неоптолема',
  teucer:'Тевкра-лучника',
  ajaxL:'Аякса Малого',
  anticlea:'Антиклеи',
  odysseus:'Одиссея',
  telemachus:'Телемаха',
  palamedes:'Паламеда',
  asclepius:'Асклепия',
  thalassa:'Талассы',
  deliad:'Делиада',
  cychreus:'Кихрея',
  hymenaeus:'Гименея',
  idmon:'прорицателя Идмона',
  corythus:'Корифа',
  eurysaces:'Эврисака',
  polydoraP:'Полидоры из Фтии',
  promachus:'Промаха',
  laonome:'Лаономы',
  eryx:'Эрикса',
  asacus:'Эсака',
  achelous:'Ахелоя',
  alcyoneus:'Алкионея',
  eagle:'орла, терзавшего Прометея',
  crommyonian:'Кроммионской свиньи',
  antaeus:'Антея',
  sirens:'сирен',
  thessalus:'Фессала',
  phrixidae:'Фриксидов',
  eurytusM:'Эврита',
  meleagrids:'Мелеагрид',
  nicostratus:'Никострата',
  rhesus:'Реса',
  telephus:'Телефа',
  eurypylus:'мисийского царевича Эврипила',
  euphorbus:'Эвфорба',
  myceneIo:'Микены, сестры Ио',
  helios:'Гелиоса',selene:'Селены',eos:'Эос',moirai:'мойр',moros:'Мороса'
};
// Одни и те же имена могут обозначать разные пары в разных книгах.
const familyEditions={
  hypnos:'m',thanatos:'m',nemesis:'m',prometheus:'h',hephaestus:'t',harmonia:'h',
  eros2:'m',eris:'m',oneiroi:'m',medusa:'m',echidna:'h',hydra:'h',sphinx:'h',
  nemean:'h',ladon:'h',hesperides:'t',scylla:'h',charybdis:'h',endeis:'t',
  bellerophon:'h',orpheus:'h',linus:'h',atalanta:'h',meleager:'h',antigone:'h',
  eteocles:'h',polynices:'h',hippolytus:'h',helen:'h',troilus:'t',corythus:'t',
  eryx:'h',asacus:'t',sirens:'h',absyrtus:'h',chalciope:'h',hippodamia:'h',
  ilus:'t',assaracus:'t',ganymede:'t',patroclus:'t',ajaxL:'t',anticlea:'t'
};
const familyQuestions={
  sphinx:'К чьему потомству отнесён Сфинкс в указателе Фрая?',
  scylla:'В разделе о чьём потомстве помещена Сцилла в указателе?',
  antigone:'Кого называют родителями фиванской царевны Антигоны в указателе Фрая?',
  eteocles:'Кого называют родителями Этеокла в указателе Фрая?',
  polynices:'Кого называют родителями Полиника в указателе Фрая?',
  troilus:'Кто родители Троила в версии, где его отец — царь Трои?',
  corythus:'Кого называют родителями Корифа в указателе Фрая?',
  harmonia:'Кто родители Гармонии, жены Кадма, по указателю Фрая?',
  orpheus:'Кто родители Орфея в версии, где его отец — олимпиец?',
  linus:'Кто родители певца Лина в версии, где он сын бога музыки?',
  bellerophon:'Кто родители Беллерофонта в версии, где его отец — бог?',
  atalanta:'Кого первым называют отцом Аталанты в указателе и кто её мать?',
  meleager:'Кто родители Мелеагра в версии, где его отец — царь Калидона?',
  atlas:'Кто родители титана, который держит небесный свод?',
  persephone:'Кто родители царицы подземного мира Персефоны?',
  thetis:'Кто родители Фетиды и, следовательно, дед и бабушка Ахилла по матери?',
  pegasus:'Кто родители крылатого коня, на котором Беллерофонт сражался с Химерой?',
  heracles:'Кто родители Геракла по крови?',
  iphicles:'Кто родители Ификла, единоутробного брата Геракла?',
  phrixidae:'У какой пары родились Арг и его братья, которых вместе называют Фриксидами?',
  patroclus:'Кто родители Патрокла, которого растил Пелей?',
  telemachus:'Кто родители Телемаха, наследника Итаки?',
  teucer:'Кто родители Тевкра, брата Аякса Великого по отцу?',
  aeneas:'Кто родители Энея, который вынес отца из горящей Трои?',
  astyanax:'Кто родители Астианакса, маленького внука Приама?',
  eurytusM:'Кто родители сросшихся близнецов Эврита и Ктеата?'
};
const familyDetails={
  antigone:'В другом рассказе Фрая матерью детей Эдипа стала его вторая жена Эвригения.',
  eteocles:'Этеокл и Полиник — братья Антигоны. В другой версии их мать — Эвригения.',
  polynices:'В другой версии Эдип стал отцом только во втором браке, с Эвригенией.',
  hades:'Его братья Зевс и Посейдон получили власть над небом и морем.',
  eurytusM:'Братья известны под общим именем Молионидов.',
  agave:'Агава — сестра Семелы и тётка Диониса.',
  polydoraP:'По отцу Полидора приходится сестрой Ахиллу.',
  astyanax:'Приам приходится ему дедом по отцу.',
  thessalus:'По матери Фессал приходится внуком царю Колхиды Ээту.',
  corythus:'Мать Корифа — нимфа, с которой Парис жил до встречи с Еленой.',
  eurysaces:'По отцовской линии род Эврисака восходит к Теламону.',
  orpheus:'В указателе Фрай допускает и другого отца Орфея — Эагра.',
  linus:'Как и у его брата Орфея, другим возможным отцом назван Эагр.',
  bellerophon:'Мать героя — Эвринома. Если отец героя Посейдон, то Пегас и его всадник — братья по отцу.',
  atalanta:'В другой версии отцом охотницы назван Иасий.',
  meleager:'Отцом Мелеагра называют также Ареса.',
  sirens:'Так певицы приходятся роднёй Орфею, сыну другой музы.',
  hydra:'В указателе «Героев» гидра входит в одно семейство с Кербером.',
  iphicles:'У братьев общая мать Алкмена. Отец Геракла — Зевс.',
  teucer:'Тевкра и Аякса связывает отец Теламон.',
  phrixidae:'По матери братья приходятся племянниками Медее.',
  helen:'В «Трое» есть и рассказ о том, как Леда вырастила дочь Зевса и Немезиды.'
};
const romanGroups=[
  'boreas zephyrus notus eurus','clotho lachesis atropos','moirai erinyes charites oneiroi',
  'hypnos thanatos phobos deimos geras','heracles pollux odysseus asclepius',
  'nyx selene eos hemera','aphrodite peitho hedone hebe','zeus poseidon hades cronus uranus',
  'hestia hera demeter leto gaia','athena artemis nike eris eirene','hecate circe persephone apate',
  'helios eosphorus aether','ares hermes dionysus hephaestus eros2'
].map(ids=>ids.split(' '));
const romanFeminine=new Set('gaia nyx aphrodite selene eos leto hestia demeter hera athena artemis persephone hebe hemera eris apate clotho lachesis atropos circe hecate nike peitho eirene hedone'.split(' '));
function romanPeers(id){
  return romanGroups.find(group=>group.includes(id));
}
function familyLabel(value){
  return value.replace('Никта и Эреб','Эреб и Никта').replace('Эней (Ойней, царь Калидона)','Ойней').replace('Тифон (Титон)','Титон')
    .replace(/ \((?:(?:мать|отец|жена|сын|дочь) [^)]+|Оуран|Трос|Саламида, нимфа)\)/g,'');
}
// В старом раунде варианты могли сохраниться с полными подписями карточек.
function familyRoundLabels(round,bank){
  if(bank.get(round.key)?.category!=='family')return round;
  const labels=new Map();
  for(const item of bank.values())if(item.category==='family'){
    labels.set(item.key.slice(('family:'+item.id+':').length),item.answer);
  }
  const label=value=>labels.get(value)||value;
  return {...round,order:round.order.map(label),picked:round.picked.map(label)};
}
function quizPool(people=L,book=bookScope,personNames=names){
  const pool=[];
  for(const o of people){
    const id=o.id,roman=o.roman?.split(',')[0];
    if(romanPeers(id)&&roman){
      const question=({moirai:'Как греки называли богинь судьбы, которых римляне звали Парками?',
        erinyes:'Как греки называли богинь мести, известных в Риме как Фурии?',
        charites:'Как греки называли богинь, которым в Риме соответствовали Грации?',
        oneiroi:'Как у греков назывались духи сновидений, которым в Риме соответствовали Сомнии?',
        circe:'В латинской традиции волшебницу зовут Цирцеей. Как звучит её греческое имя?',
        odysseus:'В римских преданиях этот герой известен как Улисс. Как его звали греки?'
      })[id]||'Какому греческому имени соответствует римское имя «'+roman+'»?';
      pool.push({category:'roman',id,level:referenceLevel('roman',id),answer:o.name,
        question,title:o.name+' и '+roman,
        fact:o.name+' — '+o.role+'. '+(o.roman===roman?'Римское соответствие — ':'Римские соответствия — ')+o.roman+'.'});
    }
    // «Мифы», главы 8 (музы) и 9 (стражи подземного мира).
    const extra=book==='m'&&['sirens','hydra','cerberus'].includes(id);
    if(!familySubjects[id]||o.parents.length!==2||(!extra&&o.fryCheck!=='parents'))continue;
    // Сохраняем ключ истории с полными подписями. В вариантах убираем подсказки.
    const raw=personNames(o.parents);
    const answer=familyLabel(raw);
    const edition=book||familyEditions[id];
    const prefix=edition==='k'?'Кун. ':edition?'«'+B[edition]+'». ':'';
    const detail=book==='m'&&id==='sirens'?'У Фрая сирен породили две сестры, музы трагедии и танца.':
      book==='m'&&id==='hydra'?'В рассказе о подземном мире гидра названа порождением Земли и Тартара.':
      book==='k'&&id==='orpheus'?'У Куна отец певца — речной бог, а мать — муза.':
      book==='h'&&id==='helen'?'Леда — спартанская царица.':familyDetails[id];
    const question=book==='t'&&id==='helen'?'Кто родители Елены в версии, где её родила спартанская царица?':
      book==='t'&&id==='hippolytus'?'Какая пара указана первой среди возможных родителей Ипполита в статье о Тесее?':
      book==='k'&&id==='orpheus'?'Кто родители певца Орфея?':
      familyQuestions[id]||'Кого называют родителями '+familySubjects[id]+'?';
    const exclude=o.alt.map(a=>familyLabel(personNames(a.parents)));
    const child=id==='moros'?'Морос':id==='eurytusM'?'Эврит и Ктеат':o.name.split(' (')[0];
    const role=o.role.replace(/^(сын|дочь) [^,]+, /,'');
    pool.push({category:'family',id,level:referenceLevel('family',id),answer,
      key:'family:'+id+':'+raw,question:prefix+question,title:'Семья · '+o.name,
      fact:answer+' → '+child+(detail?'. '+detail:/^(сын|дочь) /.test(role)?'.':' ('+role+').'),exclude});
  }
  return pool;
}
