'use strict';

const $ = selector => document.querySelector(selector);
const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const money = n => new Intl.NumberFormat('ru-RU').format(n).replace(/(\d)(?=\d{3}$)/,'$1 ')+' ₽';
const sizes = ['Средняя','Большая'];
const products = new Map();
const keyOf = (cat, index, size) => [cat.id, index, size].join('-');
const basket = new Map();
const storageKey = 'artur.basket.1';
let size = 0;

function updateHours(){
  const hour = Number(new Intl.DateTimeFormat('ru',{timeZone:'Europe/Moscow',hour:'2-digit',hourCycle:'h23'}).format(new Date()).match(/\d+/)[0]);
  const open = hour >= 10 && hour < 21;
  $('.status').textContent = open ? 'Открыто до 21:00' : 'Закрыто до 10:00';
  $('.status').classList.toggle('open',open);
}
updateHours();
setInterval(updateHours, 30000);
function showLinks(open){
  $('#links').classList.toggle('visible',open);
  $('#toggle').setAttribute('aria-expanded',open);
  $('#toggle').innerHTML = icon(open?'x':'bars');
}
document.addEventListener('click',e=>{
  if(e.target.closest('#toggle')) showLinks(!$('#links').classList.contains('visible'));
  else if($('#links').classList.contains('visible')) showLinks(false);
});
document.addEventListener('keydown',e=>{ if(e.key==='Escape') showLinks(false) });

const rail = $('.categories');
rail.innerHTML = menu.map(cat => '<a class="category '+cat.img+'" href="#'+cat.id+'"><img src="img/'+(cat.img==='sauces'?'grill':cat.img)+'.jpg" alt="">'+cat.label+'</a>').join('');
function railState(){
  $('#prev').disabled = rail.scrollLeft <= 2;
  $('#more').disabled = rail.scrollLeft+rail.clientWidth >= rail.scrollWidth-2;
}
function flip(direction){
  const step = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
  rail.scrollBy({left: direction * Math.floor((rail.clientWidth+16)/step) * step,behavior: matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
$('#prev').onclick = ()=> flip(-1);
$('#more').onclick = ()=> flip(1);
rail.addEventListener('scroll',railState,{passive:true});
new ResizeObserver(railState).observe(rail);
rail.onclick = e=>{
  if(e.target.closest('a') && $('#query').value){
    $('#query').value='';
    renderMenu();
  }
};
function updateBack(){
  $('#back').hidden = rail.getBoundingClientRect().bottom > 0 || $('footer').getBoundingClientRect().top < innerHeight-40;
}
addEventListener('scroll',updateBack,{passive:true});
addEventListener('resize',updateBack);

function titleFor(cat,item){
  if(cat.id==='mangal') return item.name+' · '+item.group;
  if(cat.id==='fry' && item.name==='По-деревенски') return 'Картофель по-деревенски';
  if(cat.id==='salad') return 'Летний салат';
  return item.name;
}
function fullName(cat,item,i){
  const title=titleFor(cat,item);
  const base=['shaurma','pita','hotdog','lyulya','karski','ugli'].includes(cat.id) ? cat.label+' · '+title : title;
  if(item.prices.length>1) return base+' · '+sizes[i].toLowerCase();
  if(cat.id==='mangal') return 'Мангал · '+title+' · 250 г';
  return base+(item.group?' · '+item.group.toLowerCase():'');
}
for(const cat of menu) cat.items.forEach((item,index)=>{
  item.prices.forEach((price,i)=>products.set(keyOf(cat,index,i),{name:fullName(cat,item,i),price}));
});
try{
  for(const [key,n] of JSON.parse(localStorage.getItem(storageKey)||'[]')){
    if(products.has(key) && Number.isInteger(n) && n>0 && n<=99) basket.set(key,n);
  }
}catch{}
function stepper(key){
  const n=basket.get(key)||0;
  const name=products.get(key).name;
  return '<div class="stepper" data-key="'+key+'">'+
    (n?'<button data-delta="-1" aria-label="Уменьшить — '+name+'">'+icon('minus')+'</button><span>'+n+'</span>':'')+
    '<button data-delta="1" aria-label="Добавить — '+name+'" '+(n>=99?'disabled':'')+'>'+icon('plus')+'</button></div>';
}
const norm = str => str.toLowerCase().replaceAll('ё','е').replace(/[^а-яa-z0-9]+/g,' ').trim();
function renderMenu(){
  const terms=norm($('#query').value).split(' ');
  const matches = text => terms.every(word=>norm(text).includes(word));
  let html='';
  for(const cat of menu){
    let rows='',hasSizes=false;
    cat.items.forEach((item,index)=>{
      const multi=item.prices.length>1;
      const key=keyOf(cat,index,multi?size:0);
      if(!matches([cat.title,cat.id==='mangal'?'шашлык':'',products.get(key).name,item.contents?.flat().join(' ')].join(' '))) return;
      hasSizes ||= multi;
      const note=item.people || (cat.id==='shaurma'?item.group||sizes[size]:'');
      const line='<div class="line"><div class="dish">'+titleFor(cat,item)+(note?'<small>'+note+'</small>':'')+'</div><span class="price">'+money(products.get(key).price)+'</span>'+stepper(key)+'</div>';
      rows+=item.contents?'<article class="set">'+line+'<ul>'+item.contents.map(([name,qty])=>'<li><span>'+name+'</span><span>'+qty+'</span></li>').join('')+'</ul></article>':line;
    });
    const extra=cat.extras && matches(cat.title+' добавки к шаурме и питам '+cat.extras.join(' '));
    if(!rows && !extra) continue;
    const variant=hasSizes?'<div role="group" aria-label="Размер шаурмы" class="sizes">'+sizes.map((label,i)=>'<button data-size="'+i+'" aria-pressed="'+(i===size)+'">'+label+'</button>').join('')+'</div>':'';
    html+='<section class="group" id="'+cat.id+'"><div class="group-title"><h3>'+cat.title+'</h3>'+(cat.id==='mangal'?'<span>Порция 250 г</span>':'')+variant+'</div>'+
      (rows?'<div class="items '+(cat.id==='sets'?'set-grid':'')+'">'+rows+'</div>':'')+
      (extra?'<p class="addons"><strong>Добавки к шаурме и питам</strong>'+cat.extras.join(' · ')+'. Стоимость уточните при звонке.</p>':'')+'</section>';
  }
  $('#results').innerHTML=html||'<div class="no-results"><h3>Блюд не найдено</h3><button class="text-btn" id="reset">Показать всё меню</button></div>';
  updateBack();
}
$('#query').oninput=renderMenu;
$('#results').onclick = e=>{
  const button=e.target.closest('[data-size]');
  if(button){
    size=Number(button.dataset.size);
    renderMenu();
    $('[data-size="'+size+'"]').focus({preventScroll:true});
  }
  if(e.target.closest('#reset')){
    $('#query').value='';
    renderMenu();
    $('#query').focus();
  }
};
function getOrder(){
  const lines=Array.from(basket,([key,n])=>({key,n,...products.get(key)}));
  const total=lines.reduce((sum,p)=>sum+p.price*p.n,0);
  return {lines,total};
}
function renderCart(){
  const {lines,total}=getOrder();
  const amount=lines.reduce((sum,p)=>sum+p.n,0);
  $('#count').textContent=amount;
  $('.cart-button').setAttribute('aria-label','Корзина, количество блюд '+amount);
  $('#basket').innerHTML=lines.map(p=>'<div class="cart-item"><strong>'+p.name+'</strong><div class="sum">'+stepper(p.key)+'<span>'+money(p.price*p.n)+'</span></div></div>').join('')||
    '<p>Здесь появятся выбранные блюда. Нажмите «+» рядом с ценой в меню.</p><a class="btn primary close" href="#menu">Смотреть меню</a>';
  $('#checkout').hidden=!amount;
  $('#total').textContent=money(total);
  $('#shipping').textContent=total>=1500?'Бесплатная доставка в ЖК Кошелев':'До бесплатной доставки в ЖК Кошелев ещё '+money(1500-total);
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-delta]');
  if(!button) return;
  const context=button.closest('dialog')||$('#results');
  const key=button.closest('.stepper').dataset.key;
  const n=(basket.get(key)||0)+Number(button.dataset.delta);
  if(n>0) basket.set(key,n);
  else basket.delete(key);
  try{localStorage.setItem(storageKey,JSON.stringify([...basket]))}catch{}
  const selector='[data-key="'+key+'"]';
  const step=$('#results '+selector);
  if(step) step.outerHTML=stepper(key);
  renderCart();
  const next=context.querySelector(selector+' [data-delta="'+button.dataset.delta+'"]:enabled')||context.querySelector(selector+' button:enabled')||context.querySelector('.close');
  next?.focus({preventScroll:true});
});
for(const btn of document.querySelectorAll('[data-open]')){
  btn.onclick=()=>$('#'+btn.dataset.open).showModal();
}
for(const dialog of document.querySelectorAll('dialog')){
  dialog.addEventListener('click',e=>{
    if(e.target===dialog||e.target.closest('.close')) dialog.close();
  });
}
let hideNotice;
function notice(message){
  const el=$('#feedback');
  ($('dialog[open]')||document.body).append(el);
  el.textContent=message;
  clearTimeout(hideNotice);
  hideNotice=setTimeout(()=>el.textContent='',2100);
}
async function copy(text,ok){
  try{await navigator.clipboard.writeText(text);notice(ok)}
  catch{window.prompt('Выделите и скопируйте текст',text)}
}
$('#copyPhone').onclick=()=>copy('+7 920 882-78-75','Номер скопирован');
$('#copyOrder').onclick=()=>{
  const {lines,total}=getOrder();
  copy(lines.map(p=>p.name+' × '+p.n+' — '+money(p.price*p.n)).join('\n')+'\nСумма блюд — '+money(total),'Заказ скопирован');
};
const url=location.href.split('#')[0].split('?')[0];
if(location.protocol==='file:'){
  $('#social').textContent='Поделиться ссылкой можно после размещения сайта в интернете.';
  document.querySelectorAll('.copyLink').forEach(button=>button.hidden=true);
}else{
  const title='Меню «Шаурма у Артура», Калуга';
  const link=encodeURIComponent(url);
  $('#tg').href='https://t.me/share/url?url='+link+'&text='+encodeURIComponent(title);
  $('#vk').href='https://vk.com/share.php?url='+link+'&title='+encodeURIComponent(title);
  $('#wa').href='https://wa.me/?text='+encodeURIComponent(title+' '+url);
  document.querySelectorAll('.copyLink').forEach(button=>button.onclick=()=>copy(url,'Ссылка скопирована'));
}
renderMenu();
renderCart();
