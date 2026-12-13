document.querySelectorAll('#postBody pre').forEach(pre => {
  const bar = document.createElement('div');
  bar.className = 'code-tools';
  const button = document.createElement('button');
  button.className = 'gitiu-control';
  button.textContent = '复制代码';
  const feedback = document.createElement('span');
  feedback.className = 'copy-feedback';
  feedback.setAttribute('role','status');
  bar.append(feedback, button);
  pre.before(bar);
  button.addEventListener('click', async () => {
    feedback.textContent = '正在复制…';
    try {
      await navigator.clipboard.writeText(pre.textContent);
      feedback.textContent = '已复制';
    } catch {
      const selection = getSelection();
      selection.selectAllChildren(pre);
      if (document.execCommand('copy')) {
        feedback.textContent = '已复制';
        selection.removeAllRanges();
      } else feedback.textContent = '请手动复制';
    }
    setTimeout(() => { feedback.textContent = ''; }, 2200);
  });
});
