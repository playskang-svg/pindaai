/* 사주핀다AI · 읽는 재미(19차): ① 쉬운 말 풀이(용어 사전) ② 장 끝 의견(👍/👎) ③ 오늘 해볼 것 ④ 자미두수 명반
   본문 글자는 바꾸지 않는다. 용어가 처음 나온 곳(장마다 한 번)을 <span class="glt">로 감싸 누를 수 있게만 한다.
   용어 자료: /js/glossary.gen.js (window.PINDA_GLOSS, 원본은 content/glossary.json) */
(function () {
  'use strict';
  var D = document, W = window;
  if (W.__pindaRead) return; W.__pindaRead = 1;
  var G = W.PINDA_GLOSS || [];
  var $ = function (s, r) { return (r || D).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || D).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ---------- 아래에서 올라오는 설명 시트 ---------- */
  var sh = null, opener = null;
  function closeSheet() {
    if (!sh || sh.hidden) return;
    sh.classList.remove('on'); sh.hidden = true; D.documentElement.classList.remove('gls-on');
    if (opener && opener.focus) { try { opener.focus({ preventScroll: true }); } catch (e) {} } opener = null;
  }
  function openSheet(html, from) {
    if (!sh) {
      sh = D.createElement('div'); sh.className = 'gls'; sh.hidden = true;
      sh.innerHTML = '<div class="gls-bg" data-gls-x></div><div class="gls-box" role="dialog" aria-modal="true" aria-labelledby="gls-t" tabindex="-1"><button type="button" class="gls-x" data-gls-x aria-label="닫기">✕</button><div class="gls-in"></div></div>';
      D.body.appendChild(sh);
      sh.addEventListener('click', function (e) { if (e.target.closest('[data-gls-x]')) closeSheet(); });
    }
    $('.gls-in', sh).innerHTML = html; opener = from || D.activeElement; sh.hidden = false; D.documentElement.classList.add('gls-on');
    requestAnimationFrame(function () { sh.classList.add('on'); try { $('.gls-box', sh).focus({ preventScroll: true }); } catch (e) {} });
  }
  D.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeSheet(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('glt')) { e.preventDefault(); openTerm(e.target); }
  });

  /* ---------- ① 용어 표시 ---------- */
  var IDX = {}, RE = null;
  (function () {
    var keys = [];
    G.forEach(function (g, i) { [g.t].concat(g.aka || []).forEach(function (k) { if (k && !(k in IDX)) { IDX[k] = i; keys.push(k); } }); });
    keys.sort(function (a, b) { return b.length - a.length; });
    if (keys.length) RE = new RegExp(keys.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|'), 'g');
  })();
  var AREA = '.sec, .rb, .kq', BASIS = '.rb, .sx-why', SKIP = 'a, button, .glt, script, style, h2, h3, h4, header, .fbk, .msn, .shr, .tsay b';
  function markChapter(ch) {
    if (!RE || ch._gl) return; ch._gl = 1;
    var seen = {}, tw = D.createTreeWalker(ch, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = tw.nextNode())) { var p = n.parentElement; if (p && n.nodeValue && n.nodeValue.length > 1 && p.closest(AREA) && !p.closest(SKIP)) nodes.push(n); }
    nodes.forEach(function (t) {
      var s = t.nodeValue, basis = !!t.parentElement.closest(BASIS), out = null, at = 0, m; RE.lastIndex = 0;
      while ((m = RE.exec(s))) {
        var i = IDX[m[0]], g = G[i];
        if (seen[i] || (g.in === 'basis' && !basis)) continue;
        if (g.nb && new RegExp('(?:' + g.nb + ')$').test(s.slice(0, m.index))) continue;
        if (g.not && new RegExp('^(?:' + g.not + ')').test(s.slice(m.index + m[0].length))) continue;
        seen[i] = 1; out = out || D.createDocumentFragment();
        if (m.index > at) out.appendChild(D.createTextNode(s.slice(at, m.index)));
        var sp = D.createElement('span'); sp.className = 'glt'; sp.setAttribute('role', 'button'); sp.tabIndex = 0; sp.setAttribute('data-gl', i); sp.title = '쉬운 말 풀이 보기'; sp.textContent = m[0];
        out.appendChild(sp); at = m.index + m[0].length;
      }
      if (!out) return;
      if (at < s.length) out.appendChild(D.createTextNode(s.slice(at)));
      t.parentNode.replaceChild(out, t);
    });
  }
  function markAll(root) { $$('.chap', root || D).forEach(markChapter); }
  function openTerm(el) {
    var g = G[+el.getAttribute('data-gl')]; if (!g) return;
    openSheet('<p class="gls-k">쉬운 말 풀이</p><h3 id="gls-t">' + esc(g.t) + (g.h ? ' <small>' + esc(g.h) + '</small>' : '') + '</h3>' +
      ((g.aka || []).length ? '<p class="gls-a">함께 나오는 말: ' + esc(g.aka.join(' · ')) + '</p>' : '') +
      '<p class="gls-e">' + esc(g.easy) + '</p><p class="gls-l"><b>비유하면</b>' + esc(g.like) + '</p>', el);
  }

  /* ---------- ② 장 끝 의견 ---------- */
  function ctx() { var m = location.pathname.match(/^\/report\/(R[A-Za-z0-9]{21})(?:\/(\d+))?/); return m ? { id: m[1], no: +(m[2] || 1), k: new URLSearchParams(location.search).get('k') || '' } : null; }
  var picked = function (box) { return $$('[data-fb-r][aria-pressed="true"]', box).map(function (b) { return b.getAttribute('data-fb-r'); }); };
  function sendFb(box, vote, done) {
    var c = ctx(), st = $('.fbk-s', box), note = $('[data-fb-note]', box); if (!c) return;
    st.textContent = '보내는 중…';
    fetch('/api/report/feedback', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: c.id, k: c.k, no: c.no, ch: +box.getAttribute('data-fb'), vote: vote, reasons: vote === -1 ? picked(box) : [], note: vote === -1 && note ? note.value : '' }) })
      .then(function (r) { return r.ok; }, function () { return false; })
      .then(function (ok) { st.textContent = ok ? done : '지금은 의견을 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.'; if (ok) box.setAttribute('data-fb-done', vote); });
  }

  /* ---------- ③ 오늘 해볼 것 ---------- */
  var msnKey = function (b, i) { var c = ctx(); return 'pinda_msn:' + (c ? c.id + ':' + c.no : location.pathname) + ':' + i; };
  function msnSet(b, on) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? '✓ 해 보기로 했어요' : '해 볼게요'; }
  function msnInit(root) { $$('[data-msn]', root || D).forEach(function (b, i) { if (b._m) return; b._m = 1; b._i = i; var on = false; try { on = localStorage.getItem(msnKey(b, i)) === '1'; } catch (e) {} msnSet(b, on); }); }

  D.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var gl = t.closest('.glt'); if (gl) { e.preventDefault(); openTerm(gl); return; }
    var fv = t.closest('[data-fb-v]');
    if (fv) { var box = fv.closest('[data-fb]'), v = +fv.getAttribute('data-fb-v');
      $$('[data-fb-v]', box).forEach(function (b) { b.setAttribute('aria-pressed', b === fv ? 'true' : 'false'); });
      $('.fbk-why', box).hidden = v !== -1;
      sendFb(box, v, v === 1 ? '고마워요. 다음 풀이를 다듬는 데 쓸게요.' : '알려 주셔서 고마워요. 사유를 고르면 더 잘 고칠 수 있어요.'); return; }
    var fr = t.closest('[data-fb-r]'); if (fr) { fr.setAttribute('aria-pressed', fr.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); return; }
    var fs = t.closest('[data-fb-send]'); if (fs) { sendFb(fs.closest('[data-fb]'), -1, '의견 고마워요. 이 풀이를 다시 살펴볼게요.'); return; }
    var ms = t.closest('[data-msn]'); if (ms) { var on = ms.getAttribute('aria-pressed') !== 'true'; msnSet(ms, on); try { localStorage.setItem(msnKey(ms, ms._i || 0), on ? '1' : '0'); } catch (e2) {} return; }
    var zc = t.closest('[data-zw]');
    if (zc) { var bd = zc.closest('[data-zw-board]'), no = zc.getAttribute('data-zw');
      $$('.zw-c', bd).forEach(function (b) { b.classList.toggle('sel', b === zc); b.setAttribute('aria-pressed', b === zc ? 'true' : 'false'); });
      $$('[data-zw-d]', bd).forEach(function (d) { d.hidden = d.getAttribute('data-zw-d') !== no; }); }
  });

  /* ---------- ⑤ 말하는 영상(/video/talk/<인물 id>.mp4 가 있을 때만): 사주 풀이 첫 대화창의 선생님 얼굴을 누르면 그 자리에서 작게 재생, 끝나면 사진으로 ---------- */
  function talkInit() {
    var say = $('.report .tsay'); if (!say || say._t || !W.fetch) return; say._t = 1;
    var img = $('img', say), m = img && (img.getAttribute('src') || '').match(/\/img\/(?:p|p-640|teacher-photo)\/([a-z0-9]+)\.webp/); if (!m) return;
    var url = ((W.PINDA_VOICE || {}).talk || '/video/talk/') + m[1] + '.mp4';
    fetch(url, { method: 'HEAD' }).then(function (r) { return r.ok && /^video\//i.test(r.headers.get('content-type') || ''); }, function () { return false; }).then(function (ok) {
      if (!ok) return;
      var wrap = D.createElement('span'); wrap.className = 'tsay-w'; img.parentNode.insertBefore(wrap, img); wrap.appendChild(img);
      var b = D.createElement('button'); b.type = 'button'; b.className = 'tsay-v'; b.setAttribute('aria-label', (img.getAttribute('alt') || '선생님') + ' 인사 영상 보기'); b.innerHTML = '<i aria-hidden="true">▶</i>'; wrap.appendChild(b);
      var vid = null;
      function stop() { if (vid) { try { vid.pause(); } catch (e) {} if (vid.parentNode) vid.parentNode.removeChild(vid); vid = null; } wrap.classList.remove('on'); }
      b.addEventListener('click', function () {
        if (vid) return stop();
        vid = D.createElement('video'); vid.setAttribute('playsinline', ''); vid.setAttribute('webkit-playsinline', ''); vid.preload = 'auto'; vid.src = url;
        vid.addEventListener('ended', stop); vid.addEventListener('error', function () { stop(); if (b.parentNode) b.parentNode.removeChild(b); });
        wrap.insertBefore(vid, b); wrap.classList.add('on');
        var p = vid.play(); if (p && p.catch) p.catch(stop);
      });
      D.addEventListener('visibilitychange', function () { if (D.hidden) stop(); });
    });
  }
  function init(root) { markAll(root); msnInit(root); talkInit(); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () { init(); }); else init();
  D.addEventListener('pinda:preview', function () { setTimeout(init, 0); });   // 미리보기 결과가 화면에 들어온 뒤
  W.PindaRead = { mark: markAll, open: openSheet, close: closeSheet };
})();
