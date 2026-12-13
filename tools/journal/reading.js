const comments = document.querySelector('#cmButton');
if (comments) {
  const host = 'https://giscus.app';
  const container = document.querySelector('#comments');
  const status = document.querySelector('#comment-status');
  const theme = () => ({light:'light',dark:'dark_dimmed',auto:'preferred_color_scheme'}[root.dataset.colorMode]);
  const frame = () => container.querySelector('iframe.giscus-frame');
  let timer, observer, started = false, failed = false;
  function retry() {
    clearTimeout(timer);
    failed = true;
    comments.disabled = false;
    comments.textContent = '重新加载评论';
    status.textContent = '评论暂时无法加载。你也可以在 GitHub 阅读或回复历史留言。';
  }
  function updateComments() {
    frame()?.contentWindow.postMessage({giscus:{setConfig:{theme:theme()}}}, host);
  }
  toggle.addEventListener('click', updateComments);
  system.addEventListener('change', updateComments);
  window.addEventListener('message', event => {
    const current = frame();
    if (event.origin !== host || !current || event.source !== current.contentWindow) return;
    const message = event.data?.giscus;
    if (!message) return;
    if (message.error && !/Discussion not found/i.test(message.error)) {
      retry();
      return;
    }
    if (!failed && message.resizeHeight > 0 && comments.disabled) {
      clearTimeout(timer);
      comments.disabled = false;
      comments.textContent = '刷新评论';
      comments.classList.add('loaded');
      status.textContent = '';
      updateComments();
    }
  });
  function loadComments() {
    observer?.disconnect();
    started = true;
    failed = false;
    clearTimeout(timer);
    const script = document.createElement('script');
    script.src = host + '/client.js';
    const issue = comments.dataset.issue;
    Object.assign(script.dataset, {
      repo:comments.dataset.repo, repoId:'R_kgDONGyCJA',
      category:'Announcements', categoryId:'DIC_kwDONGyCJM4DNV_k',
      mapping:issue ? 'specific' : 'pathname',
      term:issue ? 'Gitiu Blog · Post #' + issue : '',
      strict:'1', reactionsEnabled:'1', emitMetadata:'0', inputPosition:'top',
      theme:theme(), lang:'zh-CN'
    });
    script.crossOrigin = 'anonymous';
    script.async = true;
    comments.classList.remove('loaded');
    comments.disabled = true;
    comments.textContent = '正在加载评论…';
    status.textContent = '';
    script.onerror = () => { if (container.contains(script)) retry(); };
    timer = setTimeout(retry, 15000);
    container.replaceChildren(script);
  }
  comments.addEventListener('click', loadComments);
  // On longer pages fetch before the reader reaches the end. Don't compete with first paint.
  if (!navigator.connection?.saveData && 'IntersectionObserver' in window) {
    window.addEventListener('load', () => setTimeout(() => {
      if (started) return;
      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && !started) loadComments();
      }, {rootMargin:'480px 0px'});
      observer.observe(comments);
    }, 1200), {once:true});
  }
}
