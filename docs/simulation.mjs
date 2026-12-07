import {compareScenarios} from './domain.mjs';

const fields = [
 ['people','対象人数',1000000], ['rate','標準購入率（％）',100],
 ['price','購入者あたり売上（円）',1000000], ['contract','撮影受託料（円）',1000000],
 ['fixed','固定費（円）',1000000], ['variable','購入者別経費（円）',1000000],
 ['fee','決済手数料（％）',100], ['target','目標利益（円）',1000000],
];
const yen=amount=>amount.toLocaleString('ja-JP')+'円';

export function simulationMarkup(defaults, snapshots){
 const inputs=fields.map(([key,label,max])=>
  '<label>'+label+'<input name="'+key+'" type="number" min="0" max="'+max+'" required value="'+defaults[key]+'"></label>'
 ).join('');
 return '<section><h2>損益シミュレーター</h2><p>初期価格は対象者の公開済み商品から算出します。低位・高位ケースは標準購入率の前後20ポイントです。</p>'+
  '<form id="sim"><div class="controls">'+inputs+
  '<button value="calculate">比較する</button><button value="save">新規試算として保存</button></div></form>'+
  '<div id="result" aria-live="polite"></div>'+
  (snapshots.length?'<h3>保存済みの試算</h3><ul>'+snapshots.map((entry,i)=>
   '<li><button type="button" data-scenario="'+i+'">試算 '+(i+1)+'を読み込む</button>　'+entry.inputs.rate+'％ ／ '+yen(entry.inputs.price)+' ／ 標準利益 '+yen(entry.profit)+'</li>'
  ).join('')+'</ul>':'')+'</section>';
}

export function readSimulation(form){
 return Object.fromEntries(fields.map(([key])=>[key,form.elements.namedItem(key).valueAsNumber]));
}

export function displaySimulation(form, output){
 const scenario=compareScenarios(readSimulation(form));
 const labels=['低位','標準','高位'];
 output.innerHTML='<div class="table-scroll"><table><caption>購入率別の試算</caption>'+
  '<thead><tr><th>ケース</th><th>購入率</th><th>購入者数</th><th>総売上</th><th>決済手数料</th><th>利益</th></tr></thead>'+
  '<tbody>'+scenario.rows.map((row,i)=>'<tr><th scope="row">'+labels[i]+'</th><td>'+row.rate+
   '％</td><td>'+row.buyers+'人</td><td>'+yen(row.revenue)+'</td><td>'+yen(row.paymentFees)+'</td><td>'+yen(row.profit)+'</td></tr>'
  ).join('')+'</tbody></table></div>'+
  '<p>損益分岐　'+(scenario.rows[1].breakEven===null?'到達不可':scenario.rows[1].breakEven+'人'+(scenario.rows[1].breakEven>Number(form.elements.namedItem('people').value)?'（対象人数を超過）':''))+'</p>'+
  '<p>標準購入率で目標利益を達成する最低価格　'+(scenario.targetPrice===null?'設定範囲では達成不可':yen(scenario.targetPrice))+'</p>'+
  '<small>購入者数は切り捨て、手数料は購入者ごとに切り上げ。利益は総売上から固定費・変動費・決済手数料を差し引きます。</small>';
 return scenario;
}

export function productMix(inputs, products){
 const {people,rate,fixed,variable,fee,contract}=inputs;
 if(products.some(p=>!Number.isInteger(p.share)||p.share<0||p.share>100||(p.share>0&&p.price==null)) ||
    products.reduce((sum,p)=>sum+p.share,0)!==100) throw Error('購入可能な商品の割合の合計を100％にしてください。');
 const buyers=Math.floor(people*rate/100);
 const quantities=products.map(p=>Math.floor(buyers*p.share/100));
 const remainder=buyers-quantities.reduce((a,b)=>a+b,0);
 const priority=products.map((p,i)=>({i,fraction:(buyers*p.share)%100})).sort((a,b)=>b.fraction-a.fraction);
 for(const {i} of priority.slice(0,remainder))quantities[i]++;
 const revenue=products.reduce((sum,p,i)=>sum+quantities[i]*(p.price??0),contract);
 const fees=products.reduce((sum,p,i)=>sum+quantities[i]*Math.ceil((p.price??0)*fee/100),0);
 return {quantities,revenue,fees,profit:revenue-fees-variable*buyers-fixed};
}
export function mixPanel(products){
 const available=products.filter(p=>p.price!=null);
 if(!available.length)return '';
 return '<section><h2>商品構成別の試算</h2><p>上の試算の購入者を各商品に振り分けます。端数は余りの大きい商品から配分します。</p><form id="mix" class="controls">'+
 available.map((p,i)=>'<label>'+p.label+'（'+yen(p.price)+'）の割合（％）<input type="number" name="'+p.kind+'" min="0" max="100" required value="'+(i===0?100:0)+'"></label>').join('')+
 '<button>構成別に試算</button></form><output id="mix-result"></output></section>';
}
