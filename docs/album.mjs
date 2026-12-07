import {coversPhoto,familyOf,salesOpen} from './domain.mjs';
import {demoPhotoUrl} from './demo-photos.mjs';

const filters={all:'すべて',solo:'個別写真',group:'集合写真',owned:'購入済み',unpaid:'未購入',pending:'入金待ち',favorite:'お気に入り',selected:'選択中'};
export function albumEntries(photos,context,owned,selected,favorites,filter){
 const pending=context.orders.filter(o=>o.status==='pending'&&familyOf(o)===context.family);
 return photos.map((photo,i)=>{
  const paid=owned.has(photo.id);
  const waiting=pending.some(o=>coversPhoto(o,photo,context.event,context.person));
  const favorite=favorites.includes(photo.id);
  const chosen=selected.has(photo.id);
  const matches={all:true,solo:photo.type==='solo',group:photo.type==='group',owned:paid,unpaid:!paid&&!waiting,pending:waiting,favorite,selected:chosen};
  const canSelect=!paid&&!waiting&&photo.type!=='bonus'&&salesOpen(context.saleEnds)&&['single','mixed'].includes(context.mode);
  return {photo,image:demoPhotoUrl(context.event,i),paid,waiting,favorite,chosen,canSelect,visible:matches[filter]};
 }).filter(item=>item.visible);
}
export function albumMarkup(items,filter){
 const cards=items.map(({photo,image,paid,waiting,favorite,chosen,canSelect})=>
  '<article class="card"><button class="art preview" data-open="'+photo.id+'" aria-label="'+photo.title+
  'を拡大"><img loading="lazy" src="'+image+'" alt=""></button><strong>'+photo.title+'</strong><small> Heart Photo撮影</small>'+
  (paid?' · 購入済み':waiting?' · 入金待ち':photo.type==='bonus'?' · セットに無料付帯':'')+
  '<button class="favorite" data-favorite="'+photo.id+'" aria-pressed="'+favorite+'" aria-label="'+photo.title+'のお気に入り">'+(favorite?'★':'☆')+'</button>'+
  (canSelect?'<label><input type="checkbox" data-photo="'+photo.id+'" '+(chosen?'checked':'')+'>選ぶ</label>':'')+'</article>').join('');
 return '<label>写真の絞り込み<select id="album-filter">'+Object.entries(filters).map(([id,label])=>'<option value="'+id+'" '+(filter===id?'selected':'')+'>'+label+'</option>').join('')+'</select></label><p>'+items.length+'枚を表示</p><div class="gallery">'+cards+'</div>';
}
export function openPreview(items,id){
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-label','写真プレビュー');
 let index=items.findIndex(i=>i.photo.id===id);
 if(index<0)return;
 function show(){
  const {photo,image}=items[index];
  dialog.innerHTML='<h2>'+photo.title+'</h2><p>Heart Photo撮影</p><div class="art enlarged"><img src="'+image+
    '" alt=""><small>Heart Photo</small></div><p>'+(index+1)+' / '+items.length+'</p><button data-move="-1" '+
    (index===0?'disabled':'')+'>前へ</button> <button data-move="1" '+(index===items.length-1?'disabled':'')+'>次へ</button> <button data-close>閉じる</button>';
 }
 function move(step){index=Math.max(0,Math.min(items.length-1,index+step));show();dialog.querySelector('[data-close]').focus();}
 dialog.onclick=e=>{if(e.target.hasAttribute('data-close'))dialog.close();else if(e.target.dataset.move)move(+e.target.dataset.move);};
 dialog.onkeydown=e=>{if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1);};
 let start;
 dialog.ontouchstart=e=>{start=e.changedTouches[0].clientX;};
 dialog.ontouchend=e=>{const delta=e.changedTouches[0].clientX-start;if(Math.abs(delta)>50)move(delta<0?1:-1);};
 dialog.onclose=()=>dialog.remove();
 document.body.append(dialog);show();dialog.showModal();
}
