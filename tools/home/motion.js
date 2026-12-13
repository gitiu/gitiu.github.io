const scenery = document.querySelector('.cover');
const motion = document.querySelector('#motion');
function setStill(still) {
  scenery.classList.toggle('still', still);
  motion.setAttribute('aria-label', motion.title = still ? '播放风景动画' : '暂停风景动画');
}
try { setStill(localStorage.getItem('journal-still') === '1'); } catch {}
motion.hidden = false;
motion.addEventListener('click', () => {
  const still = !scenery.classList.contains('still');
  setStill(still);
  try { localStorage.setItem('journal-still', still ? '1' : '0'); } catch {}
});
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => scenery.classList.toggle('away', !entry.isIntersecting)).observe(scenery);
}
