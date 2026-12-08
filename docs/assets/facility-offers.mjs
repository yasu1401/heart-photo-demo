import {names, shootExpenses} from './domain.mjs';

export const offerLabels = {
  free:'無料でまとめて配布',
  pack:'施設提供写真を単独販売',
  any:'撮影写真を購入すると付く',
  sets:names.solo+'・'+names.all+'に付く',
  all:names.all+'に付く',
};
export const defaultOffer = {mode:'free',price:null};
const customPrefix = 'products:';
export function benefitProducts(mode) {
  if (mode==='any') return Object.keys(names);
  if (mode==='sets') return ['solo','all'];
  if (mode==='all') return ['all'];
  return mode.startsWith(customPrefix)?mode.slice(customPrefix.length).split(','):[];
}

export function offerLabel(mode) {
  return offerLabels[mode]??benefitProducts(mode).map(kind=>names[kind]).join('・')+'に付く';
}

export const isPurchaseBenefit = mode => benefitProducts(mode).length>0;

export function includesFacilityPhotos(mode, order) {
  return order.status==='paid' && benefitProducts(mode).includes(order.kind);
}

export function readOffer(fields, allowInherit=false) {
  let mode = fields.get('mode');
  if (mode==='inherit'&&allowInherit) return null;
  if (mode==='products') {
    const kinds = fields.getAll('benefitProduct');
    if (!kinds.length||kinds.some(kind=>!Object.hasOwn(names,kind))) throw new Error('特典を付ける商品を選んでください。');
    mode = customPrefix+Object.keys(names).filter(kind=>kinds.includes(kind)).join(',');
  } else if (!Object.hasOwn(offerLabels,mode)) throw new Error('配布方法を選んでください。');
  if (mode==='free') return {mode,price:null};
  const price = fields.get('price')??'';
  if ((price===''||/^0{1,6}$/.test(price))&&isPurchaseBenefit(mode)) return {mode,price:null};
  if (!/^\d{1,6}$/.test(price)||Number(price)<1) throw new Error('施設提供写真を単独販売する場合は、1〜999999円の整数で入力してください。');
  return {mode,price:Number(price)};
}

export function simulateOffers(input) {
  const {households, eligibleHouseholds, facilityPhotos, photographerPhotos, purchaseRate, setRate, allRate,
    averageOrder, packPrice, packRate, facilityPhotoCost, photographerPhotoCost, deliveryCost, feeRate} = input;
  if (eligibleHouseholds>households||allRate>setRate||setRate>purchaseRate) {
    throw new Error('対象家庭数と購入率を確認してください。'+names.all+'率はセット率以下、セット率は撮影写真の購入率以下です。');
  }
  const eligible = facilityPhotos>0?eligibleHouseholds:0;
  const cameraSales = Math.floor(households*purchaseRate/100)*averageOrder;
  const shoot = shootExpenses(input);
  const processing = facilityPhotos*facilityPhotoCost+photographerPhotos*photographerPhotoCost;
  const rates = {any:purchaseRate,sets:setRate,all:allRate};
  return Object.keys(offerLabels).flatMap(mode=>{
    const included = mode==='free'?eligible:Math.floor(eligible*(rates[mode]??0)/100);
    const hasOptionalPack = isPurchaseBenefit(mode);
    const prices = hasOptionalPack&&packPrice>0?[0,packPrice]:[mode==='pack'?packPrice:0];
    return prices.map(price=>{
      const packBuyers=price>0?Math.floor((eligible-included)*packRate/100):0;
      const total=cameraSales+packBuyers*price;
      const delivery=(included+packBuyers)*deliveryCost;
      const fees=Math.ceil(total*feeRate/100);
      const expenses=shoot.total+processing+delivery+fees;
      return {mode,price,included,packBuyers,cameraSales,total,shoot,processing,delivery,fees,expenses,profit:total-expenses};
    });
  });
}

export function simulateSetSales({people,products,cameraCount,cameraFee,travelCost,otherCosts}) {
  if (products.reduce((sum,product)=>sum+product.rate,0)>100) {
    throw new Error('3商品の購入率の合計は100%以下にしてください。');
  }
  const rows=products.map(product=>{
    const buyers=Math.floor(people*product.rate/100);
    return {...product,buyers,revenue:buyers*product.price};
  });
  const revenue=rows.reduce((sum,row)=>sum+row.revenue,0);
  const cameraCost=cameraCount*cameraFee;
  const totalCost=cameraCost+travelCost+otherCosts;
  return {rows,revenue,cameraCost,totalCost,profit:revenue-totalCost};
}
