const toc = document.querySelector('.toc-icon');
if (toc) {
  const list = document.querySelector('#chapters');
  const close = () => {
    list.hidden = true;
    toc.setAttribute('aria-expanded', 'false');
    toc.setAttribute('aria-label', '文章目录');
  };
  toc.addEventListener('click', () => {
    if (!list.hidden) return close();
    list.hidden = false;
    toc.setAttribute('aria-expanded', 'true');
    toc.setAttribute('aria-label', '收起目录');
  });
  document.querySelectorAll('#postBody :is(h1,h2,h3,h4,h5,h6)').forEach((heading,i) => {
    const link = document.createElement('a');
    const slug = heading.textContent.trim().replace(/\s+/g, '-').toLowerCase() || 'chapter';
    if (!heading.id) heading.id = document.getElementById(slug) ? slug + '-' + i : slug;
    link.href = '#' + encodeURIComponent(heading.id);
    link.textContent = heading.textContent;
    link.addEventListener('click', close);
    list.append(link);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !list.hidden) { close(); toc.focus(); }
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.contents')) close();
  });
}
