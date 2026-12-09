import data from './screens.mjs';
import {names,quote} from './domain.mjs';
import {simulateSetSales} from './facility-offers.mjs';

const main=document.querySelector('main');
const user=main.dataset.previewUser;
const prefix='heart-photo-pages-v2:';
const sessionKey=prefix+'user';
let active;
try { active=sessionStorage.getItem(sessionKey); }
catch { /* The welcome screen can still describe the demo. */ }
const report=document.createElement('p');
report.className='notice';
report.dataset.previewStatus='';
report.setAttribute('role','status');
main.querySelector('.public-preview-note').after(report);
function notice(message) {
  report.textContent=message;
  report.scrollIntoView({block:'nearest'});
}

function parse(path){return new URL(path,'https://preview.invalid');}
function routeFile(path) {
  const url=parse(path);
  const map=data.routes[user];
  const base=url.pathname;
  const params=url.searchParams;
  if (base==='/') return './index.html';
  const event=params.get('event');
  const facility=params.get('facility');
  const kind=params.get('kind');
  const login=params.get('demo');
  const example=params.get('example');
  const camera=params.get('account');
  if(!login&&(base==='/operations'||base==='/operations/tax')){
    const year=params.get('year');
    const month=params.get('month');
    const query=new URLSearchParams();
    if(year)query.set('year',year);
    if(example)query.set('example','1');
    if(base==='/operations'&&month?.startsWith(year+'-'))query.set('month',month);
    const file=map[base+(query.size?'?'+query:'')];
    if(!file)return null;
    const taxPeriod=base==='/operations/tax'&&/^([1-9]|1[0-2])$/.test(month)?'?month='+month:'';
    return './'+file+taxPeriod+url.hash;
  }
  const selected= base==='/family/checkout'&&event&&kind?'?event='+event+'&kind='+kind:
    login?'?demo='+login:event?'?event='+event:facility?'?facility='+facility:camera?'?account='+camera:example?'?example=1':'';
  const file=map[base+selected];
  return file?'./'+file+url.hash:null;
}
function navigate(path) {
  const target=routeFile(path);
  if(target) location.assign(target);
  else notice('この操作はMac上の開発版で試せます。公開デモでは画面と主要な操作を確認できます。');
}
if(user!=='guest'&&active!==user) location.replace('./index.html');

const yen=value=>Number(value).toLocaleString('ja-JP')+'円';
const pickKey=prefix+'checkout:'+user;
const orderKey=prefix+'orders:'+user;
const orders=()=>{
  try{return JSON.parse(localStorage.getItem(orderKey)??'[]');}
  catch{return [];}
};
function selection(event){return data.sales[user+':'+event];}
function previewQuote(event,kind,selected=[]) {
  const sale=selection(event);
  if(!sale)throw Error('この行事に購入できる写真がありません。');
  const {history,catalog,...inputs}=sale;
  return quote({...inputs,event:Number(event),kind,selected,consent:true,member:{family:inputs.family},
    orders:[...history,...orders()]});
}

for(const anchor of document.querySelectorAll('[data-preview-route]')){
  const target=routeFile(anchor.dataset.previewRoute);
  if(target) anchor.href=target;
  else anchor.addEventListener('click',event=>{event.preventDefault();navigate(anchor.dataset.previewRoute);});
}
const checkoutForm=document.querySelector('form[data-preview-action="/family/order"]');
if(checkoutForm){
  try {
    const draft=JSON.parse(sessionStorage.getItem(pickKey)??'null');
    const fields=new FormData(checkoutForm);
    if(!draft||draft.event!==fields.get('event')||draft.kind!==fields.get('kind'))throw Error('アルバムでセットを選んでください。');
    const current=previewQuote(draft.event,draft.kind,draft.photos);
    const section=checkoutForm.closest('section');
    const total=section.querySelector('.checkout-total strong');
    total.textContent=yen(current.amount);
    const list=section.querySelector('ul');
    list.replaceChildren(...selection(draft.event).catalog.filter(photo=>current.ids.includes(photo.id)).map(photo=>{
      const line=document.createElement('li');line.textContent=photo.title;return line;
    }));
    if(list.previousElementSibling) list.previousElementSibling.textContent='対象写真 '+current.ids.length+'枚';
  }catch(error){
    checkoutForm.querySelector('button').disabled=true;
    notice(error.message);
  }
}

const album=document.querySelector('.family-album-heading');
if(album){
  const history=document.querySelector('#purchase-history');
  const event=String(document.querySelector('.event-controls select')?.value);
  const sale=selection(event);
  if(history&&sale){
    const local=orders().filter(item=>String(item.event)===event);
    if(local.length){
      const empty=[...history.querySelectorAll('p')].find(el=>el.textContent==='購入履歴はありません。');
      empty?.remove();
      const table=document.createElement('table');
      table.className='preview-history';
      const head=table.createTHead().insertRow();
      for(const label of ['購入日','購入した商品','枚数','金額']){
        const cell=document.createElement('th');cell.scope='col';cell.textContent=label;head.append(cell);
      }
      const rows=table.createTBody();
      for(const item of [...local].reverse()){
        const row=rows.insertRow();
        for(const value of [new Date(item.created).toLocaleDateString('ja-JP'),names[item.kind],item.ids.length+'枚',yen(item.amount)]) row.insertCell().textContent=value;
      }
      const wrap=document.createElement('div');
      wrap.className='table-scroll';
      wrap.append(table);
      history.append(wrap);
      const ids=new Set(local.flatMap(item=>item.ids));
      for(const card of document.querySelectorAll('[data-photo-id]')){
        if(!ids.has(card.dataset.photoId))continue;
        const badge=card.querySelector('.album-owned')??document.createElement('small');
        badge.className='album-owned';badge.textContent='購入済み';card.append(badge);
        card.querySelector('input[name="photo"]')?.remove();
      }
    }
    for(const form of document.querySelectorAll('form[data-preview-action="/family/checkout"]')){
      const fields=new FormData(form);
      if(fields.get('kind')==='single')continue;
      const button=form.querySelector('button');
      try {
        const offer=previewQuote(event,fields.get('kind'));
        const label=button.querySelector('span:last-child');
        if(label) label.textContent=offer.ids.length+'枚 · '+yen(offer.amount);
      }catch{
        button.disabled=true;
        button.textContent=names[fields.get('kind')]+' · 購入済み';
      }
    }
  }
}

function showSimulation(form,fields){
  const amounts=Object.fromEntries([...fields].map(([key,value])=>[key,Number(value)]));
  const result=simulateSetSales({...amounts,products:['group','solo','all'].map(kind=>({
    label:names[kind],price:amounts[kind+'Price'],rate:amounts[kind+'Rate'],
  }))});
  let summary=form.nextElementSibling;
  if(!summary?.hasAttribute('data-preview-simulation')){
    summary=document.createElement('p');
    summary.className='notice';summary.dataset.previewSimulation='';
    summary.setAttribute('role','status');form.after(summary);
  }
  summary.textContent='見込み売上 '+yen(result.revenue)+' ／ 経費 '+yen(result.totalCost)+
    ' ／ 見込み利益 '+yen(result.profit);
}

const schoolSample=document.querySelector('#upload-samples');
if(schoolSample){
  const form=schoolSample.closest('form');
  const event=new FormData(form).get('event');
  const key=prefix+'school:'+user+':'+event;
  const list=document.createElement('div');
  list.className='gallery account-gallery';
  form.before(list);
  function showSchoolSamples(){
    list.replaceChildren(...['03','04'].map((number,index)=>{
      const card=document.createElement('article');
      card.className='card';
      const image=document.createElement('img');
      image.src='./assets/demo-images/'+number+'.jpg';
      image.alt='施設提供の架空写真 '+(index+1);
      const label=document.createElement('p');
      label.textContent=image.alt+' ／ 審査待ち';
      card.append(image,label);
      return card;
    }));
  }
  try { if(localStorage.getItem(key)==='1')showSchoolSamples(); }
  catch { /* The demo can still show the photos in this session. */ }
  schoolSample.addEventListener('click',()=>{
    showSchoolSamples();
    try { localStorage.setItem(key,'1'); }
    catch { /* Photos remain available until the page is closed. */ }
    form.querySelector('#upload-status').textContent='架空画像2枚の提出を試しました。写真は外部に送信されません。';
  });
}
for(const input of document.querySelectorAll('input[type=file]')) input.disabled=true;

document.addEventListener('submit',event=>{
  const form=event.target;
  if(!(form instanceof HTMLFormElement))return;
  event.preventDefault();
  const fields=new FormData(form);
  const action=parse(form.dataset.previewAction??'/');
  const path=action.pathname;
  try {
    if(path.endsWith('/login')){
      const username=String(fields.get('username')??'').trim();
      const account=Object.hasOwn(data.accounts,username)?data.accounts[username]:null;
      if(!account||fields.get('password')!=='111'||(path!=='/login'&&path!==account.home+'/login'))throw Error('テスト用のログインIDとパスワードを確認してください。');
      sessionStorage.setItem(sessionKey,username);
      location.assign('./'+data.routes[username][account.home]);
      return;
    }
    if(path==='/logout'){
      sessionStorage.removeItem(sessionKey);location.assign('./index.html');return;
    }
    if(path==='/family/checkout'){
      const draft={event:fields.get('event'),kind:fields.get('kind'),photos:fields.getAll('photo')};
      if(draft.kind==='single'&&!draft.photos.length)throw Error('購入する写真を1枚以上選んでください。');
      const target=routeFile(path+'?'+new URLSearchParams(fields));
      if(!target)throw Error('この商品の購入はMac上の開発版で確認できます。');
      previewQuote(draft.event,draft.kind,draft.photos);
      sessionStorage.setItem(pickKey,JSON.stringify(draft));
      location.assign(target);
      return;
    }
    if(path==='/family/order'){
      const draft=JSON.parse(sessionStorage.getItem(pickKey)??'null');
      if(!draft)throw Error('アルバムから購入内容をご確認ください。');
      const current=previewQuote(draft.event,draft.kind,draft.photos);
      localStorage.setItem(orderKey,JSON.stringify([...orders(),{...current,created:new Date().toISOString(),paymentMethod:'demo-card'}]));
      sessionStorage.removeItem(pickKey);
      navigate('/family?event='+draft.event+'#purchase-history');
      return;
    }
    if(path==='/operations/offer'&&fields.get('simulate')==='1'){showSimulation(form,fields);return;}
    if(form.method.toLowerCase()==='get'){
      navigate(path+'?'+new URLSearchParams(fields)+action.hash);
      return;
    }
    notice('入力内容の送信・反映は、Mac上の開発版で確認できます。公開デモから外部には送信されません。');
  }catch(error){notice(error.message);}
});
