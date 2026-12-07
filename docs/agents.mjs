import {escapeText as esc} from './registry.mjs';

const fields=[['name','名称'],['role','役割'],['instruction','業務指示'],['model','モデル名（設定値）'],['data','参照データ'],['actions','操作範囲'],['condition','実行条件']];
export function saveAgent(state,id,values){
 const agents=state.agents??=[];
 const existing=agents.find(item=>item.id===id);
 if(id!==null&&!existing)throw Error('AI社員が見つかりません。');
 const settings=Object.fromEntries(fields.map(([key])=>[key,String(values[key]??'').trim().slice(0,500)]));
 const limit=Number(values.limit);
 if(!settings.name||!settings.role||values.limit===''||!Number.isInteger(limit)||limit<0||limit>1000000)throw Error('名称・役割・利用上限を確認してください。');
 const agent={id:id??crypto.randomUUID(),...settings,limit,enabled:values.enabled==='on',approval:values.approval==='on'};
 if(existing)Object.assign(existing,agent);
 else agents.push(agent);
}
export function addProposal(state,event,values){
 const agent=state.agents?.find(item=>item.id===values.agent&&item.enabled);
 const title=String(values.title??'').trim().slice(0,160);
 if(!agent||!title)throw Error('有効なAI社員と業務内容を入力してください。');
 (state.proposals??=[]).push({id:crypto.randomUUID(),event,agent:agent.id,agentName:agent.name,title,
  status:agent.approval?'承認待ち':'実行待ち',history:[{at:new Date().toISOString(),action:'登録'}]});
}
const transitions={
 '承認待ち':[['実行待ち','承認する'],['却下','却下する']],
 '実行待ち':[['実行中','模擬実行を開始']],
 '実行中':[['完了','模擬完了を記録'],['エラー','模擬エラーを記録']],
 'エラー':[['実行待ち','再実行待ちへ戻す']],
};
export function changeProposal(state,event,id,expected,next){
 const job=state.proposals?.find(item=>item.event===event&&item.id===id);
 if(!job||job.status!==expected||!transitions[expected]?.some(([value])=>value===next))throw Error('業務の状態を再確認してください。');
 if(next==='実行中'&&!state.agents?.some(agent=>agent.id===job.agent&&agent.enabled))throw Error('担当のAI社員が無効です。');
 job.status=next;job.history.push({at:new Date().toISOString(),action:next});
}
export function agentPanel(state,event){
 const agents=state.agents??[], enabled=agents.filter(item=>item.enabled);
 const form=agent=>'<form data-agent="'+(agent?.id??'new')+'" class="controls">'+fields.map(([key,label])=>
  '<label>'+label+'<input name="'+key+'" maxlength="500" '+(['name','role'].includes(key)?'required':'')+' value="'+esc(agent?.[key]??'')+'"></label>').join('')+
  '<label>利用上限（円）<input name="limit" type="number" min="0" max="1000000" required value="'+(agent?.limit??0)+'"></label>'+
  '<label><span><input type="checkbox" name="approval" '+(agent?.approval??true?'checked':'')+'> 実行前の承認を要求</span></label>'+
  '<label><span><input type="checkbox" name="enabled" '+(agent?.enabled??true?'checked':'')+'> 有効</span></label><button>AI社員を保存</button></form>';
 const jobs=(state.proposals??[]).filter(item=>item.event===event);
 return '<section><h2>AI社員管理</h2><details><summary>AI社員を追加</summary>'+form()+'</details>'+
 agents.map(item=>'<details><summary>'+esc(item.name)+' ／ '+(item.enabled?'有効':'無効')+'</summary>'+form(item)+'</details>').join('')+'</section>'+
 '<section><h2>業務の承認と模擬実行</h2>'+
 (enabled.length?'<form id="proposal" class="controls"><label>担当AI社員<select name="agent">'+enabled.map(agent=>'<option value="'+agent.id+'">'+esc(agent.name)+'</option>').join('')+'</select></label><label>業務内容<input required maxlength="160" name="title"></label><button>業務を登録</button></form>':'<p>業務を登録するには担当のAI社員を有効にしてください。</p>')+
 '<p>模擬実行のAPI利用料 0円。作業時間削減は未計測。</p>'+
 jobs.slice().reverse().map(job=>'<details><summary>'+esc(job.title)+' ／ '+esc(job.agentName)+' ／ '+job.status+'</summary><ul>'+
 job.history.map(item=>'<li>'+new Date(item.at).toLocaleString('ja-JP')+' ／ '+item.action+'</li>').join('')+'</ul>'+
 (transitions[job.status]??[]).map(([value,label])=>'<button data-job="'+job.id+'" data-from="'+job.status+'" data-next="'+value+'">'+label+'</button>').join(' ')+'</details>').join('')+'</section>';
}
