const pageSize = 20;
const normalize = text => text.normalize('NFKC').trim().toLowerCase();

for (const list of document.querySelectorAll('[data-participant-list]')) {
  const rows = [...list.querySelectorAll('[data-participant-name]')];
  const search = list.querySelector('[data-participant-search]');
  const consent = list.querySelector('[data-participant-consent]');
  const prev = list.querySelector('[data-participant-prev]');
  const next = list.querySelector('[data-participant-next]');
  const count = list.querySelector('[data-participant-count]');
  const selected = list.querySelector('[data-selected-participants]');
  const privateSave = list.querySelector('[data-private-label]');
  let page = 0;

  function render() {
    const query = normalize(search.value);
    const matching = rows.filter(row=>normalize(row.dataset.participantName).includes(query)&&
      (!consent?.value||row.dataset.consent===consent.value));
    const start = page*pageSize;
    const visible = new Set(matching.slice(start,start+pageSize));
    for (const row of rows) row.hidden = !visible.has(row);
    count.textContent = matching.length?
      (start+1)+'〜'+(start+visible.size)+'人を表示（該当 '+matching.length+'人）':'該当する施設利用者はいません。';
    prev.disabled = page===0;
    next.disabled = start+pageSize>=matching.length;
  }

  function resetPage() {
    page = 0;
    render();
  }

  search.addEventListener('input',resetPage);
  consent?.addEventListener('change',resetPage);
  prev.addEventListener('click',()=>{ page--; render(); });
  next.addEventListener('click',()=>{ page++; render(); });
  if (selected) {
    list.addEventListener('change',event=>{
      if (event.target.name!=='subject') return;
      const checked = [...list.querySelectorAll('input[name="subject"]:checked')];
      selected.textContent = '選択 '+checked.length+'人';
      if (privateSave) privateSave.textContent = checked.some(input=>input.closest('[data-consent]')?.dataset.consent==='0')?
        privateSave.dataset.noConsentLabel:privateSave.dataset.privateLabel;
    });
  }
  list.querySelector('[data-participant-controls]').hidden = false;
  list.querySelector('[data-participant-pages]').hidden = false;
  render();
}

