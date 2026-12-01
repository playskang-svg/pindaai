/* 사주핀다AI 홈 첫 화면 '등장 영상' 동작. 의존성 없음.
   마크업: src/pages/hero.js heroMovie() · 모양: public/css/dark.css 끝 'hero movie' · 설명: docs/revamp/HERO-FX.md 7장
   · 인물은 방문마다 번갈아 나온다(첫 방문은 무작위, localStorage pinda_mv). 문구는 그 인물의 줄 가운데 무작위
   · 재생: 첫 장면 그림 위에서 소리 없이 한 번. 얼굴 클로즈업(끝나기 1.9초 전)에 한 줄과 버튼이 나오고, 끝나면 마지막 장면에 멈춘다
   · 영상 없이 마지막 클로즈업 그림 + 글로 보이는 경우: 동작 줄이기·효과 줄이기(pinda_fx.m=0)·데이터 절약, 자동 재생이 막혔을 때, 3.5초 안에 재생이 시작되지 않을 때
   · 화면 밖이면 멈추고 돌아오면 이어서 재생한다
   · 훅 띠: 서버가 쓴 날(한국 시간)과 지금 날이 다르면(자정 직후 캐시·정적 사본) 날짜 없는 문구로 바꾼다 */
(function () {
  'use strict';
  var W = window, D = document, R = D.documentElement;
  if (W.PindaMv) return;
  // 한국 시간 오늘의 일주 번호(甲子=0). src/pages/hero.js dayNow() 와 같은 식(src/engine/pillars.js dayPillarIndex)
  function dayIdx(t) { return ((Math.floor((t + 9 * 3600e3) / 864e5) + 2440637) % 60 + 60) % 60; }
  W.PindaMv = { version: 1, dayIdx: dayIdx };

  function hook() {
    [].forEach.call(D.querySelectorAll('a[data-di]'), function (a) {   // 훅 띠와 첫 화면 '오늘의 운세' 알약
      if (+a.getAttribute('data-di') === dayIdx(Date.now())) return;
      var b = a.querySelector('b');
      a.textContent = (a.getAttribute('data-any') || '') + ' ';
      if (b) a.appendChild(b);
      a.removeAttribute('data-di');
    });
  }
  hook();
  D.addEventListener('visibilitychange', function () { if (!D.hidden) hook(); });

  var S = D.querySelector('[data-mv]');
  if (!S) { R.classList.remove('mvx'); return; }
  // 머리 스크립트가 4초를 기다리다 html.mvx 를 이미 뗐다면(이 파일이 늦게 옴) 서버가 그린 완성 화면을 그대로 둔다(글이 보이는 채로 영상이 처음부터 다시 시작되지 않게)
  if (!R.classList.contains('mvx')) return;
  var v = S.querySelector('.mv-v'), q = S.querySelector('[data-mv-q]'), data = null;
  try { data = JSON.parse(S.querySelector('[data-mv-data]').textContent); } catch (e) {}
  function ls(k, val) { try { if (val === undefined) return localStorage.getItem(k); localStorage.setItem(k, val); } catch (e) {} return null; }

  // 이번 방문의 인물과 문구
  var cast = (data && data.cast) || [], n = cast.length, last = parseInt(ls('pinda_mv'), 10);
  var i = !n ? -1 : last >= 0 && last < n ? (last + 1) % n : Math.floor(Math.random() * n), c = cast[i];
  if (c) {
    ls('pinda_mv', String(i));
    var lines = c.lines || [], t = lines[Math.floor(Math.random() * lines.length)];
    if (t && q) { q.textContent = ''; String(t).split('|').forEach(function (x) { var s = D.createElement('span'); s.textContent = x; q.appendChild(s); }); }
  }

  var id = c ? c.id : '', done = false, started = false, timer = 0;
  function fin() { if (done) return; done = true; S.classList.add('mv-on', 'mv-end'); R.classList.remove('mvx'); }
  function still() {   // 영상 없이 마지막 클로즈업 그림 + 글
    clearTimeout(timer);
    if (v && id) v.poster = '/img/hero-' + id + '-1.webp';
    if (v && v.getAttribute('src')) { try { v.pause(); } catch (e) {} v.removeAttribute('src'); try { v.load(); } catch (e) {} }
    fin();
  }
  var RM = !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches), fx = false, save = false;
  try { fx = (JSON.parse(ls('pinda_fx') || '{}') || {}).m === 0; } catch (e) {}
  try { save = !!(navigator.connection || {}).saveData; } catch (e) {}
  if (!v || !id || !v.play || RM || fx || save || R.classList.contains('fx-calm')) { still(); return; }

  v.poster = '/img/hero-' + id + '-0.webp';
  v.muted = true; v.defaultMuted = true;
  v.src = '/video/hero-' + id + '.mp4';
  S.classList.add('mv-on');
  timer = setTimeout(function () { if (!started) still(); }, 3500);
  v.addEventListener('playing', function () { started = true; clearTimeout(timer); });
  setTimeout(fin, 8000);   // 재생이 시작된 뒤 끊겨도 한 줄과 버튼은 8초 안에 보인다
  v.addEventListener('timeupdate', function () { if (v.currentTime >= (v.duration || 6) - 1.9) fin(); });
  v.addEventListener('ended', fin);
  v.addEventListener('error', function () { if (started) fin(); else still(); });
  function go() {
    if (v.ended || !v.getAttribute('src')) return;
    var p = v.play();
    if (p && p.catch) p.catch(function () { if (!started) still(); });
  }
  if (W.IntersectionObserver) new IntersectionObserver(function (es) { if (es[0].isIntersecting) go(); else if (!v.paused) v.pause(); }).observe(S);
  else go();
})();
