import {demoFacilityNames,events as samples} from './domain.mjs';

const initialFacilities=demoFacilityNames.slice(0,3);
const modes={tier:'段階別定額',fixed:'完全定額',single:'単品販売',mixed:'単品・セット併用',discount:'少枚数割引',capped:'枚数比例・上限制'};
export function registry(state){
 const facilities=state.facilities??initialFacilities.map((name,i)=>({name,size:[100,100,120][i]}));
 const events=state.eventRecords??samples.map(([facility,name,mode])=>({facility:initialFacilities.indexOf(facility),name,mode}));
 return {facilities,events};
}
export function escapeText(value){
 return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
export function saveRecord(state,type,id,values){
 const {facilities,events}=registry(state);
 const name=values.name.trim();
 if(!name||name.length>80)throw Error('名称は1〜80文字で入力してください。');
 const list=type==='facility'?facilities:events;
 if(id!==null && !list[id])throw Error('対象の登録が見つかりません。');
 let record;
 if(type==='facility'){
  const size=Number(values.size);
  if(!Number.isInteger(size)||size<0||size>1000000)throw Error('対象人数を確認してください。');
  record={name,size};
 }else{
  const facility=Number(values.facility);
  if(!facilities[facility]||!Object.hasOwn(modes,values.mode))throw Error('施設と販売方式を確認してください。');
  if(id!==null&&events[id].facility!==facility)throw Error('登録済み行事の所属施設は固定です。');
  record={name,facility,mode:values.mode};
 }
 if(list.some((item,i)=>i!==id&&item.name===name&&item.facility===record.facility))throw Error('同名の登録があります。');
 const key=id??list.length;
 list[key]=record;
 Object.assign(state,{facilities,eventRecords:events});
 return key;
}
function options(items,selected){
 return items.map(([value,label])=>'<option value="'+value+'" '+(value===selected?'selected':'')+'>'+escapeText(label)+'</option>').join('');
}
export function registryPanel(data,eventId){
 const event=data.events[eventId],facility=data.facilities[event.facility];
 function form(type,editing){
  const facilityForm=type==='facility', item=facilityForm?facility:event;
  const label=(facilityForm?'施設':'行事')+(editing?'を編集':'を新規登録');
  const name=editing?escapeText(item.name):'';
  const fields=facilityForm?'<label>対象人数<input name="size" type="number" required min="0" max="1000000" value="'+(editing?item.size:0)+'"></label>':
   '<label>所属施設<select name="facility" '+(editing?'disabled':'')+'>'+options(data.facilities.map((f,i)=>[i,f.name]),event.facility)+'</select></label>'+
   '<label>販売方式<select name="mode">'+options(Object.entries(modes),editing?event.mode:'tier')+'</select></label>';
  return '<details><summary>'+label+'</summary><form data-record="'+type+'" data-edit="'+editing+'" class="controls"><label>'+(facilityForm?'施設名':'行事名')+'<input name="name" maxlength="80" required value="'+name+'"></label>'+fields+'<button>'+label+'</button></form></details>';
 }
 return '<section><h2>施設・行事管理</h2>'+form('facility',false)+form('facility',true)+form('event',false)+form('event',true)+'</section>';
}
