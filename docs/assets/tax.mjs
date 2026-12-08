import {forecastIncomeTax,annualDepreciation} from './domain.mjs';
const $=s=>document.querySelector(s);
const fields=$('#tax-fields');
const assets=$('#assets');
const money=n=>n.toLocaleString('ja-JP')+'円';
const cards=rows=>rows.map(([label,n])=>'<div><small>'+label+'</small><strong>'+money(n)+'</strong></div>').join('');
const {year,owner,example,periodRequested}=$('.tax-plan').dataset;
const key='heart-tax-'+year+':'+owner+':'+example;
const period=fields.querySelector('[name=month]');
const requestedMonth=new URLSearchParams(location.search).get('month');
if ([...period.options].some(option=>option.value===requestedMonth))period.value=requestedMonth;
const initialMonth=period.value;
function values(root){
 return Object.fromEntries([...root.querySelectorAll('[name]')].filter(el=>root!==fields||!assets.contains(el)).map(el=>[el.name,['start','rate'].includes(el.name)?el.value:Number(el.value)]));
}
function fill(root,values){
 for(const el of root.querySelectorAll('[name]')) if(Object.hasOwn(values,el.name))el.value=values[el.name];
}
function add(item={}){
 const row=$('#asset-template').content.firstElementChild.cloneNode(true);
 fill(row,item);
 row.querySelector('button').onclick=()=>{row.remove();$('#draft-status').textContent='変更は未保存です。';update()};
 assets.append(row);
}
const snapshot=()=>({inputs:values(fields),items:[...assets.children].map(values)});
function update(){
 const {inputs:v,items}=snapshot();
 const {sales,expenses,camera}=period.selectedOptions[0].dataset;
 $('#actual').innerHTML=cards([['累計売上',+sales],['累計経費',+expenses],['うちカメラマン報酬',+camera]]);
 for(const el of assets.querySelectorAll('.asset-result'))el.textContent='';
 try{
  if(fields.querySelector(':invalid'))throw Error('金額は0〜999,999,999円の整数、割合は0〜100%（小数1桁まで）で入力してください。');
  if(v.exclude>+expenses)throw Error('除外額が累計経費を超えています。');
  const assetsForCalculation=items.map((item,index)=>{
   const selected=assets.children[index].querySelector('[name=rate]').selectedOptions[0];
   return {...item,rate:Number(selected.dataset.rate??selected.value)};
  });
  assetsForCalculation.forEach((item,i)=>{
   const amount=annualDepreciation(item,Number(year));
   assets.children[i].querySelector('.asset-result').textContent='今年の事業分 '+money(amount)+(item.cost&&!item.share?'（事業使用割合が0%です）':'');
  });
  const f=forecastIncomeTax({sales:+sales,expenses:+expenses},v,assetsForCalculation,Number(year));
  $('#forecast').innerHTML=cards([['年間売上',f.revenue],['運営経費（除外後）',f.running],['追加経費',v.costs],['減価償却費',f.depreciation],['自宅の事業分',f.office],['事業利益（控除前）',f.profit],['青色申告特別控除',f.blue],['合計所得',f.income],['基礎控除',f.basic],['課税所得',f.taxable],['所得税',f.tax],['復興特別所得税',f.reconstruction],['年間の所得税等',f.total],[f.due<0?'還付見込み':'源泉徴収後の納付見込み',Math.abs(f.due)]]);
  return true;
 }catch(e){$('#forecast').textContent=e.message;return false}
}
try{
 const draft=JSON.parse(localStorage.getItem(key));
 if(draft){
  fill(fields,draft.inputs);
  if(periodRequested==='true'||requestedMonth||!period.value)period.value=initialMonth;
  draft.items.forEach(add);
  $('#draft-status').textContent='このブラウザの下書きを復元し、売上・経費を再集計しました。';
 }else add();
}catch{add()}
$('#add-asset').onclick=()=>{add();update()};
fields.oninput=()=>{$('#draft-status').textContent='変更は未保存です。';update()};
$('#save-tax').onclick=()=>{
 if(!update())return;
 try{localStorage.setItem(key,JSON.stringify(snapshot()));$('#draft-status').textContent='このブラウザに保存しました。運営収支の元データは変更していません。'}
 catch{$('#draft-status').textContent='保存できませんでした。ブラウザの保存設定をご確認ください。'}
};
$('#print-tax').onclick=()=>{if(update())window.print()};
update();
