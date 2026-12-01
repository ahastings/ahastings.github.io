// Reuse the portfolio's existing public analytics tag; never send calculator inputs.
(() => {
  if (!['armanhastings.com', 'www.armanhastings.com'].includes(location.hostname)) return;
  if (!new Set(['/gematria/','/gematria/index.html','/gematria/guide/','/gematria/guide/index.html','/gematria/feedback/','/gematria/feedback/index.html','/gematria/dates/','/gematria/dates/index.html']).has(location.pathname)) return;
  if (/^\/gematria\/workbench(?:\/|$)/.test(location.pathname)) return;
  if (location.search || location.hash) return;
  const denied = [navigator.doNotTrack, navigator.msDoNotTrack, window.doNotTrack]
    .some(value => value === true || ['1', 'yes'].includes(String(value).toLowerCase()));
  if (denied || navigator.globalPrivacyControl === true) return;
  if (document.querySelector('script[src^="https://static.cloudflareinsights.com/beacon.min.js"]')) return;
  const beacon = document.createElement('script');
  beacon.type = 'module';
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  // Public site tag already used by armanhastings.com; not an API credential.
  beacon.dataset.cfBeacon = JSON.stringify({token:'2662871792c54b68ad1b04953e2fce45'});
  document.head.appendChild(beacon);
})();
