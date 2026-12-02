/* 사주핀다AI · 풀이 음성 듣기: 장마다 '이 장 듣기'를 누르면 그 장의 글을 소리 내어 읽는다.
   서버 낭독(data-tts-srv 가 있을 때): 그 풀이 선생님의 목소리·말투(MonoGPT TTS)로 문단마다 받아 이어서 튼다. 다음 문단은 미리 받아 둔다.
   기기(브라우저) 음성은 쓰지 않는다(2026-12-02 사용자 "음성의 질": 기계음이 섞이면 유료 풀이 품질이 깨짐). 서버 낭독이 없으면 막대를 숨긴 채로 두고,
   문단 하나를 못 받으면 한 번 다시 받고, 또 안 되면 멈춘다.
   속도는 0.8~2배 선택(기억함), '이어서 듣기'를 켜면 장이 끝나면 다음 장으로 넘어가 계속 읽는다. */
(function () {
  'use strict';
  var D = document, W = window, R = D.documentElement;
  var cfg = D.querySelector('[data-tts-srv]'), srv = !!cfg;
  if (!srv) return;   // 선생님 목소리(서버)가 없으면 막대는 숨겨 둔 채로 둔다
  var bars = [].slice.call(D.querySelectorAll('[data-tts]'));
  if (!bars.length) return;
  var RK = 'pinda_tts_rate', NK = 'pinda_tts_next', rate = 1, cont = false;
  try { rate = parseFloat(localStorage.getItem(RK)) || 1; cont = localStorage.getItem(NK) === '1'; } catch (e) {}
  var tok = 0, cur = null, q = [], ix = 0, nowEl = null, autoNav = false, au = null, memo = {};
  var SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

  var EMOJI = /[\u{1F000}-\u{1FFFF}☀-➿️‍]/gu;
  // 괄호 안(한자·간지·영문·보충 설명)과 이상한 기호는 읽지 않는다(2026-12-02 사용자 "괄호 안에 문자나 이상한건 읽지말고 넘겨"). 서버 report-tts.js PAREN 과 같은 규칙
  var PAREN = /\([^()]*\)|（[^（）]*）|\[[^\[\]]*\]|［[^［］]*］|【[^【】]*】|〔[^〔〕]*〕/g;
  var clean = function (t) { return String(t || '').replace(EMOJI, ' ').replace(PAREN, ' ').replace(/[^\p{L}\p{N}\s.,!?…%'"“”‘’]/gu, ' ').replace(/\s+([.,!?…])/g, '$1').replace(/\s+/g, ' ').trim(); };
  /* 긴 글은 문장 끝에서 잘라 max 자 안팎 조각으로 읽는다(서버가 한 번에 받는 양) */
  var parts = function (t, max) {
    var out = [], c = '';
    (t.match(/[^.!?。…]+[.!?。…]*["”’')\]]*\s*/g) || [t]).forEach(function (s) {
      if (c && c.length + s.length > max) { out.push(c.trim()); c = ''; }
      c += s;
    });
    if (c.trim()) out.push(c.trim());
    return out;
  };
  /* 읽을 것: 장 제목 → 핵심 한 줄 → 본문 문단·목록 → 오늘 해볼 것. 근거 칩·버튼·공유·의견 칸(noprint)은 뺀다 */
  function queueOf(chap) {
    var out = [], h = chap.querySelector('h2'), no = h && h.querySelector('i'), title = h ? clean(h.textContent.replace(no ? no.textContent : '', '')) : '';
    if (title) out.push({ el: null, t: (no ? no.textContent + '. ' : '') + title });
    [].slice.call(chap.querySelectorAll('.kq>span, p, li')).forEach(function (el) {
      if (el.closest('.noprint, .rb, .tts')) return;
      var t = clean(el.textContent); if (t.length < 2) return;
      if (el.closest('.msn')) t = '오늘 해볼 것. ' + t;
      parts(t, 280).forEach(function (p) { out.push({ el: el, t: p }); });
    });
    return out;
  }
  var mark = function (el) {
    if (nowEl === el) return;
    if (nowEl) nowEl.classList.remove('tts-now');
    nowEl = el; if (!el) return;
    el.classList.add('tts-now'); try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
  };
  var setBtn = function (bar, on, wait) {
    bar.classList.toggle('on', on);
    var b = bar.querySelector('[data-tts-play]'); b.textContent = !on ? '🔊 이 장 듣기' : wait ? '⏳ 목소리 준비 중…' : '⏹ 멈추기'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
  };
  var audio = function () { if (!au) { au = new Audio(); au.preload = 'auto'; } return au; };
  /* 문단 하나의 목소리 파일(같은 글은 한 번만 받는다) */
  function fetchPart(i) {
    var t = q[i] && q[i].t; if (!t || !srv) return null;
    if (!memo[t]) {
      memo[t] = fetch('/api/report/tts', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: cfg.dataset.id, k: cfg.dataset.k, no: +cfg.dataset.no || 1, t: t }) })
        .then(function (r) { if (!r.ok) { if (r.status === 503) srv = false; var e = new Error('tts ' + r.status); e.status = r.status; throw e; } return r.blob(); })
        .then(function (b) { return URL.createObjectURL(b); });
      memo[t].catch(function () { delete memo[t]; });
    }
    return memo[t];
  }
  function stop() {
    tok++; mark(null);
    if (au) { au.onended = au.onerror = null; au.pause(); }
    if (cur) setBtn(cur, false); cur = null;
  }
  function step(my) {
    if (my !== tok) return;
    if (ix >= q.length) return done();
    var it = q[ix], bar = cur, next = function () { if (my !== tok) return; ix++; step(my); };
    mark(it.el);
    if (!srv) return stop();
    var p = fetchPart(ix); fetchPart(ix + 1); fetchPart(ix + 2);
    var waitT = setTimeout(function () { if (my === tok && bar) setBtn(bar, true, true); }, 300);
    p.then(function (url) {
      clearTimeout(waitT); if (my !== tok) return; setBtn(bar, true);
      var a = audio(), fail = function () { if (my === tok) { a.onended = a.onerror = null; next(); } };   // 소리 파일이 깨졌으면 그 문단만 건너뜀
      a.onended = next; a.onerror = fail;
      a.src = url; a.defaultPlaybackRate = rate; a.playbackRate = rate;
      var pr = a.play(); if (pr && pr.catch) pr.catch(function (e) { if (e && e.name !== 'AbortError') fail(); });
    }, function (e) { clearTimeout(waitT); if (my !== tok) return; if (e && e.status === 403) { setBtn(bar, true); return next(); } if (!it.retry) { it.retry = 1; return step(my); } stop(); });   // 403: 그림 설명처럼 풀이 본문이 아닌 짧은 글 → 건너뜀. 그 밖의 오류는 한 번 다시 받고, 또 안 되면 멈춤
  }
  function play(bar) {
    stop();
    q = queueOf(bar.closest('.chap')); if (!q.length) return;
    cur = bar; ix = 0; setBtn(bar, true);
    if (srv) { var a = audio(); a.src = SILENT; var pr = a.play(); if (pr && pr.catch) pr.catch(function () {}); }   // 누른 순간에 소리를 열어 둔다(휴대폰은 나중의 재생을 막는다)
    var my = ++tok; setTimeout(function () { step(my); }, 60);
  }
  function done() {
    var nb = cur && bars[bars.indexOf(cur) + 1]; stop();
    if (!cont || !nb) return;
    if (R.classList.contains('bk-on') && !R.classList.contains('bk-all')) {   // 책장 모양이면 다음 쪽으로 넘긴다
      var pg = nb.closest('.pg'), btn = D.querySelector('[data-bk-next]'), g = 0;
      autoNav = true; while (pg && !pg.classList.contains('is-on') && btn && !btn.disabled && g++ < 4) btn.click(); autoNav = false;
    }
    play(nb);
  }

  bars.forEach(function (bar) {
    bar.hidden = false;
    bar.querySelector('[data-tts-rate]').value = String(rate);
    bar.querySelector('[data-tts-next]').checked = cont;
  });
  D.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-tts-play]');
    if (b) { var bar = b.closest('[data-tts]'); if (cur === bar) stop(); else play(bar); return; }
    if (!autoNav && cur && ev.target.closest && ev.target.closest('[data-bk-next],[data-bk-prev],[data-bk-list] button,[data-rv],[data-bk-all]')) stop();   // 사람이 쪽을 넘기면 읽기를 멈춘다
  }, true);
  D.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.matches && t.matches('[data-tts-rate]')) {
      rate = parseFloat(t.value) || 1; try { localStorage.setItem(RK, String(rate)); } catch (e) {}
      bars.forEach(function (b) { b.querySelector('[data-tts-rate]').value = String(rate); });
      if (!cur) return;
      if (au && au.src && !au.paused) { au.defaultPlaybackRate = rate; au.playbackRate = rate; return; }   // 선생님 목소리: 그대로 빠르기만 바꾼다
      var my = ++tok; setTimeout(function () { step(my); }, 60);   // 아직 받는 중이면 읽던 문단부터 새 속도로
    } else if (t.matches && t.matches('[data-tts-next]')) {
      cont = t.checked; try { localStorage.setItem(NK, cont ? '1' : '0'); } catch (e) {}
      bars.forEach(function (b) { b.querySelector('[data-tts-next]').checked = cont; });
    }
  });
  W.addEventListener('pagehide', function () { stop(); });
})();
