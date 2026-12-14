const form = document.querySelector('.gitiu-archive-search');
const input = form.querySelector('input');
const filters = [...document.querySelectorAll('#taglabel button')];
const rows = [...document.querySelectorAll('.lists')].map(el => ({
  el, title: el.querySelector('.listTitle').textContent.toLocaleLowerCase(),
  labels: JSON.parse(el.dataset.labels)
}));

function filterArchive(preview) {
  let value = '';
  try { value = decodeURIComponent(location.hash.slice(1)); } catch {}
  const params = new URLSearchParams(location.search);
  const category = preview === undefined && filters.find(btn => btn.dataset.label === value);
  const query = preview ?? params.get('q') ?? (category ? '' : value);
  const selected = query ? null : category || filters[0];
  if (preview === undefined) input.value = query;
  const needle = query.toLocaleLowerCase();
  let count = 0;
  for (const row of rows) {
    const matches = query ? row.title.includes(needle) :
      selected === filters[0] || row.labels.includes(selected.dataset.label);
    row.el.hidden = !matches;
    if (matches) count++;
  }
  for (const filter of filters) filter.setAttribute('aria-pressed', String(filter === selected));
  for (const group of document.querySelectorAll('.archive-group')) {
    group.hidden = !group.querySelector('.lists:not([hidden])');
  }
  document.querySelector('.notFind').hidden = count > 0;
  document.querySelector('[role=status]').textContent = query ? '找到 ' + count + ' 条记录' : '共 ' + count + ' 条记录';
}
form.addEventListener('submit', event => {
  event.preventDefault();
  const query = input.value.trim();
  const url = location.pathname + (query ? '?q=' + encodeURIComponent(query) : '');
  if (url !== location.pathname + location.search + location.hash) history.pushState(null, '', url);
  if (mobileMenu.matches) input.blur();
  filterArchive();
});
input.addEventListener('input', event => {
  if (!event.isComposing) filterArchive(input.value.trim());
});
input.addEventListener('compositionend', () => filterArchive(input.value.trim()));
input.addEventListener('search', () => {
  if (!input.value && (location.search || location.hash)) form.requestSubmit();
});
filters.forEach(btn => btn.addEventListener('click', () => {
  history.pushState(null, '', location.pathname + '#' + encodeURIComponent(btn.dataset.label));
  filterArchive();
}));
window.addEventListener('popstate', () => filterArchive());
window.addEventListener('hashchange', () => filterArchive());
filterArchive();

if (new URLSearchParams(location.search).has('search')) input.focus();
