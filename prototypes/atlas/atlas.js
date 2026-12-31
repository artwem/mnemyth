'use strict';
const root = document.documentElement;
const stack = [];
root.classList.toggle('dark',matchMedia('(prefers-color-scheme: dark)').matches);
document.querySelector('#theme').onclick = ()=>root.classList.toggle('dark');

function library() {
  return '<label>Добавить EPUB на время просмотра<input id="books" type="file" accept=".epub" multiple></label>'+
    '<p role="status">'+(Array.from(editions.keys(),k=>Atlas.books[k]).join(' · ')||'Можно продолжить без книг.')+'</p>';
}
async function importBooks(input) {
  const status=input.parentElement.nextElementSibling;
  status.textContent='Проверяем издания…';
  const errors=await loadBooks(input.files);
  status.textContent=[...Array.from(editions.keys(),k=>Atlas.books[k]),errors].join(' ');
}
const view=createAtlas(document.querySelector('main'),{
  save:saved=>stack.push(saved),
  push:()=>{},
  back:()=>{if(stack.length)view.restore(stack.pop())},
  hasBack:()=>stack.length>0
},{
  library:row=>row&&editions.has(row.book)?'':row?library().replace('role="status"','class="meta"'):library(),
  canRead:()=>true,importBooks,excerpt
});
view.enter();
