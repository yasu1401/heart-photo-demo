export const defaultRules={single:200,group:1000,fixed:1500,discountBelow:10,discount:700,capUnit:100,cap:1500,bundleDiscount:500};
const settings=[['single','単品単価'],['group','集合セット'],['fixed','基本定額'],['discountBelow','少枚数割引の境界'],['discount','少枚数割引額'],['capUnit','比例単価'],['cap','比例上限'],['bundleDiscount','全セットの割引']];
export function validateRules(values){
 const result={};
 for(const [key] of settings){
  const value=Number(values[key]);
  if(values[key]===''||!Number.isSafeInteger(value)||value<0||value>(key==='discountBelow'?101:1000000))throw Error('料金設定の入力範囲を確認してください。');
  result[key]=value;
 }
 if(result.discount>result.fixed)throw Error('少枚数割引額は基本定額以下にしてください。');
 return result;
}
export function rulesPanel(active,draft){
 const inputs=settings.map(([key,label])=>'<label>'+label+'<input name="'+key+'" type="number" min="0" max="'+(key==='discountBelow'?101:1000000)+'" required value="'+(draft??active)[key]+'"></label>').join('');
 return '<section><h2>販売方式別の料金設定</h2><p>適用中　'+settings.map(([key,label])=>label+' '+active[key]+(key==='discountBelow'?'枚':'円')).join(' ／ ')+'</p>'+
 '<form id="price-rules" class="controls">'+inputs+'<button>料金設定の下書きを保存</button></form>'+
 (draft?'<button id="apply-price-rules">料金設定を承認して適用</button>':'')+'</section>';
}
