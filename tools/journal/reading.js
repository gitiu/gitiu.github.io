function commentTheme() {
  return {light:'github-light',dark:'dark-blue',auto:'preferred-color-scheme'}[root.dataset.colorMode];
}
function updateComments() {
  document.querySelector('.utterances-frame')?.contentWindow.postMessage(
    {type:'set-theme',theme:commentTheme()}, 'https://utteranc.es');
}
toggle.addEventListener('click', updateComments);
system.addEventListener('change', updateComments);
const comments = document.querySelector('#cmButton');
if (comments) comments.addEventListener('click', () => {
  const container = document.querySelector('#comments');
  const script = document.createElement('script');
  script.src = 'https://utteranc.es/client.js';
  script.setAttribute('repo', comments.dataset.repo);
  script.setAttribute('issue-term', 'title');
  script.setAttribute('theme', commentTheme());
  script.crossOrigin = 'anonymous';
  script.async = true;
  comments.disabled = true;
  comments.textContent = '正在加载评论…';
  script.onerror = () => {
    comments.disabled = false;
    comments.textContent = '重新加载评论';
    script.remove();
  };
  script.onload = () => { comments.hidden = true; };
  container.append(script);
});
