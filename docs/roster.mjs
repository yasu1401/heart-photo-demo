import {people} from './domain.mjs';
import {escapeText} from './registry.mjs';
import {encodeCsv,parseCsv} from './csv.mjs';

const fields=[['name','氏名'],['kana','ふりがな'],['year','所属年度'],['className','クラス'],['guardian','家族の管理メモ'],['retention','保存期限']];
const flags=[['capture','撮影同意'],['sale','販売同意（初期値）'],['face','顔認証同意']];
const header=[...fields,...flags].map(([,label])=>label).concat('在籍状況');
const statuses=['在籍','休籍','卒園・退所'];
export function roster(s,facility){
 const samples=facility<3?people.map((p,id)=>({id,...p,status:'在籍',capture:true,sale:true,...s.roster?.[facility]?.[id]})):[];
 const additions=Object.values(s.roster?.[facility]??{}).filter(p=>p.id>=3);
 return [...samples,...additions];
}
export function savePerson(s,facility,id,values){
 const previous=roster(s,facility).find(p=>p.id===id);
 if(id!==null&&!previous)throw Error('対象者が見つかりません。');
 const data=Object.fromEntries(fields.map(([key])=>[key,String(values[key]??'').trim()]));
 if(!data.name||Object.values(data).some(v=>v.length>120)||!statuses.includes(values.status))throw Error('氏名・在籍状況・入力文字数を確認してください。');
 if(data.year&&!/^\d{4}$/.test(data.year))throw Error('所属年度は西暦4桁で入力してください。');
 const consent=Object.fromEntries(flags.map(([key])=>[key,values[key]===true]));
 const assigned=id??(s.nextPerson??3);
 const classes={...previous?.classes};
 if(data.year)classes[data.year]=data.className;
 const updated=new Date().toISOString();
 const person={...previous,...data,...consent,id:assigned,family:previous?.family??assigned,status:values.status,classes,created:previous?.created??updated,updated};
 ((s.roster??={})[facility]??={})[assigned]=person;
 if(id===null)s.nextPerson=assigned+1;
 return person;
}
export function importRoster(s,facility,text){
 const [columns,...rows]=parseCsv(text);
 if(JSON.stringify(columns)!==JSON.stringify(header)||!rows.length||rows.length>500)throw Error('名簿CSVの見出しと行数（1〜500件）を確認してください。');
 const draft=structuredClone(s);
 rows.forEach((row,index)=>{
  if(row.length!==header.length||row.slice(fields.length,-1).some(v=>!['0','1'].includes(v)))throw Error((index+2)+'行目の列数と同意欄を確認してください。');
  const values=Object.fromEntries(fields.map(([key],i)=>[key,row[i]]));
  flags.forEach(([key],i)=>{values[key]=row[fields.length+i]==='1';});
  savePerson(draft,facility,null,{...values,status:row.at(-1)});
 });
 s.roster=draft.roster;s.nextPerson=draft.nextPerson;
}
export function rosterCsv(entries){
 return encodeCsv([header,...entries.map(p=>[...fields.map(([key])=>p[key]),...flags.map(([key])=>Number(!!p[key])),p.status])]);
}
export function rosterPanel(person){
 const form=(item,label)=>'<details><summary>'+label+'</summary><form class="controls" data-person="'+(item?.id??'new')+'">'+
 fields.map(([key,title])=>'<label>'+title+'<input name="'+key+'" maxlength="120" '+(key==='name'?'required':'')+' value="'+escapeText(item?.[key]??'')+'"></label>').join('')+
 '<label>在籍状況<select name="status">'+statuses.map(v=>'<option '+(item?.status===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'+
 flags.map(([key,title])=>'<label><span><input type="checkbox" name="'+key+'" '+(item?.[key]?'checked':'')+'> '+title+'</span></label>').join('')+
 '<button>'+label+'</button></form></details>';
 return '<section><h2>人物マスター</h2>'+form(null,'人物を登録')+(person?form(person,'選択中の人物を編集'):'')+
 (person?'<p>人物ID '+person.id+' ／ 年度別クラス '+Object.entries(person.classes??{}).map(([year,cls])=>year+' '+escapeText(cls)).join('、')+'</p>':'')+
 '<form id="roster-import" class="controls"><label>名簿CSVを一括追加<input name="csv" type="file" accept=".csv,text/csv" required></label><button>名簿を取り込む</button></form>'+
 '<button id="roster-template">CSVひな形</button> <button id="roster-export">施設の名簿CSVを保存</button></section>';
}
