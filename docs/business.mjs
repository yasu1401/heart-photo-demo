import {escapeText as esc} from './registry.mjs';
import {encodeCsv} from './csv.mjs';

const yen=value=>value.toLocaleString('ja-JP')+'円';
const eCategories=['交通費','機材費','人件費','決済手数料','その他'];
const marketFields=[['service','サービス名'],['topic','調査項目'],['price','販売価格'],['quality','提供画質'],['purchase','購入方法'],['face','顔検索'],['payment','決済方法'],['burden','施設の負担'],['shoot','撮影品質'],['strong','強み'],['weak','弱み'],['idea','導入候補']];
const field=(key,label,type='text',value='',required=false)=>'<label>'+label+'<input name="'+key+'" type="'+type+'" value="'+esc(value)+'" '+(type==='number'?'min="0" max="100000000"':'maxlength="300"')+' '+(required?'required':'')+'></label>';
const choices=(key,label,values,current)=>'<label>'+label+'<select name="'+key+'">'+values.map(v=>'<option '+(v===current?'selected':'')+'>'+v+'</option>').join('')+'</select></label>';
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date());
const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const text=(value,limit=300)=>String(value??'').trim().slice(0,limit);
function amount(value){
 const result=Number(value);
 if(value===''||!Number.isSafeInteger(result)||result<0||result>100000000)throw Error('金額は0〜1億円の整数で入力してください。');
 return result;
}
export function financialRows(state,event){
 const sales=[];
 for(const [i,order] of state.orders.entries()){
  if(order.event!==event||!['paid','refunded'].includes(order.status))continue;
  sales.push({date:jpDate(order.paidAt??order.created),category:'写真売上',detail:'注文 '+(i+1),value:order.amount});
  if(order.status==='refunded')sales.push({date:jpDate(order.updated),category:'返金',detail:'注文 '+(i+1),value:-order.amount});
 }
 for(const expense of state.expenses??[]){
  if(expense.event===event)sales.push({...expense,value:-expense.amount});
 }
 return sales.sort((a,b)=>b.date.localeCompare(a.date));
}
function jpDate(value){
 if(!value||!Number.isFinite(Date.parse(value)))return '';
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date(value));
}
export function businessCsv(rows){
 return encodeCsv([['日付','区分','摘要','金額（円）'],...rows.map(row=>[row.date,row.category,row.detail,row.value])]);
}
export function saveExpense(state,event,id,values){
 if(!validDate(values.date)||!eCategories.includes(values.category)||!text(values.detail))throw Error('経費の日付・区分・摘要を確認してください。');
 const list=state.expenses??=[];
 const index=id===null?list.length:list.findIndex(item=>item.id===id&&item.event===event);
 if(index<0)throw Error('対象の経費が見つかりません。');
 list[index]={id:id??crypto.randomUUID(),event,date:values.date,category:values.category,detail:text(values.detail),amount:amount(values.amount)};
}
export function saveEstimate(state,event,directory,values,id=null){
 const title=text(values.title);
 if(!title||!validDate(values.expires))throw Error('件名と有効期限を確認してください。');
 const list=state.estimates??=[];
 const index=id===null?list.length:list.findIndex(row=>row.id===id&&row.event===event&&row.status==='下書き');
 if(index<0)throw Error('下書きの見積もりが見つかりません。');
 const item=directory.events[event];
 const estimate={id:id??crypto.randomUUID(),event,title,expires:values.expires,issued:today(),
  facility:directory.facilities[item.facility].name,eventName:item.name,
  detail:text(values.detail),amount:amount(values.amount),status:'下書き'};
 list[index]=estimate;
}
export function approveEstimate(state,event,id){
 const item=(state.estimates??[]).find(row=>row.event===event&&row.id===id);
 if(!item||item.status!=='下書き')throw Error('承認待ちの見積もりが見つかりません。');
 item.status='承認済み';item.approved=today();
}
export function estimateText(item){
 return ['Heart Photo　御見積書（デモ）',item.facility+' 御中',item.eventName,item.title,item.detail,
  '発行日 '+item.issued,'有効期限 '+item.expires,'お見積金額 '+yen(item.amount),'管理番号 '+item.id].join('\n');
}
export function saveResearch(state,id,values){
 const items=state.research??=[];
 const index=id===null?items.length:items.findIndex(item=>item.id===id);
 if(index<0)throw Error('対象の調査記録が見つかりません。');
 const data=Object.fromEntries(marketFields.map(([key])=>[key,text(values[key])]));
 if(!data.service||!data.topic||!validDate(values.date)||!['確認済み','未確認','推測'].includes(values.certainty))throw Error('調査日、サービス、調査項目を確認してください。');
 if(values.checked&&!validDate(values.checked))throw Error('確認日を確認してください。');
 const source=text(values.source);
 if(source&&!/^https?:\/\//i.test(source))throw Error('公式URLは http または https で入力してください。');
 if(values.certainty==='確認済み'&&(!source||!values.checked))throw Error('確認済みには公式URLと確認日を入力してください。');
 items[index]={...data,id:id??crypto.randomUUID(),date:values.date,checked:values.checked,source,certainty:values.certainty};
}
export function businessPanel(state,event){
 const expenses=(state.expenses??[]).filter(row=>row.event===event);
 const estimates=(state.estimates??[]).filter(row=>row.event===event);
 const expenseForm=item=>'<form class="controls" data-expense="'+(item?.id??'new')+'">'+field('date','支出日','date',item?.date??today(),true)+
  choices('category','区分',eCategories,item?.category)+field('detail','摘要','text',item?.detail,true)+field('amount','金額（円）','number',item?.amount??0,true)+'<button>経費を保存</button></form>';
 const researchForm=item=>'<form class="controls" data-research="'+(item?.id??'new')+'">'+field('date','調査日','date',item?.date??today(),true)+
  marketFields.map(([key,label],i)=>field(key,label,'text',item?.[key],i<2)).join('')+field('source','公式URL','url',item?.source)+
  field('checked','確認日','date',item?.checked)+choices('certainty','情報の確度',['未確認','確認済み','推測'],item?.certainty)+'<button>調査記録を保存</button></form>';
 const rows=financialRows(state,event);
 return '<section><h2>売上・経費管理</h2><details><summary>経費を登録</summary>'+expenseForm()+'</details>'+
  expenses.map(item=>'<details><summary>'+esc(item.detail)+'　'+yen(item.amount)+'</summary>'+expenseForm(item)+'</details>').join('')+
  '<div class="controls"><label>対象年<input type="number" id="ledger-year" min="1900" max="9999"></label><label>対象年月<input type="month" id="ledger-month"></label></div><p>対象年月を優先します。両方空欄の場合は全期間です。</p><div id="ledger">'+ledgerMarkup(rows)+'</div><button id="ledger-csv">表示期間の収支CSVを保存</button></section>'+
  '<section><h2>施設向け見積もり</h2><form id="estimate" class="controls">'+field('title','件名','text','撮影お見積もり',true)+
  field('detail','提供内容')+field('expires','有効期限','date','',true)+field('amount','見積金額（円）','number',0,true)+
  '<button type="button" id="estimate-from-sim">試算の撮影受託料を反映</button><button>見積もり下書きを保存</button></form>'+
  estimates.map(item=>'<details><summary>'+esc(item.title)+' ／ '+yen(item.amount)+' ／ '+item.status+'</summary><p>'+esc(item.facility)+' ／ 有効期限 '+item.expires+'</p>'+
   (item.status==='下書き'?'<form class="controls" data-estimate-edit="'+item.id+'">'+field('title','件名','text',item.title,true)+
    field('detail','提供内容','text',item.detail)+field('expires','有効期限','date',item.expires,true)+field('amount','見積金額（円）','number',item.amount,true)+
    '<button>下書きの変更を保存</button></form><button data-estimate-approve="'+item.id+'">見積もりを承認</button>':
    '<button data-estimate-export="'+item.id+'">施設向け見積もりを保存</button>')+'</details>').join('')+'</section>'+
  '<section><h2>市場調査・改善記録</h2><details><summary>調査を登録</summary>'+researchForm()+'</details>'+
  (state.research??[]).map(item=>'<details><summary>'+esc(item.service)+' ／ '+esc(item.topic)+' ／ '+item.certainty+'</summary>'+researchForm(item)+'</details>').join('')+'</section>';
}
export function ledgerMarkup(rows){
 const net=rows.reduce((sum,row)=>sum+row.value,0);
 return '<p>差引収支 '+yen(net)+'</p>'+(rows.length?'<ul>'+rows.map(row=>'<li>'+row.date+' ／ '+row.category+' ／ '+esc(row.detail)+' ／ '+yen(row.value)+'</li>').join('')+'</ul>':'<p>対象期間の取引はありません。</p>');
}
