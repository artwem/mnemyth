'use strict';

window.atlasAddress = r=>{
  const chapter=r.file.replace('.xhtml','').replace('ch1-','').replace('ch2-','прим. № ').replace('ch2','прим.').replace('ch1','заглавие');
  return Atlas.books[r.book]+' · '+chapter+' §'+r.p+(r.end>r.p?'–'+r.end:'');
};

window.AtlasCards = ({btn,esc,pressed,integrated,art=()=>null,canRead=()=>false,library=()=>''})=>{
  const address=window.atlasAddress;
  const markers=Atlas.select().graphic('map-earth').markers;
  const kinds={
    alias:'Другое имя',summary:'Главное',landscape:'Пейзаж',state:'Сцена',
    ruler:'Правители',resident:'Жители',visitor:'Посетители',location:'Расположение',
    contains:'В составе места',rename:'Смена имени',opposition:'Противостояние',
    journey:'Путь людей',object:'Путь предмета',memory:'Воспоминание',visit:'Посещение',
    plan:'Замысел',pass:'Мимо',sight:'Издали',disputed:'Спорное положение'
  };
  function landscape(id) {
    const image=id&&art({id,view:'panorama'});
    if(image) return '<figure class="vista"><img class="landscape" data-art="'+id+'" width="'+image.size[0]+
      '" height="'+image.size[1]+'" src="assets/atlas/'+image.file+'" alt="'+esc(image.alt)+'">'+
      '<figcaption>'+esc(image.title)+' · '+esc(image.note)+'</figcaption></figure>';
    const below=['p18','p19'].includes(id);
    const relief=below?'M0 0H360V115L310 60L257 67L231 41L178 71L140 49L90 76L64 59L0 113Z':
      'M0 135L52 96L78 107L160 55L175 65L195 57L238 101L287 73L360 122V180H0Z';
    const alt=below?'Условный вид сводов подземного царства':'Условный вид гор и берега';
    const label=id?'data-art="'+esc(id)+'" role="img" aria-label="'+alt+'"':'aria-hidden="true" preserveAspectRatio="xMidYMid slice"';
    return '<svg class="landscape" '+label+' viewBox="0 0 360 180">'+
      '<defs><pattern id="hatch" width="5" height="9" patternUnits="userSpaceOnUse"><path d="M1 9L5 0" stroke="currentColor" opacity=".48"/></pattern></defs>'+
      '<circle cx="248" cy="36" r="23" fill="currentColor" opacity=".34"/>'+
      '<path d="'+relief+'" fill="url(#hatch)" stroke="currentColor"/>'+
      '<path d="M0 135Q49 113 109 142T233 143Q295 110 360 120V180H0Z" fill="var(--ink)" opacity=".8"/>'+
      '<path d="M14 164Q64 157 93 159T197 151T310 146" fill="none" stroke="var(--paper)" stroke-width="2"/></svg>';
  }
  function character(id,book) {
    const p=id&&DATA.people.find(x=>x.id===id);
    if(!p) return '';
    return integrated?btn(p.name,'character',id,'data-book="'+esc(book)+'"'):btn(p.name,'person',id);
  }
  function reference(episode,version) {
    if(!integrated||!version) return '';
    const names=version.people.map(id=>character(id,version.book)).join('');
    return '<nav>'+btn('Открыть эпизод','episode',episode.id,
      'data-book="'+esc(version.book)+'" data-version="'+esc(version.id)+'"')+'</nav>'+
      (names?'<h2>Персонажи эпизода</h2><div class="row">'+names+'</div>':'');
  }
  function refs(s,v,keys) {
    return keys.map(key=>{
      const row=v.resolve(key);
      return row?btn(key.split('|')[0]+' · '+address(row),'ref',key,pressed(s.ref===key)):'';
    }).join('');
  }
  function source(s,v) {
    const r=s.row;
    if(!s.books.includes(r.book)) return '<p>Адрес вне выбранных книг.</p>';
    const episode=DATA.episodes.find(e=>e.id===r.episode);
    const version=episode?.versions.find(x=>x.id===r.version&&x.book===r.book);
    return '<h1>'+esc(episode?.title||'Книжный адрес')+'</h1><p>'+esc(address(r))+'</p>'+
      '<p>'+esc(r.basis||r.caption)+'</p><p class="meta">'+esc([r.role,r.binding,r.version].filter(Boolean).join(' · '))+'</p>'+
      (integrated||canRead(r)?btn('Сверить в EPUB','read','','class="primary"'):'')+
      '<p role="status"></p>'+library(r)+
      (version?'<p>'+esc(version.summary)+'</p>'+reference(episode,version):'');
  }
  function extra(v,c) {
    const items=[];
    function fact(kind,text,ref) {
      if(v.resolve(ref)) items.push({kind,text,refs:[ref]});
    }
    if(c.name==='Дельфы') {
      fact('location','Храмы, оракул и стадион в Дельфах. Пелагон царствует в Фокиде.','Дельфы|m|ch1-18.xhtml|37');
      fact('state','Орест у омфала внутри храма.','Дельфы|k|ch1-33.xhtml|43');
    }
    if(c.name==='Офрис') {
      fact('state','Кронос извергает камень.','Бросок камня|m|ch1-6.xhtml|19');
      fact('state','Зевс бросает камень с горы.','Бросок камня|m|ch1-6.xhtml|20');
    }
    if(c.name==='Омфал') fact('state','Орест у омфала в Дельфах.','Дельфы|k|ch1-33.xhtml|43');
    return items;
  }
  // Ключи сцен независимы от первого вида панорамы.
  const scenes={
    'Дельфы':[['Пифон','m',10,47],['Аполлон','m',10,51],['Фемида','m',13,56],['Орест','k',33,43]],
    'Офрис':[['Тайник серпа','m',5,63],['Рея и камень','m',5,149],['Собрание','m',5,163]],
    'Парнас':[['Надежда на спасение','m',13,55],['Спуск','m',13,56],['После потопа','k',10,13]],
    'Олимп':[['Прометей','m',12,121],['Геракл','h',13,268],['Фетида','t',12,73],['Мойры','k',5,42]]
  };
  function sceneChoices(s,v,name) {
    const choices=(scenes[name]||[]).map(([label,book,chapter,p])=>{
      const key=Atlas.key(name,{book,file:'ch1-'+chapter+'.xhtml',p});
      return v.resolve(key)?btn(label,'scene',key,pressed(s.ref===key)):'';
    }).join('');
    return choices?'<h2>Сцены по книгам</h2><div class="row">'+choices+'</div>':'';
  }
  function card(s,v) {
    const c=v.card(s.name,s.sense);
    const marker=markers.find(m=>m.places.includes(s.name)&&(!m.sense||!s.sense||m.sense===s.sense));
    const pano=v.graphic(c.panorama);
    let html='<h1>'+esc(c.name)+'</h1><p class="meta">'+esc([c.type,s.sense].filter(Boolean).join(' · '))+'</p><nav>';
    if(c.plan) html+=btn('Местный план','plan',c.plan);
    if(marker||s.name==='Земля') html+=btn('На земной карте','locate','earth');
    if(['Олимп','Тартар','царство Аида'].includes(c.name)) html+=btn('На схеме мира','locate','cosmos');
    if(c.name==='царство Аида') html+=btn('Пути в царстве Аида','deep');
    if(c.routes.length||(s.books.includes('h')&&s.name==='Симплегады')||
       (s.books.includes('k')&&['Истр','Адриатическое море','Тринакрия'].includes(s.name))) html+=btn('Маршруты','routes');
    html+='</nav>';
    if(s.info&&marker) html+='<aside>'+esc([marker.modern,marker.confidence,marker.note].filter(Boolean).join(' · '))+
      '<p class="meta">'+esc(marker.source)+'</p></aside>';
    if(pano||integrated&&c.panorama) html+=landscape(c.panorama);
    if(pano) html+='<p>'+esc(pano.caption)+'</p>'+btn(address(pano),'panorama',c.panorama);
    html+=sceneChoices(s,v,c.name);
    const chosen=v.resolve(s.ref);
    if(chosen) html+='<article class="selected">'+esc(chosen.basis)+'<br>'+btn(address(chosen),'again',s.ref)+'</article>';
    const facts=[...c.facts,...extra(v,c)];
    const sections=[...new Set(['summary',...facts.map(f=>f.kind)])];
    for(const kind of sections) {
      const group=facts.filter(f=>f.kind===kind);
      if(!group.length) continue;
      html+='<h2>'+kinds[kind]+'</h2>';
      for(const f of group) {
        html+='<article>'+character(f.person,f.book)+'<p>'+esc(f.text)+'</p>'+refs(s,v,f.refs)+'</article>';
      }
    }
    const links=[...c.links];
    if(s.books.includes('k')&&['Парнас','Итака'].includes(c.name))
      links.push({kind:'memory',from:'Итака',to:'Парнас',text:'Эвриклея узнаёт шрам от давней охоты. Одиссей не возвращается на гору.',refs:['Парнас|k|ch1-31.xhtml|43']});
    if(['Дельфы','Фокида'].includes(c.name)&&s.books.includes('m'))
      links.push({kind:'location',from:'Фокида',to:'Дельфы',text:'Город находится в Фокиде.',refs:['Фокида|m|ch1-18.xhtml|37']});
    if(links.length) html+='<h2>Связи</h2>';
    for(const link of links) {
      const other=link.from===c.name?link.to:link.from;
      html+='<article><small>'+kinds[link.kind]+'</small><h3>'+esc(link.from+' → '+link.to)+'</h3><p>'+
        esc(link.text)+'</p>'+(other===c.name?'':btn(other,'place',other)) +refs(s,v,link.refs)+'</article>';
    }
    function rows(list,title) {
      return list.length?'<details><summary>'+title+' · '+list.length+'</summary>'+list.map(r=>
        '<article><small>'+esc([r.role,...r.senses,r.binding].join(' · '))+'</small><p>'+esc(r.basis)+'</p>'+
        refs(s,v,[Atlas.key(c.name,r)])+'</article>').join('')+'</details>':'';
    }
    return html+(c.mentions.length?rows(c.mentions,'Все адреса'):'<p>В выбранных книгах нет упоминаний этого места.</p>')+
      rows(c.homonyms,'Омонимы')+'<details><summary>Написания</summary>'+esc(c.forms.join(', '))+'</details>';
  }
  function stopKey(s,stop) {
    return stop.refs.includes(s.ref)?s.ref:stop.refs[0];
  }
  function stopPlace(s,v,stop) {
    const key=stopKey(s,stop);
    // Один абзац может описывать и путь по Истру, и прибытие в Адриатику.
    const ref=Atlas.key(stop.place,v.resolve(key));
    return btn(stop.place,'place',stop.place,v.resolve(ref)?'data-ref="'+esc(ref)+'"':'');
  }
  function routeDiagram(s,v,route) {
    const nodes=route.stops.map((stop,i)=>{
      if(s.hidePlans&&stop.kind==='plan') return '';
      const key=stopKey(s,stop), row=v.resolve(key);
      return btn((i+1)+' · '+stop.place+' · '+kinds[stop.kind]+' · §'+row.p,'stop',key,
        'class="'+stop.kind+'" '+pressed(stop.refs.includes(s.ref)));
    });
    return '<div class="itinerary" role="group" aria-label="Остановки по порядку">'+nodes.join('')+'</div>';
  }
  function routes(s,v) {
    const list=v.routes.map(r=>({...r,stops:[...r.stops]}));
    const voyage=list.find(r=>r.id==='odysseus-k');
    if(voyage) {
      voyage.title='От острова Эола до возвращения на Итаку';
      voyage.stops.push(
        {place:'Тринакрия',kind:'visit',text:'После прохода мимо Скиллы корабль подходит к острову. За островом его губит буря.',refs:['Тринакрия|k|ch1-30.xhtml|82','Тринакрия|k|ch1-30.xhtml|95']},
        {place:'Итака',kind:'visit',text:'Позднее феаки оставляют спящего Одиссея на берегу.',refs:['Итака|k|ch1-30.xhtml|101']});
    }
    if(s.books.includes('h')) list.push({title:'Арго · Симплегады',book:'h',stops:[
      {place:'Симплегады',kind:'plan',text:'Нестор предлагает обход по суше.',refs:['Симплегады|h|ch1-21.xhtml|256']},
      {place:'Симплегады',kind:'pass',text:'После прохода «Арго» скалы больше не сходятся.',refs:['Симплегады|h|ch1-21.xhtml|316']}
    ]});
    if(s.books.includes('k')) list.push({title:'Арго · Обратный путь',book:'k',stops:[
      {place:'Истр',kind:'plan',text:'Намечен выход в Адриатику.',refs:['Истр|k|ch1-18.xhtml|6']},
      {place:'Адриатическое море',kind:'pass',text:'Выход через рукав Истра по рассказу Куна.',refs:['Истр|k|ch1-18.xhtml|12']},
      ...(s.info?[{place:'Истр',kind:'disputed',text:'Рукав Дуная до Адриатики мнимый.',refs:['Истр|k|ch2.xhtml|381']}]:[])
    ]});
    return '<h1>Пути</h1>'+btn(s.hidePlans?'Показать замыслы':'Скрыть замыслы','plans')+
      (list.length?'':'<p>Для этой книги маршруты ещё не размечены.</p>')+
      list.map(r=>'<h2>'+esc(r.title)+'</h2><p class="meta">'+Atlas.books[r.book]+'</p>'+routeDiagram(s,v,r)+
        r.stops.map((stop,i)=>s.hidePlans&&stop.kind==='plan'?'':'<article class="route '+stop.kind+'"><small>'+
        (i+1)+' · '+kinds[stop.kind]+'</small><p>'+stopPlace(s,v,stop)+'</p>'+
        esc(stop.text)+'<br>'+refs(s,v,stop.refs)+'</article>').join('')).join('');
  }
  return {landscape,card,routes,source,address};
};
