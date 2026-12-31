'use strict';
function createTrainingView({el,button,note}){
  const current=r=>r.n+Number(r.result===null);
  const position=r=>current(r)+' / '+(current(r)+r.queue.length);
  function progress(r){
    const bar=el('progress',null,'round-progress');
    bar.max=current(r)+r.queue.length;
    bar.value=r.n;
    bar.setAttribute('aria-label','Ответов в раунде');
    bar.setAttribute('aria-valuetext',r.n+' из '+bar.max+' · верно '+r.score);
    return bar;
  }
  function answerText(q){
    if(q.kind==='list')return q.answers.join(', ');
    if(q.labels)return q.choices.map((v,i)=>q.labels[i]+' — '+v).join(' · ');
    if(q.kind==='order')return q.choices.join(' → ');
    return q.choices[0];
  }
  function review(parent,items){
    if(!items.length)return;
    const panel=el('details',null,'mistakes');
    panel.append(el('summary','Разбор ошибок · '+items.length));
    let shown=0;
    const more=button('Показать ещё',page);
    function page(){
      more.remove();
      const end=Math.min(items.length,shown+10);
      for(;shown<end;shown++){
        const {q,picked,corrected}=items[shown];
        const card=el('article');
        card.append(note([B[q.book],q.topic,corrected&&'Исправлено'].filter(Boolean).join(' · ')),
          el('h4',q.question));
        if(picked)card.append(el('p',picked.length?'Твой ответ · '+picked.join(' → '):'Не вспомнил'));
        card.append(el('strong','Верный ответ · '+answerText(q)));
        if(q.why)card.append(el('p',q.why));
        panel.append(card);
      }
      if(shown<items.length)panel.append(more);
    }
    panel.ontoggle=()=>{if(panel.open&&!shown)page()};
    panel.restoreCount=count=>{
      while(shown<Math.min(count,items.length))page();
    };
    parent.append(panel);
  }
  return {position,progress,review,answerText};
}
