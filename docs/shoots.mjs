const staff=['A','B','C'];
export function shoot(state,event){
 return state.shoots?.[event]??{date:'',staff:staff[event%3],notes:'',status:'撮影前',minutes:0,frames:0};
}
export function saveShoot(state,event,values,manager){
 const previous=shoot(state,event);
 let changes;
 if(manager){
  const {date,staff:assigned,notes}=values;
  if(!staff.includes(assigned)||typeof notes!=='string'||notes.length>1000)throw Error('撮影指示と担当者を確認してください。');
  if(date && (!/^\d{4}-\d{2}-\d{2}$/.test(date)||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date))throw Error('撮影日を確認してください。');
  changes={date,staff:assigned,notes:notes.trim()};
 }else{
  const {status,minutes,frames}=values;
  if(!['撮影前','撮影済み','提出済み'].includes(status)||
     !Number.isInteger(minutes)||minutes<0||minutes>10080||
     !Number.isInteger(frames)||frames<0||frames>100000||
     (status==='提出済み'&&frames===0))throw Error('提出済みには1枚以上の提出枚数が必要です。作業時間と枚数も確認してください。');
  changes={status,minutes,frames};
 }
 (state.shoots??={})[event]={...previous,...changes};
}
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const choices=(list,current)=>list.map(item=>'<option '+(item===current?'selected':'')+'>'+item+'</option>').join('');
export function shootPanel(s,event,manager){
 const work=shoot(s,event);
 const inputs=manager?
 '<label>撮影日<input name="date" type="date" value="'+escape(work.date)+'"></label><label>担当者<select name="staff">'+choices(staff,work.staff)+'</select></label><label>撮影指示<textarea name="notes" maxlength="1000">'+escape(work.notes)+'</textarea></label>':
 '<label>提出状況<select name="status">'+choices(['撮影前','撮影済み','提出済み'],work.status)+'</select></label><label>作業時間（分）<input name="minutes" type="number" required min="0" max="10080" value="'+work.minutes+'"></label><label>提出枚数<input name="frames" type="number" required min="0" max="100000" value="'+work.frames+'"></label>';
 return '<section><h2>選択行事の撮影記録</h2><p>'+escape(work.date||'日程未定')+' ／ 担当 '+escape(work.staff)+' ／ '+escape(work.status)+' ／ '+work.minutes+'分・'+work.frames+'枚</p>'+
 (!manager?'<p>撮影指示　'+escape(work.notes||'未登録')+'</p>':'')+
 '<form class="controls" id="shoot">'+inputs+'<button>撮影記録を保存</button></form></section>';
}
