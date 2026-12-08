import {defaultRules} from './admin-pricing.mjs';
export const names = { single:'写真単品', group:'集合写真セット', solo:'個別写真セット', all:'集合＋個別写真セット' };
export const demoFacilityNames = ['ひなた保育園','あおぞらこども園','つむぎ高齢者ホーム','ひだまり保育園','こもれび高齢者ホーム'];
export const demoPersonNames = ['青木 はる','青木 みお','小川 そうた','中村 ゆい','山本 ふみ'];
export const events = [
 [demoFacilityNames[0],'運動会','tier'],[demoFacilityNames[0],'発表会','fixed'],[demoFacilityNames[1],'遠足','single'],
 [demoFacilityNames[1],'卒園式','mixed'],[demoFacilityNames[2],'敬老会','discount']
];
export const demoAlbumGroupCount = event => event===1?3:1;
export function catalog(event, person, count, consent, groupConsent=true, bonus=0, groupCount=1) {
 if (!consent) return [];
 const groups = Array.from({length:groupConsent?groupCount:0},(_,i)=>({
  id:event+'-group'+(i?'-'+(i+1):''),type:'group',title:i?'集合写真 '+String(i+1).padStart(2,'0'):'みんなで集合',
 }));
 return [...groups,...Array.from({length:count},(_,i)=>({id:[event,person,i].join('-'),type:'solo',title:'個別カット '+String(i+1).padStart(2,'0')})),
  ...Array.from({length:bonus},(_,i)=>({id:[event,person,'bonus',i].join('-'),type:'bonus',title:'付帯カット '+(i+1)}))];
}
export const people = [
 {name:demoPersonNames[0],family:0,count:8},
 {name:demoPersonNames[1],family:0,count:17},
 {name:demoPersonNames[2],family:1,count:20},
];
export const reviewLabels = {
 approved:'公開承認済み', pending:'未確認', quality:'品質・重複で除外',
 identity:'人物確認待ち', consent:'写真の公開同意なし',
};
export function publicCatalog({event,person,count,consent,groupConsent,groupCount,bonus,reviews,classification,shared=[]}){
 if(!consent)return [];
 return [...catalog(event,person,count,consent,groupConsent,bonus,groupCount),...shared]
  .filter(photo=> (reviews?.[photo.id] ?? 'approved') === 'approved' && classification?.[photo.id]!=='excluded')
  .map(photo=>['background','scene'].includes(classification?.[photo.id])?{...photo,type:'bonus'}:photo);
}
export function familyOf(order){
 return order.family ?? people[order.person]?.family ?? 0;
}
export function salesOpen(saleEnds, now=Date.now()){
 return saleEnds==null || now<Date.parse(saleEnds);
}
function integer(value,max=1000000){
 if(!Number.isSafeInteger(value)||value<0||value>max) throw Error('入力範囲を確認してください');
 return value;
}
export const defaultTiers=[[1,800],[10,1200],[20,1500]];
export const demoSportsDayPricing = {
 tiers:[[1,1000],...defaultTiers.slice(1)],
 rules:{...defaultRules,group:800,bundleDiscount:300},
};
export function validateTiers(rows){
 if(!Array.isArray(rows)||!rows.length||rows[0][0]!==1) throw Error('最初の区分は1枚から指定してください。');
 rows.forEach(([start,amount],i)=>{
  integer(start,100); integer(amount,999500);
  if(i && (start<=rows[i-1][0] || amount<rows[i-1][1])) throw Error('開始枚数は昇順、価格は前の区分以上にしてください。');
 });
 return rows;
}
export function prices(count,mode,unit=200,tiers=defaultTiers,rules=defaultRules){
 integer(count); integer(unit);
 const base=validateTiers(tiers).filter(([start])=>start<=count).at(-1)?.[1]??0;
 const solo=({tier:base,mixed:base,fixed:rules.fixed,discount:rules.fixed-(count<rules.discountBelow?rules.discount:0),capped:Math.min(rules.cap,count*rules.capUnit),single:base})[mode];
 if(solo===undefined) throw Error('料金方式が不明です');
 return {single:unit,group:rules.group,solo:count?solo:null,all:count?Math.max(rules.group,solo,solo+rules.group-rules.bundleDiscount):null};
}
// Apply this to the current public catalog, so withdrawn photos cannot be delivered.
export function coversPhoto(order, photo, event, person){
 if(order.event!==event) return false;
 if(order.ids.includes(photo.id)) return true;
 if(photo.salePhoto||order.liveSale) return false;
 if(photo.type==='group') return order.kind==='all'||order.kind==='group';
 return order.person===person && ['solo','all'].includes(order.kind);
}
export function ownedPhotos(orders, photos, event, person, family=people[person]?.family ?? 0){
 return new Set(photos.filter(photo=>orders.some(order=>order.status==='paid' && familyOf(order)===family &&
  coversPhoto(order,photo,event,person))).map(photo=>photo.id));
}
export function quote({event,person,count,consent,mode,unit,kind,tiers,rules,bonus=0,groupConsent=true,groupCount,setPrices,selected=[],orders,reviews,classification,shared,saleEnds,now,member=people[person],family=people[person]?.family ?? 0}){
 if(!salesOpen(saleEnds,now)) throw Error('販売期間は終了しました。');
 if(!member || member.family!==family) throw Error('対象者を確認してください。');
 const photos=publicCatalog({event,person,count,consent,groupConsent,groupCount,bonus,reviews,classification,shared});
 const prior=orders.filter(o=>o.event===event && o.status==='paid');
 const owned=ownedPhotos(prior,photos,event,person,family);
 const items=photos.filter(p=>p.type==='bonus'?['solo','all'].includes(kind):kind==='all'||p.type===kind||(kind==='single'&&selected.includes(p.id)));
 const ids=items.map(p=>p.id).filter(id=>!owned.has(id));
 if(orders.some(o=>o.event===event && familyOf(o)===family && o.status==='pending' && items.some(p=>ids.includes(p.id) && coversPhoto(o,p,event,person)))) throw Error('対象写真には入金待ちの注文があります。');
 const price=setPrices??prices(photos.filter(photo=>photo.type==='solo').length,mode,unit,tiers,rules);
 if((kind==='all'&&!photos.some(photo=>photo.type==='group'))||!(kind in names)||!ids.length||price[kind]===null) throw Error('購入対象の写真がありません');
 if((mode==='single'&&kind!=='single')||(kind==='single'&&!['single','mixed'].includes(mode))) throw Error('対象外の販売方式です');
 const total=kind==='single'?ids.length*unit:price[kind];
 const eligible=new Set(items.map(p=>p.id));
 const allocations=[];
 const dependsOn=[];
 let credit=0;
 if(kind!=='single'){
  orders.forEach((order,index)=>{
   if(order.event!==event || familyOf(order)!==family || order.status!=='paid')return;
   if(items.some(photo=>coversPhoto(order,photo,event,person))) dependsOn.push(index);
   if(!order.ids.every(id=>eligible.has(id)))return;
   const amount=Math.min(total-credit,order.amount);
   if(amount>0){allocations.push({index,amount});credit+=amount;}
  });
 }
 return {event,person,family,kind,ids,total,credit,allocations,dependsOn,amount:total-credit,status:'paid'};
}
export function forecast(people,rate,price,fixed,variable,fee){
 [people,price,fixed,variable].forEach(v=>integer(v)); integer(rate,100); integer(fee,100);
 const buyers=Math.floor(people*rate/100), revenue=buyers*price;
 const margin=price-variable-Math.ceil(price*fee/100);
 return {buyers,revenue,profit:buyers*margin-fixed,breakEven:fixed===0?0:margin>0?Math.ceil(fixed/margin):null};
}

export function shootExpenses({cameraCount=0,hourlyRate=0,shootMinutes=0,distanceKm=0,kmRate=0,travelExtras=0,fixedCost=0}){
 const labor=Math.ceil(cameraCount*hourlyRate*shootMinutes/60);
 const distance=cameraCount*distanceKm*kmRate;
 return {labor,distance,travelExtras,fixedCost,total:labor+distance+travelExtras+fixedCost};
}

export function compareScenarios({people,rate,price,fixed,variable,fee,contract,target}){
 integer(contract);
 integer(target);
 const compareAt=rate=>{
  const sales=forecast(people,rate,price,Math.max(0,fixed-contract),variable,fee);
  return {
   ...sales,rate,
   revenue:sales.revenue+contract,
   profit:sales.profit+Math.max(0,contract-fixed),
   paymentFees:sales.buyers*Math.ceil(price*fee/100),
  };
 };
 const rows=[Math.max(0,rate-20),rate,Math.min(100,rate+20)].map(compareAt);
 const buyers=rows[1].buyers;
 const profitAt=unit=>buyers*(unit-variable-Math.ceil(unit*fee/100))+contract-fixed;
 let lower=0,upper=1000000;
 if(profitAt(upper)<target) return {rows,targetPrice:null};
 while(lower<upper){
  const midpoint=Math.floor((lower+upper)/2);
  if(profitAt(midpoint)>=target) upper=midpoint;
  else lower=midpoint+1;
 }
 return {rows,targetPrice:lower};
}

const tokyoDateFormat = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'});
export const tokyoDate = (date=new Date()) => tokyoDateFormat.format(date);
export const calendarYearOf = date => Number(date.slice(0,4));
export const validCalendarDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&
 new Date(value).toISOString().slice(0,10)===value;

export function calendarYearPeriod(year, month=null) {
 const months=Array.from({length:12},(_,index)=>year+'-'+String(index+1).padStart(2,'0'));
 const index=months.indexOf(month);
 const start=months[index<0?0:index]+'-01';
 const end=(index>=0&&index<11?months[index+1]:(year+1)+'-01')+'-01';
 return {months,start,end,month:index<0?null:month};
}

export function summarizeOperations({charges,expenses,activities,cameraCosts=[]},start,end) {
 const inPeriod=date=>Boolean(date)&&date>=start&&date<end;
 const results={sales:0,received:0,expenses:0,outstanding:0,unpaid:0,cameraExpense:0,cameraPaid:0,cameraUnpaid:0};
 const buyers=new Set(), visits=new Set(), plans=new Set(), photographers=new Set();
 for(const {date,amount,payments,refundedDate,family} of charges){
  if(inPeriod(date)) results.sales+=amount;
  if(inPeriod(refundedDate)) {
   results.sales-=amount;
   results.received-=amount;
  }
  let paid=0;
  for(const payment of payments){
   if(inPeriod(payment.date)) results.received+=payment.amount;
   if(payment.date<end) paid+=payment.amount;
  }
  if(family&&payments.some(payment=>inPeriod(payment.date))&&!(refundedDate&&refundedDate<end)) buyers.add(family);
  if(date<end&&!(refundedDate&&refundedDate<end)&&amount>paid){
   results.outstanding+=amount-paid;
   results.unpaid++;
  }
 }
 for(const entry of expenses) if(inPeriod(entry.date)) results.expenses+=entry.amount;
 for(const {date,paidOn,amount} of cameraCosts){
  if(inPeriod(date)) results.cameraExpense+=amount;
  if(inPeriod(paidOn)) results.cameraPaid+=amount;
  if(date&&date<end&&(!paidOn||paidOn>=end)) results.cameraUnpaid+=amount;
 }
 results.expenses+=results.cameraExpense;
 for(const activity of activities){
  if(!inPeriod(activity.date)) continue;
  const visit=activity.event+':'+activity.date;
  if(activity.status==='done'){
   visits.add(visit);
   photographers.add(activity.account);
  }else plans.add(visit);
 }
 for(const visit of visits) plans.delete(visit);
 return {...results,visits:visits.size,planned:plans.size,photographers:photographers.size,buyingFamilies:buyers.size,
  profit:results.sales-results.expenses};
}
export function summarizeParticipantPhotos(members, photos) {
  const createCounts = () => ({solo:0, group:0});
  const byPerson = new Map(members.map(member=>[member.id,{
    photographer:createCounts(), facility:createCounts(), bonus:createCounts(),
  }]));
  const untagged = {photographer:0, facility:0};
  let sharedBonus = 0;
  for (const {source, subjects, bonus, knownPersonFree} of photos) {
    const people = new Set(subjects);
    if (!people.size) {
      if (bonus) sharedBonus++;
      else if (!knownPersonFree) untagged[source]++;
      continue;
    }
    const kind = people.size===1?'solo':'group';
    for (const person of people) {
      const counts = byPerson.get(person);
      if (!counts) continue;
      counts[source][kind]++;
      if (bonus) counts.bonus[kind]++;
    }
  }
  return {byPerson, untagged, sharedBonus};
}

export const supportedTaxYears = [2025,2026];

export function selectedTaxYear(requested) {
 const year = Number(requested);
 return supportedTaxYears.includes(year) ? year : supportedTaxYears.at(-1);
}

// 通常の定額法で申告年の年末まで保有する資産。
export function annualDepreciation({cost,start,rate,share,balance},year) {
 if (!cost) return 0;
 if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(start)||start<'2008-01'||start>year+'-12') throw Error('使用開始月を確認してください。');
 const prior=start<year+'-01';
 if (prior&&(!balance||balance>cost)) throw Error('前年からの資産は取得価額以下の年初未償却残高を入力してください。');
 const months=prior?12:13-Number(start.slice(5));
 const annual=Math.min((prior?balance:cost)-1,Math.ceil(cost*rate*months/12000));
 return Math.round(annual*share/100);
}

const basicDeductionBands = {
 2025:[[1320000,950000],[3360000,880000],[4890000,680000],[6550000,630000],[23500000,580000]],
 2026:[[4890000,1040000],[6550000,670000],[23500000,620000]],
};
const upperIncomeBands = [[24000000,480000],[24500000,320000],[25000000,160000],[Infinity,0]];

export function forecastIncomeTax({sales,expenses},v,assets,year) {
 if (!supportedTaxYears.includes(year)) throw Error('税額を試算できる年分を選択してください。');
 const revenue=Math.round(sales*12/v.month)+v.extra;
 const running=Math.round((expenses-v.exclude)*12/v.month);
 const depreciation=assets.reduce((sum,item)=>sum+annualDepreciation(item,year),0);
 const owned=(v.building??0)+(v.property??0)+(v.interest??0);
 if(v.rent&&owned) throw Error('同じ自宅の賃貸費用と持ち家費用はどちらか一方を入力してください。');
 const office=Math.round((v.rent+owned)*v.area/100)+Math.round(v.utilities*v.use/100);
 const profit=revenue-running-depreciation-office-v.costs;
 const blue=Math.min(Math.max(0,profit),v.blue);
 const income=profit-blue+v.other;
 const [,basic]=[...basicDeductionBands[year],...upperIncomeBands].find(([limit])=>income<=limit);
 const taxable=Math.max(0,Math.floor((income-basic-v.social-v.deductions)/1000)*1000);
 const [,percent,offset]=[[1950000,5,0],[3300000,10,97500],[6950000,20,427500],
  [9000000,23,636000],[18000000,33,1536000],[40000000,40,2796000],[Infinity,45,4796000]]
  .find(([limit])=>taxable<limit);
 const tax=taxable*percent/100-offset;
 const reconstruction=Math.floor(tax*21/1000);
 const due=tax+reconstruction-v.withheld;
 return {revenue,running,depreciation,office,profit,blue,income,basic,taxable,tax,reconstruction,
  total:tax+reconstruction,due:due>0?Math.floor(due/100)*100:due};
}
