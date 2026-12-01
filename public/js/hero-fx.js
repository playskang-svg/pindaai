/* 사주핀다AI 히어로 v2 동작 (포스터형 상세 /t/<id>·/tojeong 과 홈의 첫 화면). 의존성 없음.
   모양: public/css/dark.css 끝의 'hero v2' 묶음 · 마크업: src/pages/hero.js · 설명: docs/revamp/HERO-FX.md
   진입 연출(밤하늘·구름 걷힘·사진 떠오름·무료 칩)은 CSS 만으로 돈다. 이 파일은 그 위에 얹는 것만 맡는다:
   · 제목 붓글씨: 서버 HTML 의 <h1 data-hv-title> 은 평문이다(검색 로봇·스크립트 없는 환경용). 여기서 글자마다 <span class="hv-c"> 로 감싸 한 글자씩 나오게 하고,
     화면낭독기가 한 문장으로 읽도록 aria-label 을 붙인다. 이 파일이 늦게 뜨면(첫 화면이 그려지고 1초 뒤) 쪼개지 않고 평문 그대로 둔다
   · 금가루·반짝이는 별(작은 점 몇십 개, transform·opacity 만)
   · 사진 패럴랙스: 마우스·손가락·(안드로이드) 기울기에 따라 원판·후광·사진이 서로 다른 깊이로 움직이고, 스크롤하면 배경이 사진보다 느리게 흐른다
   · 화면에 들어올 때 등장(월계관 배지·맡겨 보세요·홈 신년 배너), 화면 밖이면 애니메이션 멈춤
   · 말하는 영상: /video/talk/<인물 id>.mp4 가 있으면 '인사 듣기'를 누를 때 사진 자리에서 영상이 나온다(끝나면 사진으로)
   · 목소리 버튼: /audio/teacher/<인물 id>-hello.mp3 (또는 위 영상)이 있을 때만 사진 아래에 "○○의 인사 듣기"를 붙인다(없으면 아무것도 안 보임)
   · 하단 버튼 손가락 탭 유도 1회, 스크롤 힌트
   '동작 줄이기'(prefers-reduced-motion)나 풀이 연출의 '효과 줄이기'(localStorage pinda_fx.m = 0)면 움직임을 얹지 않는다. 목소리 버튼은 그대로 쓸 수 있다. */
(function () {
  'use strict';
  var W = window, D = document, R = D.documentElement;
  if (W.PindaHero || !D.querySelectorAll) return;
  var heroes = [].slice.call(D.querySelectorAll('.hv'));
  var RM = W.matchMedia ? W.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function fxOff() { try { return (JSON.parse(localStorage.getItem('pinda_fx') || '{}') || {}).m === 0; } catch (e) { return false; } }
  function calm() { return !!(RM && RM.matches) || R.classList.contains('fx-calm') || fxOff(); }
  function mk(tag, cls, html) { var e = D.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function escH(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var IO = W.IntersectionObserver || null;

  /* ---------- 화면에 들어올 때 등장 ---------- */
  var seen = IO ? new IO(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('hv-in'); seen.unobserve(e.target); } }); }, { rootMargin: '0px 0px -9% 0px', threshold: 0.12 }) : null;
  function reveal(el) { if (!el) return; if (!seen || calm()) el.classList.add('hv-in'); else seen.observe(el); }

  /* ---------- 제목: 평문 h1 을 글자마다 감싸 붓글씨 연출로 ---------- */
  function fcp() { try { var e = performance.getEntriesByName('first-contentful-paint')[0]; return e ? e.startTime : 0; } catch (x) { return 0; } }
  function splitTitle(hero) {
    var h = hero.querySelector('[data-hv-title]');
    if (!h || h.classList.contains('hv-split') || h.classList.contains('hv-plain')) return;
    var painted = fcp(), late = painted && W.performance ? performance.now() - painted : 0;
    if (calm() || late > 1000) { h.classList.add('hv-plain'); return; }   // 동작 줄이기이거나 이미 평문 제목이 보인 뒤면 그대로 둔다(다시 사라졌다 나오지 않게)
    var n = 0, label = [], box = mk('span');
    box.setAttribute('aria-hidden', 'true');
    function word(w) {
      var s = mk('span', 'hv-w'), cs = w.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\s\S]/g) || [];
      cs.forEach(function (c) { var e = mk('span', 'hv-c'); e.style.setProperty('--i', n++); e.textContent = c; s.appendChild(e); });
      return s;
    }
    function walk(src, dst) {
      [].slice.call(src.childNodes).forEach(function (nd) {
        if (nd.nodeType === 3) { label.push(nd.nodeValue); nd.nodeValue.split(/(\s+)/).forEach(function (x) { if (x) dst.appendChild(x.trim() ? word(x) : D.createTextNode(' ')); }); }
        else if (nd.nodeType === 1) { if (nd.tagName === 'BR') { label.push(' '); dst.appendChild(D.createElement('br')); } else { var c = nd.cloneNode(false); walk(nd, c); dst.appendChild(c); } }
      });
    }
    walk(h, box);
    if (!n) { h.classList.add('hv-plain'); return; }
    h.setAttribute('aria-label', label.join('').replace(/\s+/g, ' ').trim());
    h.textContent = ''; h.appendChild(box); h.classList.add('hv-split');
    if (late > 60) {   // 늦게 쪼갰으면 그만큼 부제·칩의 등장도 늦춘다(제목이 다 쓰인 뒤에 나오게)
      var te = parseFloat(getComputedStyle(hero).getPropertyValue('--hv-te')) || 1.4;
      hero.style.setProperty('--hv-te', (te + late / 1000).toFixed(2) + 's');
    }
  }

  /* ---------- 금가루 + 반짝이는 별 ---------- */
  function particles(hero) {
    var sky = hero.querySelector('.hv-sky'); if (!sky || calm()) return null;
    var box = mk('div', 'hv-dust'), small = W.innerWidth < 600, n = small ? 14 : 24, m = small ? 9 : 14, r = Math.random, i, el;
    for (i = 0; i < n; i++) {   // 금가루: 천천히 위로 흐른다
      el = D.createElement('i');
      el.style.cssText = '--x:' + (r() * 100).toFixed(1) + '%;--y:' + (10 + r() * 84).toFixed(1) + '%;--s:' + (2.5 + r() * 3.5).toFixed(1) + 'px;--t:' + (9 + r() * 10).toFixed(1) + 's;--d:-' + (r() * 18).toFixed(1) + 's;--o:' + (0.45 + r() * 0.5).toFixed(2) + ';--dx:' + (r() * 70 - 35).toFixed(0) + 'px;--dy:-' + (40 + r() * 90).toFixed(0) + 'px';
      box.appendChild(el);
    }
    for (i = 0; i < m; i++) {   // 별: 제자리에서 반짝
      el = mk('i', 't');
      el.style.cssText = '--x:' + (r() * 100).toFixed(1) + '%;--y:' + (2 + r() * 52).toFixed(1) + '%;--s:' + (2 + r() * 2.5).toFixed(1) + 'px;--t:' + (1.6 + r() * 2.6).toFixed(1) + 's;--d:-' + (r() * 4).toFixed(1) + 's';
      box.appendChild(el);
    }
    sky.appendChild(box);
    return box;
  }

  /* ---------- 패럴랙스: 마우스(깊이감) + 스크롤(배경이 느리게) ----------
     17차: 터치 화면에서는 손가락 위치나 기기 기울기에 반응하지 않는다. 원판·후광·사진·회전목마가 좌우로 따라 움직여 화면이 흔들려 보였다.
     터치에서는 스크롤에 따른 세로 움직임만 남는다(가로 이동 값 cx 는 늘 0). 마우스(PC)는 그대로 */
  var canTranslate = !!(W.CSS && CSS.supports && CSS.supports('translate', '1px 2px'));
  function parallax(hero, dust) {
    if (calm() || !canTranslate || !W.requestAnimationFrame) return { on: function () {} };
    var q = function (s) { return hero.querySelector(s); };
    var stage = q('.hv-stage'), bgi = q('.hv-bgi'), st = q('.hv-st'), wa = q('.hv-wh.a'), wb = q('.hv-wh.b'), halo = q('.hv-halo'), por = stage && stage.querySelector('.pz-portrait'), orbit = q('.hv-orbit');
    var tx = 0, ty = 0, cx = 0, cy = 0, sy = 0, raf = 0, active = true, rect = null;
    function px(v) { return v.toFixed(1) + 'px'; }
    function apply() {
      if (bgi) bgi.style.translate = px(-cx * 8) + ' ' + px(sy * 0.22 - cy * 6);
      if (st) st.style.translate = px(-cx * 4) + ' ' + px(sy * 0.34 - cy * 3);
      if (dust) dust.style.translate = px(cx * 12) + ' ' + px(sy * 0.12 + cy * 9);
      if (wa) wa.style.translate = px(-cx * 13) + ' ' + px(sy * 0.1 - cy * 13);
      if (wb) wb.style.translate = px(-cx * 7) + ' ' + px(sy * 0.05 - cy * 7);
      if (halo) halo.style.translate = px(cx * 4) + ' ' + px(cy * 4);
      if (por) por.style.transform = 'perspective(700px) rotateY(' + (cx * 9).toFixed(2) + 'deg) rotateX(' + (-cy * 9).toFixed(2) + 'deg) translate3d(' + px(cx * 7) + ',' + px(cy * 7) + ',0)';
      if (stage) { stage.style.setProperty('--mx', (50 + cx * 38).toFixed(0) + '%'); stage.style.setProperty('--my', (38 + cy * 34).toFixed(0) + '%'); }
      if (orbit) orbit.style.translate = px(cx * 6) + ' ' + px(sy * -0.04);
    }
    function frame() {
      raf = 0; cx += (tx - cx) * 0.14; cy += (ty - cy) * 0.14; apply();
      if (active && (Math.abs(tx - cx) > 0.003 || Math.abs(ty - cy) > 0.003)) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && active) raf = requestAnimationFrame(frame); }
    function aim(e) {
      var el = stage || hero; if (!rect) rect = el.getBoundingClientRect();
      tx = clamp(((e.clientX - rect.left) / rect.width - 0.5) * (stage ? 1.1 : 2), -1, 1); ty = clamp(((e.clientY - rect.top) / rect.height - 0.5) * (stage ? 1.1 : 2), -1, 1);
      if (stage) stage.classList.add('hv-tilt'); kick();
    }
    function rest() { tx = 0; ty = 0; if (stage) stage.classList.remove('hv-tilt'); kick(); }
    hero.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') aim(e); }, { passive: true });
    hero.addEventListener('pointerdown', function () { rect = null; }, { passive: true });
    ['pointerleave', 'pointercancel', 'pointerup'].forEach(function (ev) { hero.addEventListener(ev, function (e) { if (ev !== 'pointerup' || e.pointerType !== 'mouse') rest(); }, { passive: true }); });
    function onScroll() { rect = null; var y = W.pageYOffset || 0, h = hero.offsetHeight + hero.offsetTop; var v = clamp(y, 0, h); if (v !== sy) { sy = v; kick(); } }
    W.addEventListener('scroll', onScroll, { passive: true }); W.addEventListener('resize', function () { rect = null; }, { passive: true });
    onScroll();
    return { on: function (v) { active = v; if (v) kick(); } };
  }

  /* ---------- 목소리: /audio/teacher/<이름>.mp3 가 있는지 (없는 파일은 앱 화면(html)이 대신 오므로 종류까지 본다) ----------
     window.PINDA_VOICE = { base: '/audio/teacher/', list: 'gi-hello,gi-open', off: true } 로 바꿀 수 있다. list 를 주면 그 이름만 있다고 보고 확인 요청을 보내지 않는다. */
  var VO = W.PINDA_VOICE || {}, VBASE = VO.base || '/audio/teacher/', VCK = 'pinda_voice';
  function vget() { var c = null; try { c = JSON.parse(localStorage.getItem(VCK) || 'null'); } catch (e) {} return c && c.ok && c.no ? c : { ok: {}, no: {} }; }
  function vput(name, ok) { var c = vget(); if (ok) { c.ok[name] = 1; delete c.no[name]; } else { c.no[name] = Date.now(); delete c.ok[name]; } try { localStorage.setItem(VCK, JSON.stringify(c)); } catch (e) {} }
  function isAudio(r) { return r.ok && /^audio\//i.test(r.headers.get('content-type') || ''); }
  function hasVoice(name, cb) {
    if (VO.off || location.protocol === 'file:' || !W.fetch) return cb(false);
    if (VO.list) return cb((',' + String(VO.list).replace(/\s/g, '') + ',').indexOf(',' + name + ',') >= 0);
    var c = vget();
    if (c.ok[name]) return cb(true);
    if (c.no[name] && Date.now() - c.no[name] < 36e5) return cb(false);   // 없던 파일은 1시간 동안 다시 묻지 않는다
    fetch(VBASE + name + '.mp3', { method: 'HEAD' }).then(function (r) { var ok = isAudio(r); vput(name, ok); cb(ok); }, function () { cb(false); });
  }
  /* 말하는 영상: /video/talk/<인물 id>.mp4 (입 모양이 맞는 영상, 소리 포함). 있으면 '인사 듣기'가 사진 자리에서 영상을 틀고, 끝나면 사진으로 돌아온다. 없으면 목소리(mp3)만 */
  var TBASE = VO.talk || '/video/talk/';
  function isVideo(r) { return r.ok && /^video\//i.test(r.headers.get('content-type') || ''); }
  function hasTalk(id, cb) {
    if (VO.off || VO.noTalk || location.protocol === 'file:' || !W.fetch) return cb(false);
    var key = 'talk:' + id, c = vget();
    if (c.ok[key]) return cb(true);
    if (c.no[key] && Date.now() - c.no[key] < 36e5) return cb(false);
    fetch(TBASE + id + '.mp4', { method: 'HEAD' }).then(function (r) { var ok = isVideo(r); vput(key, ok); cb(ok); }, function () { cb(false); });
  }
  function voice(hero) {
    var id = hero.getAttribute('data-hero'), stage = hero.querySelector('.hv-stage');
    if (!id || !stage) return;
    var name = id + '-hello', url = VBASE + name + '.mp3', left = 2, hasA = false, hasV = false;
    function ready() { if (--left === 0 && (hasA || hasV)) build(); }
    hasVoice(name, function (ok) { hasA = ok; ready(); });
    hasTalk(id, function (ok) { hasV = ok; ready(); });
    function build() {
      var full = hero.getAttribute('data-hero-name') || '선생님', short = full.split(' ').pop();
      var btn = mk('button', 'hv-voice', '<i aria-hidden="true"><u></u><u></u><u></u></i><span>' + escH(short) + '의 인사 듣기</span>'), rings = mk('div', 'hv-rings', '<i></i><i></i><i></i>');
      btn.type = 'button'; btn.setAttribute('aria-label', full + '의 인사 듣기'); btn.setAttribute('aria-pressed', 'false'); rings.setAttribute('aria-hidden', 'true');
      if (!calm() && W.performance) btn.style.animationDelay = Math.max(0, 2.4 - performance.now() / 1000).toFixed(2) + 's';   // 사진이 다 떠오른 뒤에 나타난다
      stage.appendChild(rings); stage.appendChild(btn); stage.classList.add('has-voice');
      var label = btn.querySelector('span'), idle = label.textContent, audio = null, blob = false, vid = null, port = stage.querySelector('.pz-portrait');
      function set(on) { btn.classList.remove('busy'); btn.classList.toggle('on', on); stage.classList.toggle('hv-speaking', on); btn.setAttribute('aria-pressed', String(on)); label.textContent = on ? '듣는 중 · 누르면 멈춰요' : idle; }
      function gone() { set(false); vput(name, false); if (btn.parentNode) stage.removeChild(btn); if (rings.parentNode) stage.removeChild(rings); stage.classList.remove('has-voice'); }
      function endTalk() {   // 영상을 치우고 사진으로
        if (vid) { try { vid.pause(); } catch (e) {} if (vid.parentNode) vid.parentNode.removeChild(vid); vid = null; }
        stage.classList.remove('hv-talking'); set(false);
      }
      function talk() {
        if (vid) return endTalk();   // 재생 중에 다시 누르면 멈춘다
        vid = D.createElement('video'); vid.className = 'hv-talk'; vid.setAttribute('playsinline', ''); vid.setAttribute('webkit-playsinline', ''); vid.preload = 'auto';
        vid.setAttribute('aria-label', full + '의 인사 영상');
        vid.addEventListener('playing', function () { stage.classList.add('hv-talking'); set(true); });
        vid.addEventListener('ended', endTalk);
        vid.addEventListener('error', function () { endTalk(); vput('talk:' + id, false); hasV = false; if (hasA) sound(); else gone(); });   // 영상이 안 되면 목소리로
        vid.src = TBASE + id + '.mp4'; (port || stage).appendChild(vid); btn.classList.add('busy');
        var p = vid.play(); if (p && p.catch) p.catch(function () { endTalk(); });
      }
      function sound() {
        if (!audio) {
          audio = new Audio(); audio.preload = 'auto'; audio.volume = 0.95;
          audio.addEventListener('playing', function () { set(true); });
          audio.addEventListener('ended', function () { set(false); });
          audio.addEventListener('pause', function () { set(false); });
          audio.addEventListener('error', function () {   // 바로 재생이 안 되면(부분 요청을 못 받는 서버 등) 통째로 받아서 한 번 더
            if (blob) return gone(); blob = true;
            fetch(url).then(function (r) { if (!isAudio(r)) throw new Error('no voice'); return r.blob(); }).then(function (b) { audio.src = URL.createObjectURL(b); return audio.play(); }).catch(gone);
          });
          audio.src = url;
        }
        if (!audio.paused) { audio.pause(); return; }
        btn.classList.add('busy');
        try { audio.currentTime = 0; } catch (e) {}
        var p = audio.play(); if (p && p.catch) p.catch(function () { btn.classList.remove('busy'); });
      }
      D.addEventListener('visibilitychange', function () { if (!D.hidden) return; if (vid) endTalk(); if (audio && !audio.paused) audio.pause(); });
      btn.addEventListener('click', function () { if (hasV) talk(); else sound(); });
    }
  }

  /* ---------- 하단 버튼 손가락 탭 유도(1회) + 스크롤 힌트 ---------- */
  function hints() {
    if (calm()) return;
    var bar = D.querySelector('.pz-bar'), btn = bar && bar.querySelector('button[data-pz-cta]:not(:disabled)'), home = D.querySelector('.hv-home .hero-cta');
    var host = btn ? btn.parentNode : home, tap = null, sc = null;
    function drop(el) { if (el && el.parentNode) el.parentNode.removeChild(el); }
    if (host) {
      tap = mk('i', 'hv-tap'); tap.setAttribute('aria-hidden', 'true'); host.appendChild(tap);
      tap.addEventListener('animationend', function (e) { if (!e.pseudoElement && e.animationName === 'hv-tap') drop(tap); });
    }
    if (bar && (W.pageYOffset || 0) < 40 && D.documentElement.scrollHeight > W.innerHeight * 1.3) {   // 스크롤 힌트: 하단 바 위에 작은 탭(첫 스크롤에 사라짐)
      sc = mk('i', 'hv-scroll'); sc.setAttribute('aria-hidden', 'true'); (bar.firstElementChild || bar).appendChild(sc);
    }
    function onScroll() { if ((W.pageYOffset || 0) > 30) { drop(tap); drop(sc); W.removeEventListener('scroll', onScroll); } }
    W.addEventListener('scroll', onScroll, { passive: true });
    D.addEventListener('pointerdown', function once() { drop(tap); D.removeEventListener('pointerdown', once); }, { passive: true });
  }

  /* ---------- 홈 배경 영상: 동작 줄이기·데이터 절약이면 받지 않고 첫 장면 그림만, 화면 밖이면 멈춤 ---------- */
  function bgVideo(hero) {
    var v = hero.querySelector('.hv-vid');
    if (!v || calm()) return;
    try { if ((navigator.connection || {}).saveData) return; } catch (e) {}
    v.src = v.getAttribute('data-src'); v.muted = true;
    function go() { var p = v.play && v.play(); if (p && p.catch) p.catch(function () {}); }
    v.addEventListener('playing', function () { v.classList.add('on'); });
    if (IO) new IO(function (es) { if (es[0].isIntersecting) go(); else v.pause(); }).observe(v); else go();
  }

  /* ---------- 시작 ---------- */
  heroes.forEach(function (hero) {
    splitTitle(hero); bgVideo(hero);
    var dust = particles(hero), plx = parallax(hero, dust);
    reveal(hero.querySelector('.pz-badges')); reveal(hero.querySelector('.pz-lead'));
    if (IO) new IO(function (es) { var on = es[0].isIntersecting; hero.classList.toggle('hv-off', !on); plx.on(on); }, { rootMargin: '80px 0px 80px 0px' }).observe(hero);
    voice(hero);
  });
  [].forEach.call(D.querySelectorAll('.hv-home + .season-w .season'), reveal);
  if (heroes.length) hints();
  W.PindaHero = { version: '1.3.0', calm: calm, hasVoice: hasVoice, hasTalk: hasTalk };
})();
