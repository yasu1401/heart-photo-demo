import {layout} from './views.mjs';
import {escapeText as escape} from '../docs/registry.mjs';

const methods = {
  off:'基準写真なし（管理者が手動で振り分ける）',
  facility:'1. 園から提供された名簿と顔写真を管理者が登録',
  parent:'2. 保護者が正面の顔写真を提出',
  event:'3. 保護者が当日の候補からお子さんの基準写真を選ぶ',
};

export function referencePhotoWorkspace(store,account,event,saved) {
  const roster=store.referenceRoster(account,event);
  const operator=account.role==='operator';
  const path=(operator?'/operations':'/family')+'/reference-photo';
  const fields='<input type="hidden" name="csrf" value="'+escape(account.csrf)+'">'+
    '<input type="hidden" name="event" value="'+event.id+'">';
  const form=(action,person,content,label,{upload=false}={})=>'<form method="post" action="'+path+'"'+
    (upload?' data-reference-upload':'')+'>'+fields+'<input type="hidden" name="action" value="'+action+'">'+
    (person?'<input type="hidden" name="person" value="'+person+'">':'')+content+
    '<button type="submit">'+label+'</button>'+(upload?'<span role="status"></span>':'')+'</form>';
  const confirm=text=>'<label><span><input type="checkbox" name="confirmed" value="1" required> '+text+'</span></label>';
  const file='<label>顔写真<input type="file" name="file" accept="image/jpeg,image/png" required></label>';
  const photo=(kind,id,alt)=>'<img class="reference-photo-thumb" width="128" height="128" loading="lazy" src="'+path+'/'+kind+'/'+id+
    '?event='+event.id+'" alt="'+escape(alt)+'">';
  const consentCount=roster.members.filter(person=>person.consent===1).length;
  let content='<h2>'+escape(event.name)+'の基準写真登録</h2>'+
    (saved?'<p class="notice" role="status">保存しました。</p>':'');
  if (operator) {
    content += '<p>基準写真は、写真に写っている人を照合するための見本です。ここでは、基準写真を用意するか、どう用意するかを設定します。</p>'+
      form('method',null,'<label>基準写真の登録方法<select name="method">'+Object.entries(methods).map(([value,label])=>
        '<option value="'+value+'"'+(roster.method===value?' selected':'')+(value==='event'&&!roster.allConsented?' disabled':'')+
        '>'+label+'</option>').join('')+'</select></label>','登録方法を保存')+
      '<ul><li>「基準写真なし」を選ぶと、管理者が<a href="/operations/exchange?event='+event.id+
      '#photo-list">写真・配布管理</a>で、写っている人を手動で登録します。</li>'+
      '<li>方式3では、保護者がお子さんの基準写真を選びます。販売・配布用の写真は、管理者が確認してから公開します。</li></ul>'+
      '<p>写真提供の同意 '+consentCount+'人／'+roster.members.length+'人。方式3は全員の同意が必要です。</p>';
    if (roster.method==='event'&&roster.allConsented) {
      content += '<section><h3>当日の基準写真候補</h3>'+form('add-candidate',null,file+
        confirm('この写真を行事の保護者に基準写真の候補として表示できることを確認した'),'候補に追加',{upload:true})+
        '<div class="gallery account-gallery">'+roster.candidates.map(({id})=>'<article class="card">'+photo('candidate',id,'基準写真候補')+
          form('remove-candidate',null,'<input type="hidden" name="candidate" value="'+id+'">','候補から外す')+'</article>').join('')+'</div></section>';
    }
  }
  if (!operator&&roster.method==='event'&&!roster.allConsented) {
    content += '<p>当日の写真からの選択は、写真提供への同意が全員分確認できるまでお待ちください。</p>';
  }
  const candidateOptions=operator?'':roster.candidates.map(({id},index)=>'<label class="card">'+photo('candidate',id,'候補 '+(index+1))+
    '<span><input type="radio" name="candidate" value="'+id+'" required> この写真を選ぶ</span></label>').join('');
  content += '<section><h3>登録状況</h3><div class="'+(operator?'gallery account-gallery':'account-gallery')+'">'+roster.people.map(person=>{
    const reference=person.reference;
    return '<article class="card"><h4>'+escape(person.name)+'</h4>'+
      '<p>'+(reference?(reference.verified?'確認済み':'管理者の確認待ち'):'未登録')+'</p>'+
      (reference?photo('person',person.id,'登録した基準写真'):'')+
      (operator&&reference&&!reference.verified?
        form('verify',person.id,confirm('名簿の名前と写真のお子さんが一致することを確認した'),'確認済みにする'):'')+
      (operator&&roster.method==='facility'?
        form('upload',person.id,file+confirm('顔写真の利用同意と、名簿の名前と写真のお子さんの一致を確認した'),'名簿と顔写真を登録',{upload:true}):'')+
      (!operator&&roster.method==='parent'?
        form('upload',person.id,file+confirm('自分の子どもの正面写真を提出し、写真の振り分けに使うことに同意する'),'正面写真を提出',{upload:true}):'')+
      (!operator&&roster.method==='event'&&roster.allConsented?(candidateOptions?
        form('choose',person.id,'<fieldset><legend>お子さんの基準写真</legend><div class="gallery account-gallery">'+candidateOptions+'</div></fieldset>'+
        confirm('選んだ写真は自分の子どもで、写真の振り分けに使うことに同意する'),'この名前で登録する'):'<p>候補の写真は準備中です。</p>'):'')+
      (reference?form('clear',person.id,'','基準写真の登録を取り消す'):'')+'</article>';
  }).join('')+'</div></section>';
  const back=operator?'/operations/settings?facility='+event.facility:'/family?event='+event.id;
  content += '<p><a href="'+back+'">'+(operator?'施設行事設定に戻る':'アルバムに戻る')+'</a></p>';
  return layout('基準写真登録',content,account,'<script type="module" src="/assets/reference-photo-upload.mjs"></script>',
    operator?{active:'settings',facility:event.facility}:undefined);
}
