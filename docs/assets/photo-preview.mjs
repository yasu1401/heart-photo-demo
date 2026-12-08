const dialog = document.querySelector('#photo-preview');
const image = dialog.querySelector('img');
const title = dialog.querySelector('#photo-preview-title');
const counter = dialog.querySelector('#photo-preview-count');
const close = dialog.querySelector('#photo-preview-close');
const previous = dialog.querySelector('#photo-preview-prev');
const next = dialog.querySelector('#photo-preview-next');
let links = [];
let index = 0;
let trigger;

function show() {
  const photo = links[index];
  const name = photo.querySelector('img').alt;
  title.textContent = name;
  image.alt = name;
  image.src = photo.href;
  counter.textContent = (index+1)+' / '+links.length;
  previous.disabled = index===0;
  next.disabled = index===links.length-1;
}

function move(step) {
  const target = index+step;
  if (target<0||target>=links.length) return;
  index = target;
  show();
}

document.addEventListener('click',event=>{
  const link = event.target.closest('a[data-photo-preview]');
  if (!link||event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
  event.preventDefault();
  trigger = link;
  links = [...link.closest('[data-photo-gallery]').querySelectorAll('a[data-photo-preview]')].filter(photo=>!photo.closest('[data-photo-excluded]'));
  index = links.indexOf(link);
  show();
  dialog.showModal();
});

close.addEventListener('click',()=>dialog.close());
previous.addEventListener('click',()=>move(-1));
next.addEventListener('click',()=>move(1));
dialog.addEventListener('keydown',event=>{
  if (event.key==='ArrowLeft'||event.key==='ArrowRight') {
    event.preventDefault();
    move(event.key==='ArrowLeft'?-1:1);
  }
});
dialog.addEventListener('close',()=>{
  image.removeAttribute('src');
  trigger?.focus({preventScroll:true});
});


let touchStart=null;
image.addEventListener('touchstart',event=>{
  touchStart=event.touches.length===1?{x:event.touches[0].clientX,y:event.touches[0].clientY}:null;
},{passive:true});
image.addEventListener('touchcancel',()=>{ touchStart=null; });
image.addEventListener('touchend',event=>{
  const start=touchStart;
  touchStart=null;
  if (!start||event.touches.length||event.changedTouches.length!==1) return;
  const {clientX,clientY}=event.changedTouches[0];
  const delta=clientX-start.x;
  if (Math.abs(delta)>50&&Math.abs(delta)>Math.abs(clientY-start.y)*1.4) move(delta<0?1:-1);
},{passive:true});
