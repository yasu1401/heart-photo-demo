import {publicCatalog,coversPhoto,familyOf,people} from './domain.mjs';

export const statusLabel = {paid:'支払完了',pending:'入金待ち',refunded:'返金済み',cancelled:'取消済み'};
export const downloadDays = 30;
export function deadline(order) {
 return Date.parse(order.paidAt ?? order.created) + downloadDays * 86400000;
}
export function availableFiles(order, context, now = Date.now()) {
 if (!order || familyOf(order)!==(context.family ?? people[context.person]?.family ?? 0) || order.status !== 'paid' || !(now < deadline(order)) || order.event !== context.event) return [];
 const {event,person} = context;
 return publicCatalog(context).filter(photo => coversPhoto(order,photo,event,person));
}
export function transition(orders,index,status,now = new Date()) {
 const order = orders[index];
 if (!order || !(order.status === 'pending' && ['paid','cancelled'].includes(status) ||
                  order.status === 'paid' && status === 'refunded')) throw Error('注文状態が変更されています。');
 if(status === 'refunded' && orders.slice(index+1).some(o=>o.event===order.event && familyOf(o)===familyOf(order) && ['paid','pending'].includes(o.status) && (o.dependsOn?.includes(index) ?? (o.credit>0))))
   throw Error('後続の差額注文を先に取り消すか返金してください。');
 order.status = status;
 order.updated = now.toISOString();
 if(status === 'paid') order.paidAt = order.updated;
}

export function salesSummary(orders, event){
 const summary={paid:0,pending:0,refunded:0,paidCount:0,pendingCount:0,refundedCount:0,buyingFamilies:0};
 const buyers=new Set();
 for(const order of orders){
  if(order.event!==event) continue;
  switch(order.status){
   case 'paid':
    summary.paid+=order.amount;
    summary.paidCount++;
    buyers.add(familyOf(order));
    break;
   case 'pending':
    summary.pending+=order.amount;
    summary.pendingCount++;
    break;
   case 'refunded':
    summary.refunded+=order.amount;
    summary.refundedCount++;
    break;
  }
 }
 summary.buyingFamilies=buyers.size;
 return summary;
}
