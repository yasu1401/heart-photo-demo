import {schoolPanel,schoolPermission,schoolVisible,schoolForFamily,schoolArchive,prepareSchoolImage,registerSchoolPhotos,sampleSchoolPhotos} from './school.mjs';
import {defaultRules,rulesPanel,validateRules} from './admin-pricing.mjs';
import {agentPanel,saveAgent,addProposal,changeProposal} from './agents.mjs';
import {businessPanel,financialRows,ledgerMarkup,businessCsv,saveExpense,saveEstimate,approveEstimate,estimateText,saveResearch} from './business.mjs';
import {roster,savePerson,importRoster,rosterCsv,rosterPanel} from './roster.mjs';
import {saveFile} from './csv.mjs';
import {classificationOptions,fairnessPanel} from './classification.mjs';
import {albumEntries,albumMarkup,openPreview} from './album.mjs';
import {addTask,advanceTask,officePanel} from './office.mjs';
import {registry,registryPanel,escapeText,saveRecord} from './registry.mjs';
import {shoot,shootPanel,saveShoot} from './shoots.mjs';
import {mixPanel,productMix,simulationMarkup,readSimulation,displaySimulation} from './simulation.mjs';
import {availableFiles,deadline,statusLabel,transition,salesSummary} from './orders.mjs';
import {reviewLabels,publicCatalog,familyOf,salesOpen,ownedPhotos,defaultTiers,validateTiers,catalog,events,prices,quote,names} from './domain.mjs';
const $=id=>document.getElementById(id);
const roles=['購入者','経営者','カメラマン','写真・人物管理','施設担当者','AI Office'];
const sampleFacilityCount=new Set(events.map(item=>item[0])).size;
const yen=n=>n.toLocaleString('ja-JP')+'円';
const scope=$('content').dataset;
const allowedRoles=scope.roles?scope.roles.split(',').map(Number):roles.map((_,index)=>index);
const publicDemo=scope.publicDemo!==undefined;
const manager=scope.roles!==undefined&&allowedRoles.includes(1);
const facilities=scope.facilities?.split(',').map(Number);
const allowedEvent=record=>!facilities||facilities.includes(record?.facility);
const key=publicDemo?'heart-photo-public-demo-v1:'+new URL('./',location.href).pathname:scope.account&&!scope.previousDemo?'yzhm-account-samples-v1-'+scope.account:'yzhm-demo-v1';
const initialEvent=manager&&!new URLSearchParams(location.search).has('event')?-1:Number(scope.event??0);
let role=allowedRoles[0],event=initialEvent,person=0,pending=null;
let managementFacility;
let albumFilter='all',visibleEntries=[];
let selected=new Set();
const cartKey=()=>key+'-cart-'+event+'-'+person;
function saveSelection(){
 sessionStorage.setItem(cartKey(),JSON.stringify([...selected]));
}
const read=()=>JSON.parse(localStorage.getItem(key)||'{"profiles":{},"units":{},"orders":[]}');
const personKey=(eventId,personId)=>eventId+'-'+personId;
function rosterFor(s,eventId){
 return roster(s,registry(s).events[eventId].facility);
}
function profile(s,eventId=event,personId=person,member=rosterFor(s,eventId).find(p=>p.id===personId)){
 return s.profiles[personKey(eventId,personId)]??{count:eventId<events.length?(member?.count??0):0,consent:eventId<events.length&&!!member?.sale};
}
function schoolConsent(s,eventId,personId,members=rosterFor(s,eventId)){
 const member=members.find(item=>item.id===personId);
 return schoolPermission(member,s.profiles[personKey(eventId,personId)]?.schoolConsent,eventId<events.length);
}
function context(s,eventId=event,personId=person){
 const members=rosterFor(s,eventId);
 const member=members.find(p=>p.id===personId);
 const current=profile(s,eventId,personId,member);
 const isAllowed=id=>{
  const subject=members.find(p=>p.id===id);
  return subject?.capture&&subject.status==='在籍'&&profile(s,eventId,id,subject).consent;
 };
 const reviews={...s.reviews};
 for(const [photoId,ids] of Object.entries(s.sharedWith??{})){
  if(s.classification?.[photoId]==='friends'&&!ids.every(isAllowed))reviews[photoId]='consent';
 }
 const shared=members.flatMap(source=>{
  if(source.id===personId||!isAllowed(source.id))return [];
  const original=profile(s,eventId,source.id,source);
  return catalog(eventId,source.id,original.count,original.consent,false,original.bonus).filter(photo=>
   s.classification?.[photo.id]==='friends'&&s.sharedWith?.[photo.id]?.includes(personId));
 });
 return {
  event:eventId,person:personId,member,family:member?.family,...current,
  consent:!!(current.consent&&member?.capture&&member.status==='在籍'),
  groupConsent:members.some(p=>p.status==='在籍')&&members.filter(p=>p.status==='在籍').every(p=>p.capture&&profile(s,eventId,p.id,p).consent),
  reviews,classification:s.classification,shared,saleEnds:s.saleEnds?.[eventId],
  tiers:s.tiers?.[eventId]??defaultTiers,unit:s.priceRules?.[eventId]?.single??s.units[eventId]??200,rules:s.priceRules?.[eventId]??{...defaultRules,single:s.units[eventId]??200},
  mode:registry(s).events[eventId].mode,orders:s.orders,
 };
}
const number=(label,id,value,max)=>'<label>'+label+'<input type="number" id="'+id+'" required min="0" max="'+max+'" value="'+value+'"></label>';
function orderList(s,c,manager){
 return s.orders.map((o,i)=>{
  if(o.event!==event || (!manager && familyOf(o)!==c.family))return '';
  const action=(value,label)=>'<button data-order="'+i+'" data-state="'+value+'">'+label+'</button>';
  const actions=manager?(o.status==='pending'?action('paid','疑似入金確認')+action('cancelled','注文取消'):o.status==='paid'?action('refunded','疑似返金'):''):'';
  const files=availableFiles(o,c);
  const download=files.length&&!manager?'<button data-download="'+i+'">対象写真の一覧を保存（模擬）</button>':'';
  const limit=o.status==='paid'?' ／ DL期限 '+new Date(deadline(o)).toLocaleDateString('ja-JP')+(Date.now()>=deadline(o)?'（期限切れ）':''):'';
  return '<p>'+(manager?'家族 '+(familyOf(o)+1)+' ／ ':'')+names[o.kind]+' · '+yen(o.amount)+' · '+statusLabel[o.status]+limit+' '+actions+download+'</p>';
 }).join('');
}
function render(){
 const s=read(),directory=registry(s);
 if(!allowedEvent(directory.events[event]))event=directory.events.findIndex(allowedEvent);
 if(manager&&managementFacility===undefined)managementFacility=directory.events[event]?.facility;
 if(manager&&event>=0&&directory.events[event]?.facility!==managementFacility)event=-1;
 $('nav').innerHTML=allowedRoles.length>1?allowedRoles.map(i=>'<button data-role="'+i+'" aria-current="'+(role===i)+'">'+roles[i]+'</button>').join(''):'';
 const facilityControl=manager?'<label>施設<select id="management-facility" required><option value="" disabled'+
  (managementFacility===undefined?' selected':'')+'>施設を選択してください</option>'+directory.facilities.map((facility,id)=>
  '<option value="'+id+'" '+(id===managementFacility?'selected':'')+'>'+escapeText(facility.name)+'</option>').join('')+'</select></label>':'';
 if(manager){
  const eventQuery=event>=0&&event<events.length?'?event='+(event+1):'';
  const facilityQuery=managementFacility>=0&&managementFacility<sampleFacilityCount?'?facility='+(managementFacility+1):'';
  for(const [key,path,query] of [
   ['exchange','/operations/exchange',eventQuery||facilityQuery],
   ['offer','/operations/offer',eventQuery||facilityQuery],['recruitment','/operations/photographers/recruitment',eventQuery],
   ['settings','/operations/settings',facilityQuery],
  ]){
   const link=$('account-'+key);
   if(link)link.href=path+query;
  }
 }
 if(manager&&event<0){
  $('title').textContent='施設の行事';
  const choices=directory.events.map((item,id)=>item.facility===managementFacility?
   '<option value="'+id+'">'+escapeText(item.name)+'</option>':'').join('');
  $('content').innerHTML='<div class="controls">'+facilityControl+(choices?
   '<label>行事<select id="event" required><option value="" disabled selected>行事を選択してください</option>'+choices+'</select></label>':'')+'</div>'+
   (choices||managementFacility===undefined?'':'<p>この施設にはサンプル行事がありません。</p>');
  return;
 }
 if(event<0){$('content').textContent='表示できるサンプル行事がありません。';return;}
 const members=rosterFor(s,event);
 if(!members.some(p=>p.id===person))person=members[0]?.id??-1;
 const c=context(s),photos=publicCatalog(c);
 const current=directory.events[event];
 const eventNames=directory.events.map(e=>directory.facilities[e.facility].name+' ／ '+e.name);
 const owned=ownedPhotos(s.orders,photos,event,person,c.family);
 const billable=photos.filter(photo=>photo.type==='solo').length;
 const hasGroup=photos.some(photo=>photo.type==='group');
 const price=prices(billable,c.mode,c.unit,c.tiers,c.rules);
 $('title').textContent=scope.facilityName?scope.facilityName+(role===0?'のアルバム':'の施設画面'):
  ['行事アルバム','行事別の試算・見積もり','撮影予定','写真・人物管理','施設の行事','AI Office'][role];
 const eventOptions=eventNames.map((name,id)=>allowedEvent(directory.events[id])&&(!manager||directory.events[id].facility===managementFacility)?
  '<option value="'+id+'" '+(id===event?'selected':'')+'>'+escapeText(scope.facilityName||manager?directory.events[id].name:name)+'</option>':'').join('');
 const personControl='<label>架空の対象者<select id="person">'+members.map(p=>'<option value="'+p.id+'" '+(p.id===person?'selected':'')+'>'+escapeText(p.name)+'（家族 '+(p.family+1)+'）</option>').join('')+'</select></label>';
 let html='<div class="controls">'+facilityControl+'<label>'+(scope.facilityName||manager?'行事':'施設・行事')+
  '<select id="event">'+eventOptions+'</select></label>'+(manager?'':personControl)+'</div>';
 if((role===1||role===3)&&manager){
  const eventUploads=(s.schoolPhotos??[]).filter(photo=>photo.event===event);
  const individualCount=members.reduce((total,member)=>total+
   publicCatalog(context(s,event,member.id)).filter(photo=>photo.type==='solo').length,0);
  html+='<section><h2>行事全体の写真</h2><p>公開候補の個別写真 '+individualCount+'枚 ／ 施設提供 '+eventUploads.length+
   '枚</p><p>審査待ち '+eventUploads.filter(photo=>photo.status==='審査待ち').length+
   '枚 ／ 配布中 '+eventUploads.filter(photo=>photo.status==='公開').length+'枚</p></section>';
 }
 if(role===4&&scope.facilityName){
  const households=Map.groupBy(members,member=>member.family);
  html+='<section><h2>家庭ごとの配布状況</h2>'+[...households.values()].map(group=>
   '<article class="card"><h3>'+group.map(member=>escapeText(member.name)).join('・')+'のご家庭</h3><ul>'+
   group.map(member=>'<li>'+escapeText(member.name)+' ／ '+(schoolConsent(s,event,member.id,members)?'配布同意あり':'配布同意なし')+'</li>').join('')+
   '</ul></article>').join('')+'</section>';
 }
 const products=Object.entries(names).map(([kind,label])=>{
  const allowed=kind==='single'?['mixed','single'].includes(c.mode)&&!!(billable||hasGroup):
   c.mode!=='single'&&(kind==='solo'||hasGroup);
  return {kind,label,price:allowed?price[kind]:null};
 });
 if(role===0){
 const storedIds=JSON.parse(sessionStorage.getItem(cartKey())??'[]');
 const selectable=albumEntries(photos,c,owned,new Set(),[],'all').filter(item=>item.canSelect);
 const allowedIds=new Set(selectable.map(item=>item.photo.id));
 selected=new Set(storedIds.filter(id=>allowedIds.has(id)));
 if(selected.size!==storedIds.length)saveSelection();
 visibleEntries=albumEntries(photos,c,owned,selected,s.favorites?.[c.family]??[],albumFilter);
 html+='<section><h2>'+escapeText(current.name)+'の写真</h2>'+albumMarkup(visibleEntries,albumFilter)+'</section><section><h2>購入する商品</h2><div class="offers">';
 const offers={};
 for(const kind of Object.keys(names)){
 try{const q=quote({...c,kind,selected:[...selected]});offers[kind]=q.amount;html+='<button data-kind="'+kind+'">'+names[kind]+' '+yen(q.amount)+'</button>';}catch{}
 }
 html+='</div>'+(!salesOpen(c.saleEnds)?'販売期間は終了しました。':!c.consent?'販売同意がないため非公開です。':c.mode==='single'?'購入する写真を選んでください。':billable<10?'個別写真 '+billable+'枚の料金を適用しています。':'')+'</section>';
 if(offers.single!=null&&offers.all!=null){
 const difference=offers.single-offers.all;
 html+='<p>選択中 '+selected.size+'枚 ／ '+(difference>=0?names.all+'なら単品合計から '+yen(difference)+' 引き':'あと '+yen(-difference)+' で'+names.all)+'</p>';
 }
 if(selected.size)html+='<p>選択中 '+selected.size+'枚　<button id="clear-cart">選択をすべて解除</button></p>';
 if(pending)html+='<section><h2>注文確認</h2>'+names[pending.kind]+' ／ 新規 '+pending.ids.length+'枚 ／ 充当額 '+yen(pending.credit)+' ／ お支払い '+yen(pending.amount)+'<details><summary>今回追加する写真（'+pending.ids.length+'枚）</summary><ul>'+photos.filter(p=>pending.ids.includes(p.id)).map(p=>'<li>'+p.title+'</li>').join('')+'</ul></details> <button id="pay" class="primary">疑似決済を確定</button> <button id="reserve">振込待ちで注文</button> <button id="cancel">取り消す</button></section>';
 html+='<section><h2>この行事の購入履歴</h2>'+orderList(s,c,false)+(s.orders.some(o=>o.event===event&&familyOf(o)===c.family)?'':'購入履歴はありません。')+'</section>';
 }else if(role===1){
 html+='<section><h2>販売設定</h2><form class="controls" id="sales"><label>販売終了日（日本時間・当日まで）<input type="date" id="sale-date" value="'+(s.saleDates?.[event]??'')+'"></label><button>販売期間を保存</button></form></section>';
 const defaults={people:directory.facilities[current.facility].size,rate:50,
  price:c.mode==='single'?(billable||hasGroup?price.single:0):hasGroup?(price.all??price.group):(price.solo??0),
  contract:0,fixed:24000,variable:100,fee:4,target:10000};
 const sales=salesSummary(s.orders,event);
 html+='<section><h2>選択行事の販売実績（模擬）</h2><dl class="metrics">'+[
  ['支払完了',yen(sales.paid),sales.paidCount+'件・'+sales.buyingFamilies+'家族'],
  ['入金待ち',yen(sales.pending),sales.pendingCount+'件'],
  ['返金済み',yen(sales.refunded),sales.refundedCount+'件'],
 ].map(([label,value,detail])=>'<div><dt>'+label+'</dt><dd>'+value+' <small>'+detail+'</small></dd></div>').join('')+'</dl></section>';
 html+=simulationMarkup(defaults,s.simulations?.[event]??[]);
 html+=mixPanel(products);
 html+=rulesPanel(c.rules,s.priceDrafts?.[event]);
 html+=businessPanel(s,event);
 html+=registryPanel(directory,event);
 html+=shootPanel(s,event,true);
 html+='<section><h2>注文管理</h2>'+orderList(s,c,true)+'</section>';
 if(['tier','mixed'].includes(c.mode)){
 const draft=s.drafts?.[event];
 const rows=draft??c.tiers;
 html+='<section><h2>段階料金表</h2><p>適用中（開始枚数・個別セット料金） '+c.tiers.map(r=>r.join('枚／')+'円').join('、')+'</p><form id="tiers"><label>1行に開始枚数,価格を入力<textarea id="rows" required>'+rows.map(r=>r.join(',')).join('\n')+'</textarea></label><button>下書き保存</button></form>'+(draft?'<button id="approve">保存済み下書きを承認して適用</button>':'')+'</section>';
 }
 }else if(role===3||role===4){
 html+=rosterPanel(c.member);
 if(c.member){
 html+='<section><h2>公開前確認</h2><form class="controls" id="profile">'+(role===3?number('個別写真の登録枚数','count',c.count,100)+number('セット無料付帯枚数','bonus',c.bonus??0,100):'')+'<label><span><input id="consent" type="checkbox" '+(profile(s).consent?'checked':'')+'> 写真販売に同意済み</span></label><label><span><input id="school-consent" type="checkbox" '+((profile(s).schoolConsent??(event<events.length&&person<3))?'checked':'')+'> 園提供写真の無料配布に同意済み</span></label><button>保存</button></form><p>公開可能 '+photos.length+'枚</p></section>';
 if(role===3){
 if(manager)html+='<details><summary>個別写真の審査対象を選ぶ</summary>'+personControl+'</details>';
 const rows=members.map(member=>{
  const attendance=s.attendance?.[personKey(event,member.id)]??'参加';
  const count=publicCatalog(context(s,event,member.id)).filter(p=>p.type==='solo').length;
  return {name:member.name,discount:count>0&&c.mode==='discount'&&count<c.rules.discountBelow,selected:member.id===person,attendance,
   reason:!member.capture?'撮影不同意':member.status!=='在籍'?member.status:attendance,
   count};
 });
 html+=fairnessPanel(rows,s.targets?.[event]??10,shoot(s,event).frames,['tier','mixed'].includes(c.mode)?c.tiers:c.mode==='discount'?[[1],[Math.max(1,c.rules.discountBelow)]]:[[1]]);
 const candidates=catalog(event,person,c.count,true,true,c.bonus);
 html+='<section><h2>写真ごとの公開審査</h2><form id="review"><div class="gallery">'+candidates.map(photo=>
  '<div class="card"><label>'+photo.title+'<select data-review="'+photo.id+'">'+Object.entries(reviewLabels).map(([state,label])=>
   '<option value="'+state+'" '+(state===(c.reviews?.[photo.id]??'approved')?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+classificationOptions(photo,c.classification?.[photo.id])+(photo.type==='group'?'':'<label>一緒に写る人物<select multiple data-shared="'+photo.id+'">'+members.filter(m=>m.id!==person).map(m=>'<option value="'+m.id+'" '+(s.sharedWith?.[photo.id]?.includes(m.id)?'selected':'')+'>'+escapeText(m.name)+'</option>').join('')+'</select></label>')+'</div>'
 ).join('')+'</div><button>審査結果を保存</button></form></section>';

 }
 }
 }else if(role===2){html+=shootPanel(s,event,false);html+='<section><h2>担当行事一覧</h2>'+eventNames.map((name,i)=>'<p>'+escapeText(name)+'　担当 '+shoot(s,i).staff+'</p>').join('')+'</section>';}
 else html+='<section><h2>業務レビュー</h2><p>管理者確認用の集計（疑似処理）</p><p>選択行事の注文 '+s.orders.filter(o=>o.event===event).length+'件 ／ 対象者の公開可能写真 '+photos.length+'枚</p></section>';
 if(role===5)html+=officePanel(s,event)+agentPanel(s,event);
 if(role===3||role===4){
  const history=(s.consentHistory??[]).filter(h=>h.event===event&&h.person===person);
  html+='<section><h2>写真の同意変更履歴</h2>'+(history.length?history.slice().reverse().map(h=>
   '<p>'+new Date(h.time).toLocaleString('ja-JP')+' ／ '+(h.scope==='school'?'園提供の無料配布':'販売')+' ／ '+(h.consent?'同意':'撤回')+' ／ '+roles[h.role]+'</p>').join(''):'<p>この対象者の変更記録はありません。</p>')+'</section>';
 }
 if([0,3,4].includes(role)){
  const submitUrl=role===4&&scope.account?'/school/exchange'+(event<events.length?'?event='+(event+1):''):'';
  html+=schoolPanel(s.schoolPhotos??[],event,person,members,role,id=>schoolConsent(s,event,id,members),submitUrl,publicDemo);
 }
 $('content').innerHTML=html;
 if(role===1){
 const form=$('sim');
 if($('mix'))$('mix').onsubmit=e=>{
  e.preventDefault();
  if(!form.reportValidity())return;
  const shares=new FormData(e.target);
  const entries=products.map(p=>({...p,share:Number(shares.get(p.kind)??0)}));
  try{
   const result=productMix(readSimulation(form),entries);
   $('mix-result').textContent=entries.filter(p=>p.share).map(p=>p.label+' '+result.quantities[entries.indexOf(p)]+'人').join(' ／ ')+
    ' ／ 総売上 '+yen(result.revenue)+' ／ 決済手数料 '+yen(result.fees)+' ／ 利益 '+yen(result.profit);
  }catch(error){$('mix-result').textContent=error.message;}
 };
 form.onsubmit=e=>{
  e.preventDefault();
  const inputs=readSimulation(form);
  const scenario=displaySimulation(form,$('result'));
  if(e.submitter?.value==='save'){
   const eventId=event;
   update(s=>{((s.simulations??={})[eventId]??=[]).push({inputs,profit:scenario.rows[1].profit});});
  }
 };
 displaySimulation(form,$('result'));
 }
}
function ledgerRows(){
 const prefix=$('ledger-month').value||$('ledger-year').value;
 return financialRows(read(),event).filter(row=>row.date.startsWith(prefix));
}
function reset(){document.querySelector('dialog[open]')?.close();albumFilter='all';pending=null;selected.clear();$('message').textContent='';render();}
document.onchange=e=>{
 const t=e.target;
 if(['ledger-month','ledger-year'].includes(t.id)){$('ledger').innerHTML=ledgerMarkup(ledgerRows());return;}
 if(t.id==='album-filter'){albumFilter=t.value;render();return;}
 if(t.id==='management-facility'){managementFacility=+t.value;event=-1;reset();return;}
 if(t.id==='event'){
  event=t.value===''?-1:+t.value;
  if(role===4&&scope.account&&event>=0&&event<events.length){location.assign('/school?event='+(event+1));return;}
  reset();return;
 }
 if(t.id==='person'){person=+t.value;reset();return;}
 if(t.dataset.photo){if(t.checked)selected.add(t.dataset.photo);else selected.delete(t.dataset.photo);saveSelection();pending=null;render();}
};
// Keep writes serialized where supported, while allowing this session to work on older browsers.
async function writeDemoState(callback){
 if(navigator.locks?.request)return navigator.locks.request(key,callback);
 return callback();
}
async function update(mutate){
 try{await writeDemoState(()=>{const s=read();mutate(s);localStorage.setItem(key,JSON.stringify(s));});reset();return true;}
 catch(err){pending=null;render();$('message').textContent=err.name==='QuotaExceededError'?'端末の保存容量を超えました。今回の写真は登録されていません。':err.message;return false;}
}
document.onclick=e=>{const t=e.target;if(t.dataset.role!==undefined&&allowedRoles.includes(+t.dataset.role)){role=+t.dataset.role;reset();}
 if(['roster-template','roster-export'].includes(t.id)&&[3,4].includes(role)){
  const entries=t.id==='roster-template'?[]:rosterFor(read(),event);
  saveFile('Heart-Photo-roster.csv',rosterCsv(entries));
 }
 if(role===1){
  const eventId=event;
  if(t.id==='ledger-csv')saveFile('Heart-Photo-ledger.csv',businessCsv(ledgerRows()));
  if(t.id==='estimate-from-sim')$('estimate').elements.namedItem('amount').value=$('sim').elements.namedItem('contract').value;
  if(t.dataset.estimateApprove)update(s=>approveEstimate(s,eventId,t.dataset.estimateApprove));
  if(t.dataset.estimateExport){
   const item=read().estimates?.find(row=>row.event===eventId&&row.id===t.dataset.estimateExport&&row.status==='承認済み');
   if(item)saveFile('Heart-Photo-estimate.txt',estimateText(item),'text/plain;charset=utf-8');
  }
 }
 if(t.dataset.open)openPreview(visibleEntries,t.dataset.open);
 if(t.dataset.favorite){
  const id=t.dataset.favorite,family=context(read()).family;
  writeDemoState(()=>{
   const state=read(),favorites=(state.favorites??={})[family]??[];
   state.favorites[family]=favorites.includes(id)?favorites.filter(value=>value!==id):[...favorites,id];
   localStorage.setItem(key,JSON.stringify(state));render();
  }).catch(()=>{$('message').textContent='お気に入りを保存できませんでした。';});
 }
 if(t.dataset.job&&role===5){
  const eventId=event;
  update(s=>changeProposal(s,eventId,t.dataset.job,t.dataset.from,t.dataset.next));
 }
 if(t.id==='apply-price-rules'&&role===1){
  if(!$('price-rules').reportValidity())return;
  const snapshot=JSON.stringify(Object.fromEntries([...new FormData($('price-rules'))].map(([k,v])=>[k,Number(v)])));
  const eventId=event;
  update(s=>{
   const draft=s.priceDrafts?.[eventId];
   if(!draft||JSON.stringify(draft)!==snapshot)throw Error('編集内容を下書き保存してから承認してください。');
   (s.priceRules??={})[eventId]=draft;
   delete s.priceDrafts[eventId];
  });
 }
 if(t.dataset.task&&role===5){
  const eventId=event;
  update(s=>advanceTask(s,eventId,t.dataset.task,t.dataset.expected));
 }
 if(t.dataset.scenario!==undefined && role===1){
  const scenario=read().simulations?.[event]?.[+t.dataset.scenario];
  if(scenario){
   for(const [field,value] of Object.entries(scenario.inputs)) $('sim').elements.namedItem(field).value=value;
   displaySimulation($('sim'),$('result'));
   $('sim').elements.namedItem('people').focus();
  }
 }
 if(t.dataset.kind){
  try{pending=quote({...context(read()),kind:t.dataset.kind,selected:[...selected]});render();$('pay').focus();}
  catch(error){reset();$('message').textContent=error.message;}
 }
 if(t.id==='clear-cart'){selected.clear();saveSelection();pending=null;render();}
 if(t.id==='cancel')reset();
 if(t.dataset.download!==undefined){
 const s=read(), files=availableFiles(s.orders[+t.dataset.download],context(s));
 if(!files.length){reset();$('message').textContent='現在ダウンロードできません。';return;}
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([files.map(p=>'Heart Photo撮影 '+p.id+' '+p.title).join('\n')],{type:'text/plain;charset=utf-8'}));link.download='Heart-Photo-sample.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
 }
 if(t.dataset.state && role===1){const i=+t.dataset.order;update(s=>{
 const o=s.orders[i];
 if(t.dataset.state==='paid'){
 const visible=publicCatalog(context(s,o.event,o.person));
 if(!o.ids.every(id=>visible.some(photo=>photo.id===id)))throw Error('公開状態が変わりました。注文を取り消してください。');
 }
 transition(s.orders,i,t.dataset.state);
 });}
 if(t.id==='approve' && role===1){const snapshot=$('rows').value;update(s=>{
 const rows=s.drafts?.[event];if(!rows||rows.map(r=>r.join(',')).join('\n')!==snapshot)throw Error('編集内容を下書き保存してから承認してください。');
 (s.tiers??={})[event]=validateTiers(rows);delete s.drafts[event];});}
 if(['pay','reserve'].includes(t.id)&&pending){const expected=pending;update(s=>{const fresh=quote({...context(s),kind:expected.kind,selected:[...selected]});if(JSON.stringify(expected)!==JSON.stringify(fresh))throw Error('注文内容が変わりました。再確認してください。');s.orders.push({...fresh,status:t.id==='reserve'?'pending':'paid',created:new Date().toISOString()});});}};
async function submitSchoolPhotos(eventId,photos){
 let result;
 if(await update(s=>{result=registerSchoolPhotos(s,eventId,photos);})){
  $('message').textContent=result.added+'枚を審査待ちに登録しました。'+
   (result.duplicates?' 同じ画像 '+result.duplicates+'枚は登録済みです。':'');
 }
}
document.addEventListener('submit',async e=>{
 const form=e.target;
 if(form.id!=='school-submit'&&!form.dataset.schoolReview)return;
 e.preventDefault();
 const eventId=event,data=new FormData(form);
 if(role===4&&form.id==='school-submit'&&!publicDemo){
  const submit=form.querySelector('button');
  if(submit.disabled)return;
  submit.disabled=true;
  try{
   const photos=[],files=data.getAll('files');
   if(files.length>20)throw Error('一度に提出できるのは20枚までです。');
   for(const file of files)photos.push({title:file.name,image:await prepareSchoolImage(file)});
   await submitSchoolPhotos(eventId,photos);
  }catch(error){$('message').textContent=error.message;}
  finally{submit.disabled=false;}
 }else if(role===3){
  const ids=data.getAll('subject').map(Number);
  update(s=>{
   const photo=s.schoolPhotos?.find(p=>p.event===eventId&&p.id===form.dataset.schoolReview);
   if(!photo||!ids.length||!ids.every(id=>schoolConsent(s,eventId,id)))throw Error('写っている全員の同意と在籍状況を確認してください。');
   Object.assign(photo,{people:ids,status:'公開'});
  });
 }
});
document.addEventListener('click',e=>{
 if(e.target.id==='school-samples'&&role===4){submitSchoolPhotos(event,sampleSchoolPhotos());return;}
 const {schoolSave,schoolHide,schoolPreview}=e.target.dataset;
 const eventId=event;
 if(schoolHide&&[3,4].includes(role))update(s=>{
  const photo=s.schoolPhotos?.find(p=>p.event===eventId&&p.id===schoolHide);
  if(photo)photo.status='配布停止';
 });
 if(role!==0||(!schoolSave&&!schoolPreview&&e.target.id!=='school-zip'))return;
 const s=read(),rows=s.schoolPhotos??[],allowed=id=>schoolConsent(s,eventId,id);
 if(e.target.id==='school-zip'){
  const member=context(s).member;
  const photos=member?schoolForFamily(rows,eventId,rosterFor(s,eventId),member.family,allowed):[];
  if(!photos.length){reset();return;}
  const link=document.createElement('a');
  link.href=URL.createObjectURL(schoolArchive(photos));link.download='園提供写真.zip';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  return;
 }
 const photo=rows.find(p=>p.id===(schoolSave??schoolPreview));
 if(!photo||!schoolVisible(photo,eventId,person,allowed)){reset();return;}
 if(schoolPreview){
  const dialog=document.createElement('dialog');
  const image=document.createElement('img');
  image.src=photo.image;image.alt=photo.title;image.style.maxWidth='100%';
  dialog.setAttribute('aria-label','園提供の写真');
  const close=document.createElement('button');close.textContent='閉じる';close.onclick=()=>dialog.close();
  dialog.append('園提供',image,close);dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);dialog.showModal();
 }else{
  const link=document.createElement('a');link.href=photo.image;link.download='園提供-'+photo.id+'.jpg';link.click();
 }

});
document.addEventListener('submit',e=>{
 const form=e.target,values=()=>Object.fromEntries(new FormData(form));
 const eventId=event;
 if(role===1&&form.id==='price-rules'){
  e.preventDefault();
  const input=values();
  update(s=>{(s.priceDrafts??={})[eventId]=validateRules(input);});
 }
 if(role===5&&(form.dataset.agent||form.id==='proposal')){
  e.preventDefault();
  const input=values(),id=form.dataset.agent;
  if(id)update(s=>saveAgent(s,id==='new'?null:id,input));
  else update(s=>addProposal(s,eventId,input));
 }
});
document.addEventListener('submit',e=>{
 const form=e.target,{expense,research,estimateEdit}=form.dataset;
 if(role!==1||(!expense&&!research&&!estimateEdit&&form.id!=='estimate'))return;
 e.preventDefault();
 const eventId=event,values=Object.fromEntries(new FormData(form));
 const id=value=>value==='new'?null:value;
 if(expense)update(s=>saveExpense(s,eventId,id(expense),values));
 else if(research)update(s=>saveResearch(s,id(research),values));
 else update(s=>saveEstimate(s,eventId,registry(s),values,estimateEdit??null));
});
document.addEventListener('submit',async e=>{
 const form=e.target;
 if(![3,4].includes(role)||(!form.dataset.person&&!['roster-import','fairness'].includes(form.id)))return;
 e.preventDefault();
 const facility=registry(read()).events[event].facility,eventId=event,personId=person;
 const data=new FormData(form),values=Object.fromEntries(data);
 if(form.id==='fairness'){
  if(role===3)update(s=>{
   (s.targets??={})[eventId]=Number(values.target);
   (s.attendance??={})[personKey(eventId,personId)]=values.attendance;
  });
 }else if(form.id==='roster-import'){
  try{
   if(values.csv.size>1048576)throw Error('CSVは1MB以下にしてください。');
   const content=await values.csv.text();
   update(s=>importRoster(s,facility,content));
  }catch(error){$('message').textContent=error.message;}
 }else{
  const id=form.dataset.person==='new'?null:Number(form.dataset.person);
  for(const key of ['capture','sale','face'])values[key]=data.has(key);
  update(s=>{savePerson(s,facility,id,values);});
 }
});
document.addEventListener('submit',e=>{
 if(e.target.id!=='task'||role!==5)return;
 e.preventDefault();
 const eventId=event,kind=new FormData(e.target).get('kind');
 update(s=>addTask(s,eventId,kind));
});
document.addEventListener('submit',e=>{
 const form=e.target,type=form.dataset.record;
 if(!type||role!==1)return;
 e.preventDefault();
 const editing=form.dataset.edit==='true',eventId=event;
 const values=Object.fromEntries(new FormData(form));
 const facilityId=registry(read()).events[eventId].facility;
 const id=editing?(type==='facility'?facilityId:eventId):null;
 if(type==='event'&&editing)values.facility=facilityId;
 update(s=>{
  const saved=saveRecord(s,type,id,values);
  if(type==='event')event=saved;
 });
});
document.addEventListener('submit',e=>{
 if(e.target.id!=='shoot')return;
 e.preventDefault();
 const values=Object.fromEntries(new FormData(e.target));
 const manager=role===1,eventId=event;
 if(!manager){values.minutes=Number(values.minutes);values.frames=Number(values.frames);}
 update(s=>saveShoot(s,eventId,values,manager));
});
document.addEventListener('submit',e=>{if(!['profile','tiers','review','sales'].includes(e.target.id))return;e.preventDefault();
 if(e.target.id==='review'){
  const classification=Object.fromEntries([...e.target.querySelectorAll('[data-classification]')].map(field=>[field.dataset.classification,field.value]));
  const shared=Object.fromEntries([...e.target.querySelectorAll('[data-shared]')].map(field=>[field.dataset.shared,[...field.selectedOptions].map(option=>Number(option.value))]));
  const reviews=Object.fromEntries([...e.target.querySelectorAll('[data-review]')].map(field=>[field.dataset.review,field.value]));
  update(s=>{Object.assign(s.reviews??={},reviews);Object.assign(s.classification??={},classification);Object.assign(s.sharedWith??={},shared);});
 }
 else if(e.target.id==='sales'){
  const day=$('sale-date').value;
  const end=day?new Date(Date.parse(day+'T00:00:00+09:00')+86400000).toISOString():null;
  const eventId=event;
  update(s=>{(s.saleDates??={})[eventId]=day;(s.saleEnds??={})[eventId]=end;});
 }
 else if(e.target.id==='tiers'){const lines=$('rows').value.trim().split(/\n/);update(s=>{const rows=lines.map(line=>{if(!/^\s*\d+\s*,\s*\d+\s*$/.test(line))throw Error('各行を 開始枚数,価格 の形式にしてください。');return line.split(',').map(Number);});(s.drafts??={})[event]=validateTiers(rows);});}
 else{
 const count=$('count')?.valueAsNumber,bonus=$('bonus')?.valueAsNumber,consent=$('consent').checked;
 const schoolPreference=$('school-consent').checked,operationRole=role;
 const eventId=event,personId=person;
 update(s=>{
  const previous=profile(s,eventId,personId);
  const next={count:count??previous.count,bonus:bonus??previous.bonus??0,consent,schoolConsent:schoolPreference};
  const previousIds=new Set(catalog(eventId,personId,previous.count,true,true,previous.bonus).map(photo=>photo.id));
  for(const photo of catalog(eventId,personId,next.count,true,true,next.bonus)){
   if(!previousIds.has(photo.id)) (s.reviews??={})[photo.id]??='pending';
  }
  if(previous.consent!==consent)(s.consentHistory??=[]).push({event:eventId,person:personId,role:operationRole,consent,time:new Date().toISOString()});
  if((previous.schoolConsent??(eventId<events.length&&personId<3))!==schoolPreference)(s.consentHistory??=[]).push({event:eventId,person:personId,role:operationRole,scope:'school',consent:schoolPreference,time:new Date().toISOString()});
  s.profiles[personKey(eventId,personId)]=next;
 });
 }});
window.addEventListener('storage',reset);render();
