/* Pasang sebagai aplikasi. Hanya aktif di hosting sendiri (https). */
if (!window.claude && !window.AndroidApp && location.protocol.startsWith('http')) {
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
