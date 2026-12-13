const since = document.querySelector('time.since');
if (since) {
  const midnight = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  document.querySelector('#days').textContent = Math.floor((midnight - Date.parse(since.dateTime)) / 86400000);
}
