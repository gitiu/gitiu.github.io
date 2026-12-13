const copySite = document.querySelector('#copy-site');
copySite?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText("name: Gitiu's Blog\nurl: https://www.gitiu.com/\navatar: https://www.gitiu.com/logos/gitiu-neighbor.svg\ndesc: 谁能预测未来!");
    copySite.textContent = '已复制';
  } catch {
    document.querySelector('.friend-application').open = true;
    copySite.textContent = '请手动复制';
  }
});
