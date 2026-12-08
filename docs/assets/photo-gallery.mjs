const normalize = value => value.normalize('NFKC').trim().toLowerCase();

for (const gallery of document.querySelectorAll('[data-filter-photos]')) {
  const controls = gallery.querySelector('[data-photo-controls]');
  const search = controls.querySelector('[data-photo-search]');
  const consent = controls.querySelector('[data-photo-consent]');
  const source = controls.querySelector('[data-gallery-source]');
  const type = controls.querySelector('[data-photo-type-filter]');
  const status = controls.querySelector('[data-photo-status]');
  const people = controls.querySelector('[data-photo-people]');
  const size = controls.querySelector('[data-photo-page-size]');
  const count = controls.querySelector('[data-photo-count]');
  const cards = [...gallery.querySelectorAll('[data-photo-gallery] > article')];
  const pages = gallery.querySelector('[data-photo-pages]');
  const previous = pages.querySelector('[data-photo-prev]');
  const next = pages.querySelector('[data-photo-next]');
  const select = pages.querySelector('[data-photo-page]');
  const firstCard = cards.findIndex(card=>card.id&&'#'+card.id===location.hash);
  let page = Math.max(0,Math.floor(firstCard/Number(size.value)));
  let filtered = [];
  const onlyFavorites=controls.querySelector('[data-only-favorites]');
  const favoritesKey='heart-photo:favorites:'+gallery.dataset.favorites;
  let favoriteIds=new Set();
  if (onlyFavorites) {
    try {
      const saved=JSON.parse(localStorage.getItem(favoritesKey)??'[]');
      if (Array.isArray(saved)) favoriteIds=new Set(saved);
    } catch { /* Favorites still work during this visit. */ }
    for (const card of cards) {
      const toggle=card.querySelector('[data-favorite-toggle]');
      const id=card.dataset.photoId;
      const refresh=()=>{
        const active=favoriteIds.has(id);
        toggle.textContent=active?'♥':'♡';
        toggle.setAttribute('aria-pressed',String(active));
      };
      toggle.hidden=false;
      refresh();
      toggle.addEventListener('click',()=>{
        if (favoriteIds.has(id)) favoriteIds.delete(id);
        else favoriteIds.add(id);
        try { localStorage.setItem(favoritesKey,JSON.stringify([...favoriteIds])); }
        catch { /* A browser may disallow persistent storage. */ }
        refresh();
        if (onlyFavorites.checked) reset();
      });
    }
    onlyFavorites.addEventListener('change',reset);
  }
  const batch = gallery.querySelector('[data-photo-batch]');
  const checks = new Map(cards.map(card=>[card,card.querySelector('[data-batch-check] input')]));

  function updateSelection() {
    if (!batch) return;
    const selected=filtered.filter(card=>checks.get(card).checked).length;
    batch.querySelector('[data-batch-count]').textContent=selected+'枚を選択中';
    batch.querySelector('[data-select-filtered]').disabled=!filtered.length;
    batch.querySelector('[data-clear-photos]').disabled=!selected;
    batch.querySelector('[type="submit"]').disabled=!selected;
  }

  function show() {
    const pageSize = Number(size.value);
    const total = Math.ceil(filtered.length/pageSize);
    const start = page*pageSize;
    const visible = filtered.slice(start,start+pageSize);
    const visibleCards = new Set(visible);
    for (const card of cards) card.hidden = !visibleCards.has(card);
    count.textContent = visible.length?
      (start+1)+'〜'+(start+visible.length)+'枚を表示（全'+filtered.length+'枚）':'該当する写真はありません。';
    if (select.options.length!==total) {
      select.replaceChildren(...Array.from({length:total},(_,index)=>new Option((index+1)+' / '+total,String(index))));
    }
    select.value = String(page);
    pages.hidden = total<=1;
    previous.disabled = page===0;
    next.disabled = page>=total-1;
  }

  const filters=[search,consent,source,type,status,people,size].filter(Boolean);
  let applied=filters.map(field=>field.value);

  function filter(confirmRemoval=false) {
    const query = normalize(search.value);
    const consentValue = consent?.value;
    const matchesFilter = cards.filter(card=>{
      const name = card.dataset.photoName??card.querySelector('img').alt;
      const matchesStatus = !status?.value||(status.value==='bonus'?card.hasAttribute('data-review-bonus'):card.dataset.reviewStatus===status.value);
      const matches = (!onlyFavorites?.checked||favoriteIds.has(card.dataset.photoId))&&normalize(name).includes(query)&&(!consentValue||card.dataset.photoConsentStatus===consentValue)&&
        (!source?.value||card.dataset.photoSource===source.value)&&(!type?.value||card.dataset.photoType===type.value)&&
        matchesStatus&&(!people?.value||card.dataset.reviewPeople===people.value);
      return matches;
    });
    const visible=new Set(matchesFilter);
    if (batch&&confirmRemoval) {
      const removed=cards.filter(card=>checks.get(card).checked&&!visible.has(card)).length;
      if (removed&&!window.confirm('条件を変えると '+removed+'枚の選択が外れます。絞り込みを変更しますか？')) {
        filters.forEach((field,index)=>{ field.value=applied[index]; });
        return;
      }
    }
    if (confirmRemoval) page=0;
    filtered=matchesFilter;
    applied=filters.map(field=>field.value);
    for (const card of cards) {
      const excluded=!visible.has(card);
      if (excluded&&batch) checks.get(card).checked=false;
      card.toggleAttribute('data-photo-excluded',excluded);
    }
    show();
    updateSelection();
  }

  function openPage(index) {
    page = index;
    show();
    controls.scrollIntoView({block:'start'});
  }

  function reset() {
    filter(true);
  }

  search.addEventListener(batch?'change':'input',reset);
  search.addEventListener('keydown',event=>{
    if (event.key==='Enter') { event.preventDefault(); if (batch) reset(); }
  });
  consent?.addEventListener('change',reset);
  source?.addEventListener('change',reset);
  type?.addEventListener('change',reset);
  status?.addEventListener('change',reset);
  people?.addEventListener('change',reset);
  size.addEventListener('change',reset);
  select.addEventListener('change',()=>openPage(Number(select.value)));
  previous.addEventListener('click',()=>openPage(page-1));
  next.addEventListener('click',()=>openPage(page+1));
  if (batch) {
    for (const check of checks.values()) check.closest('[data-batch-check]').hidden=false;
    const selectFiltered = checked=>{
      for (const card of filtered) checks.get(card).checked=checked;
      updateSelection();
    };
    batch.querySelector('[data-select-filtered]').addEventListener('click',()=>selectFiltered(true));
    batch.querySelector('[data-clear-photos]').addEventListener('click',()=>selectFiltered(false));
    gallery.addEventListener('change',event=>{
      if (event.target.closest('[data-batch-check]')) updateSelection();
    });
    const confirm = batch.querySelector('[data-bonus-confirm]');
    if (confirm) batch.elements.action.addEventListener('change',()=>{
      const active=batch.elements.action.value==='bonus';
      confirm.hidden=!active;
      confirm.querySelector('input').required=active;
      confirm.querySelector('input').checked=false;
    });
    batch.hidden=false;
  }
  controls.hidden = false;
  filter();
}

for (const form of document.querySelectorAll('[data-photo-download]')) {
  const count = form.querySelector('[data-download-count]');
  const submit = form.querySelector('button[type="submit"]');
  const clear = form.querySelector('[data-clear-download-selection]');
  const selected = form.querySelectorAll('input[name="photo"]');
  const update = () => {
    const total = Array.from(selected).filter(input=>input.checked).length;
    submit.disabled = total===0;
    clear.disabled = total===0;
    count.textContent = total+'枚を選択中';
  };
  form.addEventListener('change',update);
  clear.addEventListener('click',()=>{
    for (const field of selected) field.checked=false;
    update();
  });
  clear.hidden=false;
  update();
}
