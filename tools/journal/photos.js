// Wait for the lead photo before fetching other photos within the lazy-load margin.
const lead = document.querySelector('#postBody img');
function revealPhotos() {
  document.querySelectorAll('picture[data-journal] source[data-wait]').forEach(source => source.remove());
}
if (!lead || lead.complete) revealPhotos();
else {
  lead.addEventListener('load', revealPhotos, {once:true});
  lead.addEventListener('error', revealPhotos, {once:true});
  setTimeout(revealPhotos, 2500);
}
