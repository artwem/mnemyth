'use strict';

// Exact names and variants (85–100) lead. A whole episode title or a
// pair of participants outranks a passing mention in someone else's note.
const searchRank=(()=>{
  function near(a,b){
    if(Math.abs(a.length-b.length)>1)return false;
    let i=0;
    while(i<a.length&&a[i]===b[i])i++;
    if(a.length!==b.length)return a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1);
    return a.slice(i+1)===b.slice(i+1)||
      a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2);
  }
  function suggest(raw,persons,keep,restricted){
    if(!/^[а-яa-z]{5,}$/.test(raw))return;
    for(const p of persons.values()){
      if(!p.names.some(name=>name.split(' ').some(word=>near(raw,word))))continue;
      keep({...p,score:72,detail:restricted?'':['Похожее имя',p.role].filter(Boolean).join(' · ')});
    }
  }
  function episode(row,terms,raw,tokens,keep,safe){
    const {title,key,participants,version}=row;
    const titleTerms=tokens(title);
    const named=t=>participants.some(p=>p.nameTerms.has(t));
    const pair=terms.length>1&&terms.every(named);
    const texts=[version.summary,...version.items.map(f=>f.title+' · '+f.fact),...version.links.map(l=>l.text)];
    let evidence='',matched=0;
    for(const text of texts){
      const vocabulary=tokens(text);
      const count=terms.filter(t=>vocabulary.has(t)).length;
      if(count>matched){matched=count;evidence=text}
      if(count===terms.length)break;
    }
    const inTitle=terms.filter(t=>titleTerms.has(t)).length;
    const names=participants.map(p=>p.title).join(' · ');
    let score=matched===terms.length?48:42;
    if(norm(title)===raw)score=98;
    else if(inTitle===terms.length)score=82;
    else if(pair){
      const leads=terms.every(t=>participants.slice(0,2).some(p=>p.nameTerms.has(t)));
      score=73+inTitle*2+matched+4/participants.length+(leads?3:0);
    }
    else if(terms.length===1)score=evidence===version.summary?66:53;
    else if(terms.some(named))score=68+matched;
    else if(evidence===version.summary&&matched===terms.length){
      // One sentence is stronger evidence than words scattered across a scene.
      const together=evidence.split(/[.!?]/).some(s=>{
        const words=tokens(s);
        return terms.every(t=>words.has(t));
      });
      score=together?57:51;
    }
    let detail=pair||!evidence?names:evidence;
    if(terms.length===1&&evidence)
      detail=evidence.split(/(?<=[.!?])\s+/).find(s=>tokens(s).has(terms[0]))||detail;
    keep({type:'episode',key,title,book:version.book,score,detail});

    // When clues span several facts of the same version, surface the
    // subject of its title or opening sentence below a direct fact match.
    if(!safe&&terms.length>1&&!terms.some(named)){
      const opening=tokens(version.summary.split(/[.!?]/,1)[0]);
      for(const p of participants){
        const subject=[...titleTerms].some(t=>p.nameTerms.has(t));
        if(subject||terms.some(t=>t.length>=3&&opening.has(t))&&[...opening].some(t=>p.nameTerms.has(t)))
          keep({...p,score:subject?53:52,book:version.book,detail:title+' · '+version.summary});
      }
    }
  }
  return {episode,suggest};
})();
