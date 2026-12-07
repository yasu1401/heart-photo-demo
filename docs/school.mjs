import {zipParts} from './zip.mjs';
import {escapeText} from './registry.mjs';

export function schoolPermission(member,preference,sampleEvent){
 const consent=preference??(sampleEvent&&member?.id<3);
 return !!(consent&&member?.capture&&member.status==='在籍');
}
export function schoolVisible(photo,event,person,allowed){
 return photo.event===event && photo.status==='公開' && photo.people.includes(person)
  && photo.people.every(allowed);
}
export function schoolForFamily(rows,event,members,family,allowed){
 const personIds=new Set(members.filter(p=>p.family===family&&allowed(p.id)).map(p=>p.id));
 return rows.filter(photo=>photo.people.some(id=>personIds.has(id)&&schoolVisible(photo,event,id,allowed)));
}
export function schoolArchive(photos){
 return new Blob(zipParts(photos.map(photo=>({
  name:'園提供-'+photo.id+'.jpg',
  bytes:Uint8Array.from(atob(photo.image.split(',')[1]),char=>char.charCodeAt(0)),
 }))),{type:'application/zip'});
}
export function registerSchoolPhotos(state,event,photos){
 const list=state.schoolPhotos??=[];
 const images=new Set(list.filter(photo=>photo.event===event).map(photo=>photo.image));
 let added=0;
 for(const photo of photos){
  if(images.has(photo.image))continue;
  list.push({id:crypto.randomUUID(),event,title:photo.title,image:photo.image,people:[],status:'審査待ち'});
  images.add(photo.image);
  added++;
 }
 return {added,duplicates:photos.length-added};
}
export function sampleSchoolPhotos(label='園提供'){
 const canvas=document.createElement('canvas');
 canvas.width=320;canvas.height=220;
 const ctx=canvas.getContext('2d');
 return ['#195343','#65497b'].map((color,index)=>{
  ctx.fillStyle=color;ctx.fillRect(0,0,320,220);
  ctx.fillStyle='#ffffff';ctx.font='24px sans-serif';
  const text=label+' サンプル '+(index+1);
  if(label==='園提供')ctx.fillText(text,54,120);else ctx.fillText(text,16,120,288);
  return {title:label+'サンプル '+(index+1)+'.jpg',image:canvas.toDataURL('image/jpeg',0.78)};
 });
}
export async function prepareSchoolImage(file){
 if(!['image/jpeg','image/png'].includes(file.type)||file.size>10*1024*1024)throw Error('10MB以下のサンプルJPEG・PNGを選んでください。');
 const bitmap=await createImageBitmap(file);
 try{
  const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',0.78);
 }finally{bitmap.close();}
}
export function schoolPanel(rows,event,person,members,role,allowed,submitUrl='',sampleOnly=false){
 const photos=rows.filter(p=>p.event===event);
 const form=role!==4?'':submitUrl?'<p><a href="'+submitUrl+'">写真を提出する</a></p>':
  sampleOnly?'<button id="school-samples">架空画像2枚で提出を試す</button>':
  '<form id="school-submit"><label>園提供のサンプル画像（端末内保存）<input required type="file" multiple accept="image/jpeg,image/png" name="files"></label><label><span><input type="checkbox" required> 園として家庭への無償配布の審査に提出します</span></label><button>園提供写真を提出</button></form><button id="school-samples">架空画像2枚で試す</button>';
 const visible=role===0?photos.filter(p=>schoolVisible(p,event,person,allowed)):photos;
 const family=members.find(m=>m.id===person)?.family;
 const familyCount=role===0&&family!=null?schoolForFamily(photos,event,members,family,allowed).length:0;
 if(role===0&&!familyCount)return '';
 const cards=visible.map(p=>{
  const title=escapeText(p.title);
  const preview='<img loading="lazy" alt="'+title+'" src="'+p.image+'" style="max-width:100%;max-height:240px">';
  const controls=role===3?'<form data-school-review="'+p.id+'"><label>写っている全員（複数選択可）<select multiple required name="subject">'+members.map(m=>'<option value="'+m.id+'" '+(p.people.includes(m.id)?'selected':'')+'>'+escapeText(m.name)+'</option>').join('')+'</select></label><button>対象と同意を確認して公開</button></form>':'';
  return '<article class="card">'+preview+'<p>園提供 ／ '+title+'</p>'+(role===0?'<button data-school-preview="'+p.id+'">拡大</button> <button data-school-save="'+p.id+'">無料で写真を保存</button>':p.status+controls+(p.status==='公開'?'<button data-school-hide="'+p.id+'">配布を停止</button>':''))+'</article>';
 }).join('');
 return '<section><h2>園提供の写真</h2><p>園からお預かりした写真を対象のご家庭に無料でお届けします。セットの購入は任意です。</p>'+form+(familyCount?'<button id="school-zip">家族分をまとめて保存（'+familyCount+'枚）</button>':'')+
 '<div class="gallery">'+cards+'</div></section>';
}
