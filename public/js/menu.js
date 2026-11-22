/* 모바일 햄버거 메뉴 동작 (마크업·스타일: src/pages/menu.js)
   열기: ☰ 버튼 · 닫기: ✕, 배경 누르기, ESC, 뒤로가기 · 열린 동안 뒤 화면 스크롤 잠금, 포커스는 메뉴 안에서만 돈다(aria-expanded 갱신) */
(function () {
  'use strict';
  var D = document, W = window, root = D.getElementById('site-menu');
  if (!root || root._smn) return; root._smn = 1;
  var panel = root.querySelector('.smn-panel'), btns = [].slice.call(D.querySelectorAll('[data-menu-open]'));
  var open = false, pushed = false, last = null;
  function items() { return [].slice.call(panel.querySelectorAll('a[href],button:not([disabled])')).filter(function (e) { return e.getClientRects().length > 0; }); }
  function mark(v) { btns.forEach(function (b) { b.setAttribute('aria-expanded', v ? 'true' : 'false'); b.setAttribute('aria-label', v ? '메뉴 닫기' : '메뉴 열기'); }); }
  function show() {
    if (open) return; open = true; last = D.activeElement;
    root.classList.add('on'); D.documentElement.classList.add('smn-lock'); mark(true); panel.scrollTop = 0;
    try { history.pushState({ smn: 1 }, ''); pushed = true; } catch (e) { pushed = false; }   // 뒤로가기로 닫을 수 있게 기록을 하나 쌓는다
    setTimeout(function () { var x = root.querySelector('.smn-x'); try { (x || panel).focus({ preventScroll: true }); } catch (e) { (x || panel).focus(); } }, 40);
  }
  // back: 닫으면서 쌓아 둔 기록을 되돌릴지(뒤로가기로 닫힌 경우는 이미 되돌아가 있다). then: 닫힌 뒤 할 일(메뉴 안 링크로 이동)
  function hide(back, then) {
    if (!open) { if (then) then(); return; } open = false;
    root.classList.remove('on'); D.documentElement.classList.remove('smn-lock'); mark(false);
    var st = null; try { st = W.history.state; } catch (e) {}
    var need = back && pushed && st && st.smn === 1; pushed = false;   // 지금 기록이 메뉴가 쌓은 것일 때만 되돌린다(뒤로가기로 닫힌 경우·다른 코드가 기록을 바꾼 경우는 건드리지 않는다)
    if (need) {
      var done = false, fin = function () { if (done) return; done = true; W.removeEventListener('popstate', fin); if (then) then(); };
      W.addEventListener('popstate', fin); try { history.back(); } catch (e) { fin(); } setTimeout(fin, 400);
    } else if (then) then();
    if (!then && last && last.focus) { try { last.focus({ preventScroll: true }); } catch (e) { last.focus(); } }
  }
  btns.forEach(function (b) {
    b.addEventListener('click', function (e) { e.preventDefault(); if (open) hide(true); else show(); });
    b.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); b.click(); } });
  });
  root.addEventListener('click', function (e) {
    var t = e.target, c = t.closest ? t.closest('[data-menu-close]') : null;
    if (c) { e.preventDefault(); hide(true); return; }
    var a = t.closest ? t.closest('a[href]') : null;
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button || a.target === '_blank') return;
    e.preventDefault(); var href = a.href, same = a.pathname === W.location.pathname && a.search === W.location.search, hash = a.hash;
    if (same && !hash) { hide(true); return; }   // 지금 보고 있는 화면이면 닫기만
    hide(true, function () {   // 쌓아 둔 기록을 치운 다음 이동(뒤로가기를 두 번 누르지 않게)
      var t = same && hash ? D.getElementById(decodeURIComponent(hash.slice(1))) : null;
      if (!t) { W.location.href = href; return; }
      try { history.replaceState(W.history.state, '', href); } catch (e) {}   // 같은 화면 안 바로가기: 주소만 바꾸고 그 자리로 내려간다
      setTimeout(function () { t.scrollIntoView(); }, 40);
    });
  });
  var x = root.querySelector('.smn-x');
  if (x) x.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); hide(true); } });
  D.addEventListener('keydown', function (e) {
    if (!open) return;
    if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); hide(true); return; }
    if (e.key !== 'Tab') return;
    var f = items(); if (!f.length) { e.preventDefault(); panel.focus(); return; }
    var first = f[0], lastEl = f[f.length - 1], cur = D.activeElement;
    if (!panel.contains(cur)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && (cur === first || cur === panel)) { e.preventDefault(); lastEl.focus(); }
    else if (!e.shiftKey && cur === lastEl) { e.preventDefault(); first.focus(); }
  });
  W.addEventListener('popstate', function () { if (open) hide(false); });
  W.addEventListener('pageshow', function (e) { if (e.persisted && open) hide(false); });   // 뒤로 돌아와 화면이 되살아났을 때 열린 채로 남지 않게
  root.querySelector('.smn-dim').addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });   // 배경을 밀어도 뒤 화면이 움직이지 않게
  if (W.matchMedia) { var mq = W.matchMedia('(min-width:769px)'), onMq = function () { if (mq.matches && open) hide(true); }; if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq); }
  // 스크립트 없이 쓰는 주소(#site-menu)로 들어왔으면 주소를 정리하고 같은 방식으로 연다
  if (W.location.hash === '#site-menu') { try { history.replaceState(null, '', W.location.pathname + W.location.search); } catch (e) {} if (!W.matchMedia || !W.matchMedia('(min-width:769px)').matches) show(); }
})();
