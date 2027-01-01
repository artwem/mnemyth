'use strict';

// Each label describes the named neighbour from this profile's perspective.
// Only these passages support the label, even if both names occur elsewhere.
window.profileHighlights=(()=>{
  const marriage='k-id9-49 m-id56-126@125 h-id102-4 t-id78-7';
  const mother='k-id6-11 m-id15-149@147 h-id106-21 t-id78-13';
  const allies='k-id26-18 m-id26-40';
  const children='k-id6-9 m-id13-128@127 h-id106-19 t-id78-21';
  const duel='k-id104-41 t-id80-10';
  const fleece='h-id118-37 t-id79-20';
  const picks={
    erechtheus:[
      ['hephaestus','отец','m-id90-32'],
      ['gaia','мать','m-id90-32'],
      ['athena','воспитательница','m-id175-73']
    ],
    erichthoniusA:[
      ['hephaestus','отец','k-id41-122@121'],
      ['gaia','мать','k-id41-122@124'],
      ['athena','воспитательница','k-id41-122@124']
    ],
    phaethon:[
      ['cycnusP','влюблённый друг','m-id96-115'],
      ['apollo','отец','m-id93-73'],
      ['clymene','мать','m-id92-3@2']
    ],
    cycnusP:[['phaethon','возлюбленный','m-id96-115']],
    mentor:[['odysseus','друг','k-id116-12']],
    nauplius:[['poseidon','отец','t-id43-133']],
    sisyphus:[['meropeP','мать','t-id78-41']],
    zeus:[
      ['hera','жена',marriage],
      ['rhea','мать',mother],
      ['cronus','отец, которого сверг Зевс','t-id78-13'],
      ['prometheus','союзник в войне с титанами',allies]
    ],
    hera:[
      ['zeus','муж',marriage],
      ['heracles','Гера преследовала его с рождения','k-id39-14'],
      ['hephaestus','сын','h-id102-4 t-id78-10'],
      ['jason','любимец Геры','h-id117-133']
    ],
    athena:[
      ['zeus','отец','k-id13-53 h-id103-10 t-id78-5'],
      ['odysseus','Афина помогала ему под Троей','k-id96-91 t-id79-70'],
      ['perseus','союзник','h-id103-10'],
      ['heracles','союзник','h-id103-10']
    ],
    achilles:[
      ['patroclus','друг','k-id99-6 t-id79-72'],
      ['hector','противник в поединке',duel],
      ['chiron','наставник','k-id82-41 t-id79-48'],
      ['peleus','отец','k-id82-41 h-id49-108 t-id79-48']
    ],
    heracles:[
      ['hera','преследовала Геракла с рождения','k-id39-14'],
      ['amphitryon','приёмный отец','k-id39-14'],
      ['zeus','отец','h-id117-24 t-id79-10'],
      ['athena','союзница','h-id103-10']
    ],
    odysseus:[
      ['penelope','жена','k-id130-40 t-id79-70'],
      ['athena','помогала Одиссею под Троей','k-id96-91 t-id79-70'],
      ['telemachus','сын','t-id79-70']
    ],
    perseus:[
      ['andromeda','спасена Персеем','h-id117-78 t-id79-25'],
      ['hermes','подсказал, как отнять глаз у грай','k-id30-19'],
      ['athena','союзница','h-id103-10'],
      ['medusa','погибла от руки Персея','h-id117-78 t-id79-25']
    ],
    theseus:[
      ['pirithous','близкий друг','h-id117-100'],
      ['minotaur','побеждён Тесеем','h-id117-100'],
      ['sinis','разбойник, которого одолел Тесей','k-id46-13 h-id117-100']
    ],
    prometheus:[
      ['zeus','союзник в войне с титанами',allies],
      ['atlas','брат','m-id26-40 h-id107-28 t-id78-29'],
      ['heracles','освободитель','h-id107-28']
    ],
    gaia:[
      ['uranus','отец детей Геи','m-id5-3 h-id105-14 t-id78-18'],
      ['cronus','сын','m-id5-3 t-id78-21'],
      ['rhea','дочь','k-id6-11 m-id5-3']
    ],
    cronus:[
      ['rhea','мать детей Кроноса',children],
      ['zeus','сверг Кроноса','h-id106-19 t-id78-13'],
      ['gaia','мать','m-id5-3 t-id78-21'],
      ['uranus','отец','k-id6-9 m-id5-3 t-id78-21']
    ],
    rhea:[
      ['cronus','отец детей Реи',children],
      ['zeus','сын',mother],
      ['gaia','мать','k-id6-11 m-id5-3']
    ],
    jason:[
      ['medea','помогла добыть золотое руно',fleece],
      ['chiron','наставник','k-id57-12 h-id117-133'],
      ['hera','покровительница','h-id117-133']
    ],
    medea:[
      ['jason','Медея помогла ему добыть золотое руно',fleece],
      ['aeetes','отец','h-id118-37'],
      ['theseus','пасынок','h-id118-37']
    ],
    atalanta:[
      ['artemis','богиня, которой служила Аталанта','h-id118-13 t-id79-7'],
      ['jason','отказал ей в походе на «Арго»','h-id118-13 t-id79-7'],
      ['meleager','хотел видеть её среди охотников на вепря','h-id118-13 t-id79-7']
    ],
    hector:[
      ['achilles','противник в поединке',duel],
      ['andromache','жена','t-id80-10'],
      ['paris','брат','t-id80-10']
    ],
    paris:[
      ['agelaus','воспитал Париса','k-id78-16 t-id80-30'],
      ['hector','брат','t-id80-30'],
      ['achilles','Парис убил его с помощью Аполлона','t-id79-48']
    ],
    patroclus:[
      ['achilles','друг','k-id99-6 t-id79-72'],
      ['peleus','воспитал Патрокла','t-id79-72'],
      ['hector','участвовал в гибели Патрокла','t-id79-72']
    ],
    agamemnon:[
      ['menelaus','брат','k-id81-35 t-id79-43'],
      ['achilles','соперник в споре из-за Брисеиды','t-id79-81'],
      ['clytemnestra','жена','t-id79-43']
    ]
  };
  // The paragraph suffix stays within the section of the indexed passage.
  function passage(key){
    const [rid,paragraph]=key.split('@');
    const ref=DATA.sourceLocations[rid];
    const p=paragraph?Number(paragraph):ref.p;
    return {...ref,rid,p,sectionP:ref.sectionP+p-ref.p};
  }
  const roles={
    zeus:[
      ['Царь богов','h-id102-5'],['Царь богов','t-id78-13'],
      ['Повелитель неба, правит людьми и богами','k-id6-18@17'],['Сын Реи','m-id15-149@147']
    ],
    hera:[
      ['Царица богов','h-id102-4'],['Царица небес, богиня брака','t-id78-7'],
      ['Покровительница брака','k-id9-49'],['Владычица неба','m-id56-126@125']
    ],
    cronus:[
      ['Царь богов, свергнутый Зевсом','h-id106-19'],['Древний царь богов','t-id78-21'],
      ['Крон, отец, проглотивший своих детей','k-id6-9'],['Владыка земли, моря и неба','m-id13-128@126']
    ],
    rhea:[
      ['Мать олимпийских богов','h-id106-21'],['Мать Зевса и Геры','t-id78-21'],
      ['Мать Зевса','k-id6-11'],['Мать Зевса','m-id15-149@147']
    ]
  };
  window.profileRoles=id=>(roles[id]||[]).map(([value,key])=>({label:'Роль',value,ref:passage(key)}));
  return (person,book,restricted)=>{
    if(restricted)return [];
    return (picks[person]||[]).flatMap(([id,label,keys])=>{
      const refs=keys.split(' ').map(passage).filter(r=>!book||r.b===book);
      return refs.length?[{id,label,refs}]:[];
    });
  };
})();
