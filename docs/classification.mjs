import {escapeText} from './registry.mjs';

const classes={subject:'本人が主役',friends:'友達と一緒',background:'背景・無料付帯',scene:'行事風景・無料付帯',group:'集合写真',excluded:'公開対象外'};
export function classificationOptions(photo,current){
 const keys=photo.type==='group'?['group','excluded']:['subject','friends','background','scene','excluded'];
 const fallback=photo.type==='group'?'group':photo.type==='bonus'?'background':'subject';
 return '<select aria-label="'+photo.title+'の分類" data-classification="'+photo.id+'">'+keys.map(key=>
  '<option value="'+key+'" '+((current??fallback)===key?'selected':'')+'>'+classes[key]+'</option>').join('')+'</select>';
}
export function fairnessPanel(rows,target,staffCount,bands){
 const active=rows.filter(row=>row.reason==='参加').sort((a,b)=>a.count-b.count);
 const distribution=new Map();
 for(const row of active){
  const band=row.count===0?'0枚':([...bands].reverse().find(([start])=>start<=row.count)?.[0]??1)+'枚から';
  distribution.set(band,(distribution.get(band)??0)+1);
 }
 const counts=active.map(row=>row.count),n=counts.length;
 const mean=n?(counts.reduce((a,b)=>a+b,0)/n).toFixed(1):'—';
 const median=n?(counts[Math.floor((n-1)/2)]+counts[Math.floor(n/2)])/2:'—';
 return '<section><h2>人物別の公開済み個別枚数</h2><form id="fairness" class="controls"><label>目標枚数<input name="target" type="number" required min="0" max="100" value="'+target+'"></label><label>選択中の対象者の参加状況<select name="attendance">'+['参加','欠席','途中参加'].map(v=>'<option '+(rows.find(r=>r.selected)?.attendance===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label><button>目標・参加状況を保存</button></form>'+
 '<p>参加者 '+n+'人 ／ 平均 '+mean+'枚 ／ 中央値 '+median+'枚 ／ 最少 '+(counts[0]??'—')+'枚 ／ 最多 '+(counts.at(-1)??'—')+'枚</p>'+
 '<p>料金区分別人数　'+([...distribution].map(([label,count])=>label+' '+count+'人').join(' ／ ')||'対象者なし')+'</p>'+
 '<p>撮影担当の提出枚数 '+staffCount+'枚</p><ul>'+rows.map(r=>'<li>'+escapeText(r.name)+'　'+r.count+'枚　'+r.reason+'　'+
 (r.reason==='参加'?(r.discount?'少枚数割引／':'')+(r.count<target?'目標未達':'目標達成'):'比較対象外')+'</li>').join('')+'</ul></section>';
}
