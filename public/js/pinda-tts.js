/* 사주핀다AI · 풀이 음성 듣기: 장마다 '이 장 듣기'를 누르면 그 장의 글을 소리 내어 읽는다.
   기기(브라우저)에 들어 있는 음성(Web Speech API)을 쓴다. 서버·요금 없음, 글은 밖으로 나가지 않는다.
   속도는 0.8~2배 선택(기억함), '이어서 듣기'를 켜면 장이 끝나면 다음 장으로 넘어가 계속 읽는다. */
(function () {
  'use strict';
  var D = document, W = window, S = W.speechSynthesis, R = D.documentElement;
  if (!S || !W.SpeechSynthesisUtterance) return;   // 음성을 못 쓰는 브라우저: 막대는 숨겨 둔 채로 둔다
  var bars = [].slice.call(D.querySelectorAll('[data-tts]'));
  if (!bars.length) return;
  var RK = 'pinda_tts_rate', NK = 'pinda_tts_next', rate = 1, cont = false;
  try { rate = parseFloat(localStorage.getItem(RK)) || 1; cont = localStorage.getItem(NK) === '1'; } catch (e) {}
  var tok = 0, cur = null, items = [], ix = 0, nowEl = null, autoNav = false, keep = null;

  var EMOJI = /[\u{1F000}-\u{1FFFF}☀-➿️‍]/gu;
  var clean = function (t) { return String(t || '').replace(EMOJI, ' ').replace(/\([㐀-鿿·\s]+\)/g, '').replace(/\s+/g, ' ').trim(); };
  /* 긴 글은 문장 끝에서 잘라 110자 안팎 조각으로 읽는다(브라우저가 긴 낭독을 중간에 끊는 문제를 피한다) */
  var parts = function (t) {
    var out = [], cur2 = '';
    (t.match(/[^.!?。…]+[.!?。…]*["”’')\]]*\s*/g) || [t]).forEach(function (s) {
      if (cur2 && cur2.length + s.length > 110) { out.push(cur2.trim()); cur2 = ''; }
      cur2 += s;
    });
    if (cur2.trim()) out.push(cur2.trim());
    return out;
  };
  /* 읽을 것: 장 제목 → 핵심 한 줄 → 본문 문단·목록 → 오늘 해볼 것. 근거 칩·버튼·공유·의견 칸(noprint)은 뺀다 */
  function unitsOf(chap) {
    var out = [], h = chap.querySelector('h2'), no = h && h.querySelector('i'), title = h ? clean(h.textContent.replace(no ? no.textContent : '', '')) : '';
    if (title) out.push({ el: null, parts: [(no ? no.textContent + '. ' : '') + title] });
    [].slice.call(chap.querySelectorAll('.kq>span, p, li')).forEach(function (el) {
      if (el.closest('.noprint, .rb, .tts')) return;
      var t = clean(el.textContent); if (t.length < 2) return;
      if (el.closest('.msn')) t = '오늘 해볼 것. ' + t;
      out.push({ el: el, parts: parts(t) });
    });
    return out;
  }
  var pick = function () { var vs = S.getVoices() || []; for (var i = 0; i < vs.length; i++) if (/^ko/i.test(vs[i].lang)) return vs[i]; return null; };
  var mark = function (el) {
    if (nowEl) nowEl.classList.remove('tts-now');
    nowEl = el; if (!el) return;
    el.classList.add('tts-now'); try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
  };
  var setBtn = function (bar, on) {
    bar.classList.toggle('on', on);
    var b = bar.querySelector('[data-tts-play]'); b.textContent = on ? '⏹ 멈추기' : '🔊 이 장 듣기'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
  };
  function stop() {
    tok++; S.cancel(); mark(null);
    if (cur) setBtn(cur, false); cur = null;
  }
  function say(ps, k, my) {
    if (my !== tok) return;
    if (k >= ps.length) { ix++; return step(my); }
    var u = new W.SpeechSynthesisUtterance(ps[k]), v = pick();
    u.lang = 'ko-KR'; u.rate = rate; if (v) u.voice = v;
    u.onend = function () { say(ps, k + 1, my); };
    u.onerror = function (ev) { if (my === tok && ev.error !== 'interrupted' && ev.error !== 'canceled') stop(); };
    keep = u; S.speak(u);   // keep: 일부 브라우저가 변수에 없는 낭독을 중간에 버린다
  }
  function step(my) {
    if (my !== tok) return;
    if (ix >= items.length) return done();
    mark(items[ix].el); say(items[ix].parts, 0, my);
  }
  function play(bar) {
    stop();
    items = unitsOf(bar.closest('.chap')); if (!items.length) return;
    cur = bar; ix = 0; setBtn(bar, true);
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
      if (cur) { var my = ++tok; S.cancel(); setTimeout(function () { step(my); }, 60); }   // 읽던 문단부터 새 속도로
    } else if (t.matches && t.matches('[data-tts-next]')) {
      cont = t.checked; try { localStorage.setItem(NK, cont ? '1' : '0'); } catch (e) {}
      bars.forEach(function (b) { b.querySelector('[data-tts-next]').checked = cont; });
    }
  });
  W.addEventListener('pagehide', function () { S.cancel(); });
})();
