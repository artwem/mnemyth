'use strict';

window.AtlasPlans = ({btn, esc, art = () => null}) => {

// Coordinates belong to the temporary illustrations only. Each book gets its
// own scene sheet so that switching editions cannot join two routes.
// Stop tuple: stable ID within the mode, x, y, label, description, place, version.
const planSheets = {
  'local-delphi': {
    period:'Святилище конца IV века до н. э.',
    source:'Боммелар и Ларош, план I (1988). Нумерация по буклету «Delphi · Fokida». Известен порядок ориентиров. Расстояния и интерьер храма условны.',
    overview:{
      art:`<path class="relief" d="M0 85L70 12L95 45L122 16L211 102L254 14L300 65V0H0Z"/>
        <path d="M28 178L75 79H163L184 179H162M134 179H28M70 135V100H143V135ZM81 106H132V129H81Z"/>
        <path class="water" d="M226 81Q216 126 237 155T252 230"/>
        <path class="road" d="M148 180L88 163L94 145L149 140V117"/> `,
      stops:[
        ['0',76,39,'Парнас','Святилище стоит на южном склоне. Север вверху.'],
        ['1',227,113,'Кастальский ключ','Вода у выхода из ущелья Федриад, восточнее ограды. Кассотида находится внутри ограды.'],
        ['2',146,178,'Юго-восточный вход','Отсюда начинается подъём внутри святилища.']
      ]
    },
    detail:{
      art:`<path d="M203 202H20L44 20H268L280 202H260M60 36H175V78H60ZM70 45H165V69H70ZM84 93H213M34 140H72V182H34ZM148 139H176V167H148Z"/>
        <path class="road" d="M254 218L90 175L102 107L223 97V59"/>
        <path class="relief" d="M40 118H87V134H40ZM130 177H161V196H130Z"/>`,
      stops:[
        ['0',234,194,'Вход','Священная дорога идёт между сокровищницами на запад.'],
        ['1',90,174,'Первый поворот','У сокровищницы афинян дорога поворачивает вверх.'],
        ['2',102,108,'Второй поворот','После второго поворота путь идёт вдоль подпорной стены к алтарю у восточного торца храма.'],
        ['3',222,59,'Храм Аполлона','Подъём завершается на террасе у алтаря хиосцев перед храмом.']
      ],
      extra:['4',160,149,'Омфал № 7','Объект на плане у сокровищниц. Положение камня из рассказа об Оресте неизвестно.']
    },
    story:{
      m:{
        art:'<path d="M32 127V92L80 60L128 92V127M170 127L190 91L213 110L236 71L276 127"/>',
        stops:[
          ['m0',80,119,'Оракул Аполлона','Аполлон учреждает оракул. Устройство помещения пифии неизвестно.','Дельфы','delphi-riddle-m'],
          ['m1',224,119,'Оракул Фемиды','Девкалион и Пирра спускаются с Парнаса в Дельфы. Путь по храмовой террасе не указан.','Дельфы','deucalion-flood-m']
        ]
      },
      k:{
        art:'<path d="M20 88L87 41L154 88ZM28 99H146M39 99V160M135 99V160M22 170H152"/><path class="thread" d="M84 132L199 132L229 101"/>',
        stops:[['k0',229,101,'Орест у омфала','Орест находится внутри храма Аполлона. Выноска обозначает сцену в целом.','Храм Аполлона','delphi-flight-k']]
      }
    }
  },
  'local-knossos': {
    period:'Новый дворец после перестройки около 1600 года до н. э.',
    source:'План Худа и Тейлора (1981), рис. 7a–b у Гюнкель-Машек (2024). Расположение дворов известно. Высоты проходов требуют уточнения.',
    overview:{
      art:`<path class="relief" d="M94 41H146V179H94ZM224 29H273V167H224ZM153 37H212V58H153Z"/>
        <path d="M26 56V176H93M94 60H146M94 80H146M94 100H146M94 120H146M94 140H146M94 160H146M159 68H209V177H159ZM246 29V167M224 80H273M224 134H273"/>
        <path class="road" d="M61 145V197H165M183 68V12"/>`,
      stops:[
        ['0',53,113,'Западный двор','Открыт к городу. На юго-западе дворцового крыла начинается Коридор процессий.'],
        ['1',119,63,'Западное крыло','Ряд узких кладовых между дворами. Прямого прохода здесь нет.'],
        ['2',184,117,'Центральный двор','Вытянут с севера на юг между дворцовыми крыльями.']
      ]
    },
    detail:{
      art:`<path d="M141 14H242V67H208V93M174 93V67H141ZM122 26V99H66V27ZM257 33V142H219M155 93H226V144H155ZM64 110H127V148H64Z"/>
        <path class="road" d="M191 108V37M26 115H47V183H143"/>
        <path class="thread" d="M143 183H191V143"/>
        <path d="M151 28H161V38H151ZM222 28H232V38H222ZM151 45H161V55H151ZM222 45H232V55H222Z"/>`,
      stops:[
        ['0',191,39,'Зал со столбами','Северный вход. Назначение зала как таможни предположил Эванс.'],
        ['1',191,107,'Северный проход','От Центрального двора проход спускается между портиками к залу.'],
        ['2',47,156,'Коридор процессий','От западного портика путь идёт на юг, затем поворачивает на восток.'],
        ['3',144,183,'Южные пропилеи','Пунктиром показана реконструкция Эванса, включая продолжение к Центральному двору.']
      ]
    },
    story:{
      h:{
        art:'<path class="water" d="M0 100Q29 88 60 100T120 100"/><path class="thread" d="M56 96L144 96"/><path d="M121 133V46H167V133M201 105V60H278V169H200V131H250V94H232V110"/>',
        stops:[
          ['h0',56,96,'Причал Ираклиона','Пленники идут от пристани под охраной. Точное положение причала неизвестно.','Ираклион','knossos-song-h'],
          ['h1',144,96,'Ворота Кносса','Пленники поют у города. Далее во дворце их ждут железные ворота на лестнице и камера.','Кносс','knossos-song-h'],
          ['h2',242,137,'Лабиринт','Дедал пристроил Лабиринт к дворцу. Бронзовые ворота ведут внутрь. Позже беглецы покидают дворец через боковые ворота.','Лабиринт','asterion-labyrinth-h']
        ]
      },
      k:{
        art:'<path d="M43 149V40H245V150H158V86H97V118"/><path class="thread" d="M85 148V69H198V173H253"/>',
        stops:[
          ['k0',85,148,'Дворец Дедала','Лабиринтом называют сам дворец.','Лабиринт','daedalus-nephew-k'],
          ['k1',253,173,'Нить Ариадны','Тесей выводит спутников по нити. У выхода их встречает Ариадна.','Лабиринт','labyrinth-thread-k']
        ]
      }
    }
  },
  'local-troy': {
    period:'Цитадель поздней Трои VI',
    source:'Р. Бекс, рис. 3.10.9. Планы Блегена у Милонаса и разрез Каяна, рис. 17. Контур стен упрощён. Север вверху на общем виде. Древний берег приблизителен.',
    overview:{
      art:`<path class="relief" d="M0 35Q95 74 164 30T300 19V73Q220 66 158 89T0 92Z"/>
        <path class="water" d="M0 17Q95 56 164 13T300 1"/>
        <ellipse cx="204" cy="147" rx="72" ry="49"/><ellipse cx="205" cy="146" rx="58" ry="37"/><ellipse cx="207" cy="144" rx="43" ry="28"/>`,
      stops:[
        ['0',98,71,'Древний берег','Штриховка показывает предполагаемый берег позднего бронзового века. Место высадки неизвестно.'],
        ['1',202,146,'Гиссарлык','Холм возвышается над равниной. Дата выбранного слоя не определяет время рассказа.']
      ]
    },
    detail:{
      art:`<path class="wall" d="M31 106Q48 32 118 26L161 26V14H188V34Q252 55 267 100M260 132Q250 174 172 188M140 188L101 182L85 194L64 182L73 168L41 136"/>
        <path class="relief" d="M78 83L106 61L120 79L90 103ZM98 132L150 151L140 167L86 148ZM210 93L234 101L216 139L196 122Z"/>`,
      stops:[
        ['0',264,114,'Вход VI T','Один из входов цитадели. Связь со Скейскими воротами не установлена.'],
        ['1',156,187,'Вход VI U','Вдоль стены проходит широкая полоса без домов более поздней фазы VIIa.'],
        ['2',36,120,'Вход VI V','Стена цитадели не охватывает нижний город.']
      ]
    },
    story:{
      t:{
        art:'<path class="thread" d="M36 58H119L127 87M176 136L193 166H264"/><path class="water" d="M200 0Q207 54 150 110T100 220"/>',
        stops:[
          ['t0',36,58,'Встреча с Антенором','У берега троих послов встречает Антенор.','Троя','troy-envoys-t'],
          ['t1',119,58,'Равнина Илиона','Стража ведёт послов через равнину.','Равнина Илиона','troy-envoys-t'],
          ['t2',150,110,'Скамандр','Путь прерывается у воды. Место и способ переправы неизвестны.','Скамандр','troy-envoys-t'],
          ['t3',193,166,'Скейские ворота','Через ворота послы попадают в город.','Скейские ворота','troy-envoys-t'],
          ['t4',264,166,'Приём у Приама','Первый приём во дворце. Его положение неизвестно.','Троя','troy-envoys-t']
        ]
      },
      k:{
        art:'<ellipse cx="150" cy="110" rx="102" ry="69"/><ellipse cx="150" cy="110" rx="84" ry="54"/>',
        stops:[['k0',150,110,'Народное собрание','После укрепления лагеря Менелай и Одиссей выступают перед собранием. Путь к нему не описан.','Троя','antenor-counsel-k']]
      }
    }
  }
};

// A scene without an archaeological position gets a separate callout below
// the image. Never put its button on a plausible-looking palace or entrance.
function illustratedStops(sample, layer, mode, book, info) {
  const spot = (id, description, ...ref) => {
    const {at:[point],label} = sample.spots.find(item => item.id === id);
    return [id,...point,label,description,...ref];
  };
  const points = ids => ids.map((id,i) => spot(id,...layer.stops[i].slice(4)));
  const callout = stop => [stop[0],null,null,...stop.slice(3)];
  if (book) {
    if (!sample.sceneBooks?.includes(book)) return layer.stops.map(callout);
    if (sample.id === 'local-troy') return points(['meeting','plain','river','scaean','palace']);
    return [...points(['port','city']),
      spot('palace','Путь от города продолжается во дворце.'),
      spot('iron','Железные ворота на лестнице ведут к темнице.'),
      spot('cell','Камера пленников. Бронзовые ворота Лабиринта и боковой выход на схеме не показаны.'),
      callout(layer.stops[2])];
  }
  const detail = mode === 'detail';
  switch (sample.id) {
    case 'local-knossos':
      return points(detail ? ['hall','passage','procession','propylaea'] : ['west','stores','central']);
    case 'local-troy':
      return detail ? [...points(['vi-t','vi-u','vi-v']),spot('wall','Крепостная стена поздней Трои VI.')] :
        points(['shore','p16']);
    case 'local-delphi':
      if (!detail) return points(['p04','spring','gate']);
      return [...points(['gate','treasury','altar','temple']),
        ...(info ? [callout(layer.extra)] : [])];
  }
}

function illustration(sample, mode, book, stops, stop, hidden) {
  const [width,height] = sample.size;
  const story = sample.sceneBooks?.includes(book);
  // Detail crops are in original artwork units: left, top, visible width.
  const crops = {'local-delphi':[40,245,522],'local-knossos':[48,0,410],'local-troy':[20,235,516]};
  const [left,top,span] = mode === 'detail' ? crops[sample.id] : [0,0,width];
  const bottom = story ? height : sample.sceneTop ?? height;
  const rows = bottom-top;
  // Cover crops horizontally inside the img so it never widens the page.
  const position = span===width ? 0 : 100*left/(width-span);
  const line = !hidden && (story || (!book && sample.id === 'local-delphi'));
  const detail = sample.id === 'local-troy' ? 'Цитадель поздней Трои VI. Внутри изогнутой стены широкий проход, центр оставлен пустым.' :
    'От юго-восточного входа дорога петляет между сокровищницами к террасе храма.';
  const alt = top ? detail : story ? sample.alt : sample.alt.split(' Внизу')[0];
  const note = top ? detail : story ? sample.note : sample.note.split(' Внизу')[0];
  const pins = [], callouts = [];
  if (!hidden) stops.forEach((point,i) => {
    const [,x,y] = point;
    if (x === null) callouts.push(stop(point,i,true,''));
    else pins.push(stop(point,i,true,`left:${100*(x-left)/span}%;top:${100*(y-top)/rows}%`));
  });
  return `<p class="meta">${esc(note)}</p>
  <div class="plan-drawing illustrated" data-art="${sample.id}" data-view="${book?'story-'+book:mode}" role="group" aria-label="${esc(sample.title)}">
    <div class="plan-frame" style="aspect-ratio:${span}/${rows}">
      <img src="assets/atlas/${esc(sample.file)}" alt="${esc(alt)}"
        style="top:${-100*top/rows}%;height:${100*height/rows}%;object-fit:cover;object-position:${position}% 0">
      ${line ? `<svg viewBox="${left} ${top} ${span} ${rows}" aria-hidden="true">
        <path stroke="#fff5df" stroke-width="14" d="${sample.line}"/>
        <path stroke="#45251b" stroke-width="7" ${story?'stroke-dasharray="14 8"':''} d="${sample.line}"/>
      </svg>` : ''}
      ${pins.join('')}
    </div>
    ${callouts.length ? '<div class="plan-callouts">Выноски '+callouts.join('')+'</div>' : ''}
  </div>`;
}

function plan(s, v) {
  const data = v.graphic(s.plan);
  if (!data) return '<p>План недоступен для текущего выбора.</p>';
  const sheet = planSheets[s.plan];
  const sample = art({id:s.plan});
  const mode = s.planMode?.id === s.plan ? s.planMode.mode : 'overview';
  const modes = {overview:'Общий вид', detail:'Детали', story:'Сцены'};
  const tabs = Object.entries(modes).map(([id,label]) =>
    btn(label,'plan-mode',id,`aria-pressed="${mode === id}"`)).join('');

  function draw(layer, book = '') {
    const view = book ? 'story-' + book : mode;
    const pattern = 'hatch-' + (book || mode);
    const extra = s.info && (!v.filtered || data.anchors.some(a => a.version === 'delphi-flight-k'));
    const stops = sample ? illustratedStops(sample,layer,mode,book,extra) :
      extra && layer.extra ? [...layer.stops,layer.extra] : layer.stops;
    const active = s.planStop?.id === s.plan && s.planStop.mode === mode ? s.planStop.value : '';
    const selected = stops.find(([key]) => key === active);
    function stop([key,x,y,title],i,marker,position=`left:${x/3}%;top:${y/2.2}%`) {
      const label = `${i+1}. ${title}`;
      const attrs = marker ? `aria-label="${esc(label)}" style="${position}"` : '';
      return btn(marker ? String(i+1) : label,'plan-stop',key,`aria-pressed="${key === active}" ${attrs}`);
    }
    let ref = '';
    if (selected?.[5] && book) {
      const anchor = data.anchors.find(a => a.book === book && a.place === selected[5] && a.version === selected[6]);
      if (anchor && v.resolve(Atlas.key(anchor.place,anchor))) {
        ref = btn(`Открыть · ${book} ${anchor.file.match(/-(\d+)/)[1]} §${anchor.p}`,'ref',Atlas.key(anchor.place,anchor));
      }
    }
    return `<section data-plan-book="${book}">
      ${book ? `<h3>${esc(Atlas.books[book])}</h3>` : ''}
      ${sample ? illustration(sample,mode,book,stops,stop,s.hideOverlay) : `<div class="plan-drawing" data-art="${s.plan}" data-view="${view}" role="group" aria-label="${esc(data.place)} · ${modes[mode]}" style="--hatch:url(#${pattern})">
        <svg viewBox="0 0 300 220" aria-hidden="true">
          <defs><pattern id="${pattern}" patternUnits="userSpaceOnUse" width="6" height="6">
            <path d="M0 6L6 0" stroke-width="1"/></pattern></defs>
          ${layer.art}
        </svg>
        ${stops.map((p,i) => stop(p,i,true)).join('')}
      </div>`}
      <div aria-live="polite">${selected ? `<p><strong>${esc(selected[3])}</strong> · ${esc(selected[4])}</p>${ref}` : ''}</div>
      <div class="plan-list">${stops.map((p,i) => stop(p,i,false)).join('')}</div>
    </section>`;
  }

  const scenes = mode === 'story';
  const content = scenes ? Object.entries(sheet.story)
    .filter(([book]) => data.anchors.some(a => a.book === book))
    .map(([book,layer]) => draw(layer,book)).join('') : draw(sheet[mode]);
  return `<div class="local-plan">
    <h2>${esc(data.place)} · местный план</h2>
    <div class="plan-modes" role="group" aria-label="Вид плана">${tabs}</div>
    <p>${scenes ? 'Условные сцены без масштаба. Пунктиром отмечены книжные детали.' :
      sample && (mode==='overview' || s.plan==='local-knossos') ? 'Схема без масштаба' : sheet.period + ' · схема без масштаба'}</p>
    ${!scenes && s.info ? `<p>${esc(sheet.source)}</p>` : ''}
    ${content || '<p>В выбранных книгах нет сцен для этого плана.</p>'}
    ${data.note ? '<p>'+esc(data.note)+'</p>' : ''}
    ${s.plan === 'local-troy' && mode === 'detail' ? '<p>Центр холма срезан поздней застройкой. Входы показаны условно.</p>' : ''}
  </div>`;
}

function planAction(s,action,value) {
  if (action === 'plan-mode') s.planMode = {id:s.plan,mode:value};
  else if (action === 'plan-stop') {
    const mode = s.planMode?.id === s.plan ? s.planMode.mode : 'overview';
    s.planStop = {id:s.plan,mode,value};
  } else return false;
  return true;
}

return {plan, planAction};
};
