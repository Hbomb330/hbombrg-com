/* HBOMB V4.0.2 — restores Alpha 2 PR #36 download-click markers. */
(function () {
  'use strict';
  const files = new Set([
    'Blue-Wave-4.1-Windows.zip',
    'Blue-Wave-V4.zip',
    'HBOMB-Media-Player-1.6.4-Fullscreen-Test.zip',
    'HBOMB-Media-Player-1.7-Chrome-Edition-Windows.zip',
    'HBOMB-Weather-1.1.6-Portable.zip',
    'HBOMB.Notepad.Setup.1.3.0.exe',
    'HBOMB.Time.Core.Setup.2.3.0.exe',
  ]);
  function record(event) {
    if (!event.isTrusted || (event.type === 'auxclick' && event.button !== 1)) return;
    if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
    const link = event.target?.closest?.('a[href]');
    if (!link) return;
    try {
      const url = new URL(link.href);
      if (url.origin !== 'https://github.com' ||
          !url.pathname.startsWith('/Hbomb330/hbombrg-com/releases/download/')) return;
      const file = url.pathname.split('/').pop();
      if (!files.has(file)) return;
      fetch('/analytics/download-click/' + encodeURIComponent(file) + '.txt', {
        method: 'GET', keepalive: true, cache: 'no-store',
        credentials: 'omit', referrerPolicy: 'no-referrer'
      }).catch(() => {});
    } catch (_) {
      // Analytics must never block the original release navigation.
    }
  }
  document.addEventListener('click', record);
  document.addEventListener('auxclick', record);
})();
