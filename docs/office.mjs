const labels={review:'写真の公開審査を確認',payment:'入金待ち注文を確認',shoot:'撮影日程を確認'};
export function officeTasks(s,event){
 return (s.officeTasks??[]).filter(task=>task.event===event);
}
export function addTask(s,event,kind,now=new Date()){
 if(!Object.hasOwn(labels,kind))throw Error('依頼の種類を確認してください。');
 if(officeTasks(s,event).some(t=>t.kind===kind&&t.status!=='完了'))throw Error('同じ依頼が対応中です。');
 (s.officeTasks??=[]).push({id:crypto.randomUUID(),event,kind,status:'確認待ち',created:now.toISOString()});
}
export function advanceTask(s,event,id,expected,now=new Date()){
 const task=officeTasks(s,event).find(t=>t.id===id);
 if(!task||task.status!==expected||expected==='完了')throw Error('依頼の状態を再確認してください。');
 if(expected==='確認待ち'){
  task.status='対応中';task.accepted=now.toISOString();
 }else{task.status='完了';task.completed=now.toISOString();}
}
export function officePanel(s,event){
 const rows=officeTasks(s,event);
 return '<section><h2>確認依頼</h2><form id="task" class="controls"><label>依頼内容<select name="kind">'+
 Object.entries(labels).map(([kind,label])=>'<option value="'+kind+'">'+label+'</option>').join('')+
 '</select></label><button>依頼を登録</button></form>'+
 (rows.length?rows.slice().reverse().map(t=>'<p>'+labels[t.kind]+' ／ '+t.status+' ／ 登録 '+new Date(t.created).toLocaleDateString('ja-JP')+
 (t.status==='完了'?' ／ 完了 '+new Date(t.completed).toLocaleDateString('ja-JP'):' <button data-task="'+t.id+'" data-expected="'+t.status+'">'+(t.status==='確認待ち'?'担当する':'完了を記録')+'</button>')+'</p>').join(''):'<p>この行事の依頼はありません。</p>')+'</section>';
}
