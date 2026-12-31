'use strict';

(() => {
  const context=$('bookContext'),book=$('book'),visibility=$('visibility');
  const policy=visibility.cloneNode(true);
  policy.id='contextVisibility';
  policy.removeAttribute('aria-label');
  $('contextPolicy').append(policy);

  function refresh(locked=visibility.options[0].disabled){
    visibility.options[0].disabled=policy.options[0].disabled=locked;
    if(locked&&visibility.value==='all')visibility.value='read';
    policy.value=visibility.value;
    const hide=!book.value&&policy.value==='all';
    if(hide&&document.activeElement===context)$('moreMenu').focus({preventScroll:true});
    context.hidden=hide;
    context.textContent=book.selectedOptions[0].text+' · '+policy.selectedOptions[0].text+' ▾';
  }
  window.refreshBookContext=refresh;
  document.addEventListener('change',event=>{
    if(event.target.matches('select'))refresh();
  });
  refresh();

  context.onclick=()=>{
    $('moreMenu').click();
    book.focus();
  };
  book.addEventListener('change',()=>sections.close());
  policy.onchange=()=>{
    sections.close();
    visibility.value=policy.value;
    visibility.dispatchEvent(new Event('change',{bubbles:true}));
    if(['cards','personal','great','parts','overview','kin'].includes(tab))show(tab);
  };
})();
