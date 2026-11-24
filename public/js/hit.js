/* 유입 집계: 탭 세션마다 한 번, 어디서 들어와 어느 페이지에 닿았는지만 보낸다(src/traffic.js). 쿠키·기기 정보는 보내지 않는다 */
(function () {
  try {
    if (sessionStorage.getItem('pd_hit')) return;
    sessionStorage.setItem('pd_hit', '1');
    var u = new URLSearchParams(location.search);
    var b = JSON.stringify({ r: (document.referrer || '').slice(0, 300), s: u.get('utm_source') || '', m: u.get('utm_medium') || '', p: location.pathname.slice(0, 120) });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/hit', new Blob([b], { type: 'application/json' }));
    else fetch('/api/hit', { method: 'POST', body: b, keepalive: true, headers: { 'content-type': 'application/json' } });
  } catch (e) {}
})();
