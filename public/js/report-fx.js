/* 핀다AI 풀이 프리미엄 연출 · report-fx.js  (짝: /css/report-premium.css · 의존성 없음)
   연결 방법: docs/revamp/PREMIUM-FX.md · 그림 소재: docs/revamp/FX-ASSETS.md
   - 기존 풀이·미리보기 마크업(.pt .hb .chap .sec .rb .tsay .toc.lock .dt .cal [data-report-order])을 그대로 읽어 연출을 입힌다. 마크업은 고치지 않아도 된다.
   - 미리보기처럼 나중에 끼워 넣는 조각은 MutationObserver 가 알아서 다시 훑는다(직접 부르려면 PindaFX.scan(el)).
   - 글은 처음부터 문서에 다 들어 있고 "보이는 것"만 늦춘다 → 화면낭독기·검색·복사는 그대로.
   - 소리는 Web Audio 합성(파일 없음). 첫 터치 뒤에만 나고, 효과음 기본 켜짐·배경음 기본 꺼짐. 설정은 localStorage('pinda_fx').
   - 효과 줄이기 버튼 또는 prefers-reduced-motion 이면 움직임을 모두 끄고 글을 바로 보여 준다. */
(function () {
  'use strict';
  var W = window, D = document, R = D.documentElement;
  if (W.PindaFX || !D.querySelector || !W.requestAnimationFrame || !R.classList) return;
  var SCRIPT = D.currentScript || null;
  // 설정 읽기: <script data-fx-assets=".."> 속성 → window.PINDA_FX = { assets: '..' } → 기본값 (data-fx-assets-v 는 assetsV 처럼 낙타 표기)
  function attr(n, d) {
    var v = SCRIPT && SCRIPT.getAttribute ? SCRIPT.getAttribute(n) : null, g = W.PINDA_FX;
    if (v == null && g) { v = g[n.replace(/^data-fx-/, '').replace(/-(\w)/g, function (m, c) { return c.toUpperCase(); })]; }
    return v == null ? d : String(v);
  }

  /* ---------- 작은 도구 ---------- */
  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function mk(tag, cls, html) { var e = D.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function txt(e) { return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function escH(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function later(fn, ms) { return setTimeout(fn, ms); }
  function ours(n) { return n.nodeType === 1 && typeof n.className === 'string' && /(^|\s)fx-/.test(n.className); }

  /* ---------- 설정: s 효과음 · b 배경음 · m 연출(0 = 효과 줄이기) ---------- */
  var KEY = 'pinda_fx', RM = W.matchMedia ? W.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var cfg = (function () { var o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {} return { s: o.s === 0 ? 0 : 1, b: o.b === 1 ? 1 : 0, m: o.m === 0 ? 0 : 1 }; })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} }
  function calm() { return !cfg.m || !!(RM && RM.matches) || !W.IntersectionObserver; }
  function applyMode() { R.classList.toggle('fx-calm', calm()); }
  R.classList.add('rfx', 'fx-on'); applyMode();

  /* ---------- 소리: Web Audio 합성 ---------- */
  var Snd = (function () {
    var ac = null, out = null, noiseBuf = null, live = false, last = {}, bgm = null, waiters = [], voiceOn = false;
    var GAP = { type: 70, paper: 60, stamp: 90, page: 260, wood: 60, chime: 400, bell: 200, crack: 200 };
    function init() {
      if (ac) return true;
      var C = W.AudioContext || W.webkitAudioContext; if (!C) return false;
      try { ac = new C(); } catch (e) { ac = null; return false; }
      out = ac.createGain(); out.gain.value = 0.5;
      try { var cp = ac.createDynamicsCompressor(); out.connect(cp); cp.connect(ac.destination); } catch (e) { out.connect(ac.destination); }
      var len = ac.sampleRate, d; noiseBuf = ac.createBuffer(1, len, ac.sampleRate); d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return true;
    }
    function goLive() { if (!live) { live = true; if (cfg.b) startBgm(); } waiters.splice(0).forEach(function (f) { try { f(); } catch (e) {} }); }
    function unlock() {   // 브라우저 자동재생 정책: 첫 터치·키 입력 뒤에만 소리
      if (!init()) return;
      if (ac.state === 'suspended' && ac.resume) ac.resume();
      goLive();
    }
    /* 목소리(mp3): 같은 출력 장치로 재생한다. 소리가 아직 안 풀렸으면 첫 터치 뒤에 fn 을 부른다.
       같은 사이트에서 눌러서 넘어온 화면은 터치 없이도 소리가 허용되는 브라우저가 있어 한 번 시도해 본다 */
    function whenLive(fn) {
      if (!init()) return;
      if (live && ac.state === 'running') return fn();
      waiters.push(fn);
      if (ac.state === 'running') return goLive();
      if (ac.resume) { var p = ac.resume(); if (p && p.then) p.then(function () { if (ac.state === 'running') goLive(); }, function () {}); }
    }
    function decode(ab, cb) {
      if (!init()) return cb(null);
      try { var p = ac.decodeAudioData(ab, function (b) { cb(b); cb = function () {}; }, function () { cb(null); cb = function () {}; }); if (p && p.catch) p.catch(function () {}); } catch (e) { cb(null); }
    }
    function speak(buf, onend) {   // 돌려주는 값: 멈추는 함수
      var s = ac.createBufferSource(), g = ac.createGain(), ended = false;
      function end() { if (ended) return; ended = true; voiceOn = false; if (bgm) { try { bgm.bus.gain.setTargetAtTime(0.2, ac.currentTime, 0.4); } catch (e) {} } if (onend) onend(); }
      s.buffer = buf; g.gain.value = (RM && RM.matches) ? 0.6 : 0.9; s.connect(g); g.connect(ac.destination); s.onended = end;
      voiceOn = true; if (bgm) { try { bgm.bus.gain.setTargetAtTime(0.05, ac.currentTime, 0.15); } catch (e) {} }
      s.start(ac.currentTime + 0.04);
      return function () { if (ended) return; try { g.gain.setTargetAtTime(0, ac.currentTime, 0.05); s.stop(ac.currentTime + 0.25); } catch (e) {} end(); };
    }
    ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { D.addEventListener(ev, unlock, { capture: true, passive: true }); });
    D.addEventListener('visibilitychange', function () { if (!ac) return; try { if (D.hidden) ac.suspend(); else if (live) ac.resume(); } catch (e) {} });

    function noise(t, dur, type, f0, f1, q, g, att, dest) {
      var s = ac.createBufferSource(), f = ac.createBiquadFilter(), e = ac.createGain();
      s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q || 0.7;
      f.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + (att || 0.004)); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(e); e.connect(dest || out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
    }
    function tone(t, type, f0, f1, dur, g, att, dest) {
      var o = ac.createOscillator(), e = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + (att || 0.004)); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(e); e.connect(dest || out); o.start(t); o.stop(t + dur + 0.03);
    }
    function bellAt(t, f, v, long) {   // 풍경(맑은 종): 배음 비율 1 · 2.76 · 5.4 · 8.93
      [[1, 0.2, 1], [2.76, 0.09, 0.62], [5.4, 0.045, 0.36], [8.93, 0.02, 0.2]].forEach(function (p) { tone(t, 'sine', f * p[0], 0, long * p[2], p[1] * v, 0.003); });
    }
    var S = {
      paper: function (t, v) { noise(t, 0.075, 'bandpass', 2300, 1500, 0.8, 0.26 * v); tone(t, 'sine', 175, 88, 0.07, 0.13 * v); },                         // 종이 '탁'
      stamp: function (t, v) { tone(t, 'sine', 122, 50, 0.24, 0.55 * v); tone(t, 'triangle', 236, 108, 0.09, 0.12 * v); noise(t, 0.05, 'lowpass', 520, 300, 0.7, 0.2 * v); },   // 인장 '퉁'
      page: function (t, v) { noise(t, 0.3, 'bandpass', 2800, 6200, 0.5, 0.075 * v, 0.09); noise(t + 0.1, 0.2, 'highpass', 4200, 6000, 0.5, 0.035 * v, 0.06); },   // 장 넘김 '사락'
      wood: function (t, v) { tone(t, 'sine', 860, 740, 0.07, 0.3 * v, 0.002); tone(t, 'sine', 1730, 1600, 0.04, 0.12 * v, 0.002); noise(t, 0.022, 'highpass', 2200, 2200, 0.7, 0.18 * v, 0.001); },   // 나무 '딱'
      chime: function (t, v) { bellAt(t, 1245, 0.9 * v, 2.0); bellAt(t + 0.2, 1661, 0.5 * v, 1.7); bellAt(t + 0.46, 1865, 0.3 * v, 1.5); },                 // 풍경
      bell: function (t, v) { bellAt(t, 1568, 0.55 * v, 1.1); },
      type: function (t, v) { noise(t, 0.02, 'bandpass', 3600 + Math.random() * 1400, 3000, 1.4, 0.05 * v, 0.002); },                                         // 타자·붓 끝 (아주 작게)
      crack: function (t, v) { noise(t, 0.13, 'highpass', 1300, 2400, 0.6, 0.22 * v, 0.002); noise(t + 0.09, 0.2, 'bandpass', 900, 500, 0.9, 0.12 * v, 0.01); tone(t, 'sine', 150, 60, 0.18, 0.3 * v); }   // 봉인 찢김
    };
    function play(name, opt) {
      if (!live || !cfg.s || !ac || D.hidden || !S[name]) return;
      var rm = calm(); if (rm && (name === 'type' || name === 'page')) return;   // 효과 줄이기에서는 잔소리 끔
      if (voiceOn && name === 'type') return;                                     // 선생님 목소리가 나오는 동안에는 타자 소리를 내지 않는다
      var now = Date.now(); if (now - (last[name] || 0) < (GAP[name] || 50)) return; last[name] = now;
      try { S[name](ac.currentTime + 0.005, (rm ? 0.5 : 1) * ((opt && opt.v) || 1)); } catch (e) {}
    }
    /* 배경음(기본 꺼짐): 가야금 느낌의 뜯는 소리 + 대금 느낌의 긴 숨 + 낮은 지속음. 5음 음계 */
    var SCALE = [146.83, 164.81, 196, 220, 246.94, 293.66, 329.63, 392, 440, 493.88];
    function pluck(t, f, g, dest) {
      var o = ac.createOscillator(), o2 = ac.createOscillator(), g2 = ac.createGain(), lp = ac.createBiquadFilter(), e = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = 'triangle'; o2.type = 'sine'; o.frequency.setValueAtTime(f * 1.014, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09); o2.frequency.value = f * 2; g2.gain.value = 0.22;
      lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.007, t + 0.55); lfo.connect(lg); lg.connect(o.frequency);   // 농현
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(650, t + 1.5);
      e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + 0.006); e.gain.exponentialRampToValueAtTime(0.0006, t + 2.3);
      o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(e); e.connect(dest);
      [o, o2, lfo].forEach(function (x) { x.start(t); x.stop(t + 2.4); });
    }
    function flute(t, f, g, dest) {
      var dur = 2.8 + Math.random() * 1.4, o = ac.createOscillator(), e = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f * 0.985, t); o.frequency.linearRampToValueAtTime(f, t + 0.4);
      lfo.frequency.value = 4.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.012, t + 1.3); lfo.connect(lg); lg.connect(o.frequency);
      e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + 0.5); e.gain.setValueAtTime(g, t + dur - 1); e.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(e); e.connect(dest); o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
      noise(t, dur, 'bandpass', f * 2, f * 2, 7, g * 0.5, 0.35, dest);
    }
    function startBgm() {
      if (bgm || !live || !ac) return;
      var bus = ac.createGain(), dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(), dr = ac.createOscillator(), dr2 = ac.createOscillator(), dg = ac.createGain(), i = 3, n = 0;
      bus.gain.setValueAtTime(0.0001, ac.currentTime); bus.gain.linearRampToValueAtTime(0.2, ac.currentTime + 2.5); bus.connect(out);
      dl.delayTime.value = 0.37; fb.gain.value = 0.3; wet.gain.value = 0.28; bus.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(out);
      dr.type = dr2.type = 'sine'; dr.frequency.value = 73.42; dr2.frequency.value = 110.3; dg.gain.value = 0.07; dr.connect(dg); dr2.connect(dg); dg.connect(bus); dr.start(); dr2.start();
      bgm = { bus: bus, dr: [dr, dr2], timer: 0 };
      (function loop() {
        if (!bgm) return;
        if (!D.hidden && ac.state === 'running') {
          var t = ac.currentTime + 0.05; i = Math.max(0, Math.min(SCALE.length - 1, i + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
          pluck(t, SCALE[i], 0.5, bus); if (Math.random() < 0.3) pluck(t + 0.3, SCALE[Math.max(0, i - 1)], 0.3, bus);
          if (++n % 5 === 0) flute(t + 0.6, SCALE[5 + Math.floor(Math.random() * 4)], 0.1, bus);
        }
        bgm.timer = setTimeout(loop, 1500 + Math.random() * 2100);
      })();
    }
    function stopBgm() {
      if (!bgm) return; var b = bgm; bgm = null; clearTimeout(b.timer);
      try { b.bus.gain.cancelScheduledValues(ac.currentTime); b.bus.gain.setValueAtTime(b.bus.gain.value, ac.currentTime); b.bus.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.8); b.dr.forEach(function (o) { o.stop(ac.currentTime + 0.9); }); } catch (e) {}
    }
    return { play: play, unlock: unlock, bgm: function (on) { if (on) { unlock(); startBgm(); } else stopBgm(); }, live: function () { return live; }, whenLive: whenLive, decode: decode, speak: speak };
  })();

  /* ---------- 선생님 목소리: 사주 풀이를 열 때 첫 대사와 함께 /audio/teacher/<인물 id>-open.mp3 (있을 때만) ----------
     효과음 설정을 따른다(효과음 꺼짐·효과 줄이기면 목소리도 안 낸다). 첫 터치 뒤에만 난다.
     window.PINDA_VOICE = { base, list: 'gi-hello,gi-open', off: true } 로 바꿀 수 있다(히어로의 인사 버튼 hero-fx.js 와 같은 설정·같은 기억 칸). */
  var Voice = (function () {
    var VO = W.PINDA_VOICE || {}, base = VO.base || '/audio/teacher/', CK = 'pinda_voice', bufs = {}, stopCur = null;
    function vget() { var c = null; try { c = JSON.parse(localStorage.getItem(CK) || 'null'); } catch (e) {} return c && c.ok && c.no ? c : { ok: {}, no: {} }; }
    function vput(name, ok) { var c = vget(); if (ok) { c.ok[name] = 1; delete c.no[name]; } else { c.no[name] = Date.now(); delete c.ok[name]; } try { localStorage.setItem(CK, JSON.stringify(c)); } catch (e) {} }
    function isAudio(r) { return r.ok && /^audio\//i.test(r.headers.get('content-type') || ''); }   // 없는 파일은 앱 화면(html)이 대신 오므로 종류까지 본다
    function load(name) {   // Promise<ArrayBuffer | null>
      if (bufs[name]) return bufs[name];
      if (VO.off || location.protocol === 'file:' || !W.fetch || !W.Promise) return Promise.resolve(null);
      if (VO.list && (',' + String(VO.list).replace(/\s/g, '') + ',').indexOf(',' + name + ',') < 0) return Promise.resolve(null);
      var c = vget(), url = base + name + '.mp3';
      if (!VO.list && !c.ok[name] && c.no[name] && Date.now() - c.no[name] < 36e5) return Promise.resolve(null);   // 없던 파일은 1시간 동안 다시 묻지 않는다
      var known = VO.list || c.ok[name] ? Promise.resolve(true) : fetch(url, { method: 'HEAD' }).then(isAudio, function () { return false; });
      return (bufs[name] = known.then(function (ok) { if (!ok) { vput(name, false); return null; } return fetch(url).then(function (r) { var a = isAudio(r); vput(name, a); return a ? r.arrayBuffer() : null; }); }).catch(function () { return null; }));
    }
    function stop() { if (stopCur) { var s = stopCur; stopCur = null; s(); } }
    /** name: 'gi-open'. valid(): 아직 그 대사가 화면에 있는지(터치를 기다리는 사이 지나갔으면 재생하지 않는다) */
    function play(name, valid) {
      if (!name || !cfg.s || calm()) return;
      load(name).then(function (ab) {
        if (!ab || !cfg.s || (valid && !valid())) return;
        Snd.decode(ab.slice(0), function (buf) {
          if (!buf) return;
          Snd.whenLive(function () { if (!cfg.s || D.hidden || (valid && !valid())) return; stop(); stopCur = Snd.speak(buf, function () { stopCur = null; }); });
        });
      });
    }
    return { warm: function (name) { if (name && cfg.s && !calm()) load(name); }, play: play, stop: stop, on: function () { return !!stopCur; } };
  })();

  /* ---------- 그림 소재: /img/fx/<이름>.webp 가 있으면 쓰고, 없으면 CSS 그림 그대로 ---------- */
  var Assets = (function () {
    var base = attr('data-fx-assets', '/img/fx/'), ver = attr('data-fx-assets-v', '1'), exts = attr('data-fx-assets-ext', 'webp').split(','), only = attr('data-fx-assets-list', ''), CK = 'pinda_fx_assets', seen = {}, cache = null;
    only = only ? only.split(',').map(function (s) { return s.trim(); }) : null;   // 목록을 주면 그 그림만 찾는다(없는 파일 요청 0건)
    var off = base === 'off' || location.protocol === 'file:';
    try { cache = JSON.parse(localStorage.getItem(CK) || 'null'); } catch (e) {}
    if (!cache || cache.v !== ver || cache.b !== base) cache = { v: ver, b: base, ok: {}, no: {} };
    function put() { try { localStorage.setItem(CK, JSON.stringify(cache)); } catch (e) {} }
    function apply(name, url) { R.style.setProperty('--fx-img-' + name, 'url("' + url + '")'); R.classList.add('fx-has-' + name); }
    function drop(name) { R.style.removeProperty('--fx-img-' + name); R.classList.remove('fx-has-' + name); delete cache.ok[name]; }
    function probe(name, list) {
      var ext = list.shift(); if (!ext) { drop(name); cache.no[name] = Date.now(); put(); return; }
      var url = base + name + '.' + ext.trim() + '?v=' + ver, im = new Image();
      im.onload = function () { if (im.naturalWidth > 1) { cache.ok[name] = url; delete cache.no[name]; put(); apply(name, url); } else probe(name, list); };
      im.onerror = function () { probe(name, list); };
      im.src = url;
    }
    function need(list) {
      if (off) return;
      list.forEach(function (name) {
        if (seen[name]) return; seen[name] = 1;
        if (only && only.indexOf(name) < 0) return;
        if (cache.ok[name]) apply(name, cache.ok[name]);                                      // 지난번에 있던 그림은 바로 쓰고, 뒤에서 한 번 더 확인
        else if (cache.no[name] && Date.now() - cache.no[name] < 3 * 3600e3) return;          // 없던 그림은 3시간 동안 다시 찾지 않음(404 요청 아끼기)
        probe(name, exts.slice());
      });
    }
    return { need: need };
  })();
  var GROUP = {
    base: ['hanji-bg'], pillars: ['card-back', 'card-frame', 'card-frame-legend', 'seal-stamp', 'gold-corner'], say: ['dialog-frame'], map: ['map-scroll', 'lantern-on', 'lantern-off'],
    lock: ['gate-left', 'gate-right', 'seal-talisman', 'seal-broken'], tojeong: ['hwaseonji-bg', 'ink-wash', 'pae-1', 'pae-2', 'pae-3', 'santong'], award: ['badge-frame']
  };

  /* ---------- 보일 때 한 번 실행 ---------- */
  var pending = [];
  var IO = W.IntersectionObserver ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (!e.isIntersecting) return; var el = e.target, fn = el._fxr; IO.unobserve(el); el._fxr = null; if (fn) { try { fn(el, calm()); } catch (err) {} } });
  }, { rootMargin: '0px 0px -9% 0px', threshold: 0.04 }) : null;
  function reveal(el, fn) { if (!IO || calm()) { try { fn(el, true); } catch (e) {} return; } el._fxr = fn; pending.push(el); IO.observe(el); }
  function hold(el) { if (!calm()) el.classList.add('fx-wait'); }
  function free(el) { el.classList.remove('fx-wait'); }

  /* ---------- 글자 효과: 타자기 · 문장 페이드 · 계산값 하이라이트 · 숫자 카운트업 ---------- */
  var typers = [];
  function typeInto(el, opt) {   // 글 전체는 그대로 두고, 아직 안 친 뒷부분만 투명하게(.fx-t-off). 탭하면 즉시 완료
    opt = opt || {};
    var tw = D.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false), nodes = [], n, total = 0, shown = -1, lastTick = 0, t0 = 0, raf = 0, dead = false;
    while ((n = tw.nextNode())) if (n.nodeValue) nodes.push(n);
    var parts = nodes.map(function (t) {
      var full = t.nodeValue, w = mk('span', 'fx-t'), a = mk('span', 'fx-t-on'), b = mk('span', 'fx-t-off');
      a.appendChild(D.createTextNode('')); b.appendChild(D.createTextNode(full)); w.appendChild(a); w.appendChild(b); t.parentNode.replaceChild(w, t); total += full.length;
      return { full: full, w: w, a: a.firstChild, b: b.firstChild, len: full.length, k: 0 };
    });
    var cps = Math.max(opt.cps || 40, total / (opt.max || 2.4)), me = { finish: end };
    function paint(c) { var left = c; parts.forEach(function (p) { var k = Math.max(0, Math.min(p.len, left)); left -= p.len; if (p.k !== k) { p.k = k; p.a.nodeValue = p.full.slice(0, k); p.b.nodeValue = p.full.slice(k); } }); }
    function step(ts) {
      if (dead) return; if (!t0) t0 = ts;
      var c = Math.min(total, Math.floor((ts - t0) / 1000 * cps));
      if (c !== shown) { shown = c; paint(c); if (opt.sound && c - lastTick >= 4) { lastTick = c; Snd.play('type'); } }
      if (c >= total) end(); else raf = requestAnimationFrame(step);
    }
    function end() {
      if (dead) return; dead = true; cancelAnimationFrame(raf);
      parts.forEach(function (p) { if (p.w.parentNode) p.w.parentNode.replaceChild(D.createTextNode(p.full), p.w); });
      if (el.normalize) el.normalize(); el.classList.remove('fx-typing'); el.removeEventListener('click', end);
      var i = typers.indexOf(me); if (i >= 0) typers.splice(i, 1);
      if (opt.done) opt.done();
    }
    if (!total || calm()) { dead = true; parts.forEach(function (p) { p.w.parentNode.replaceChild(D.createTextNode(p.full), p.w); }); if (opt.done) opt.done(); return me; }
    el.classList.add('fx-typing'); if (opt.tap !== false) el.addEventListener('click', end); typers.push(me);
    raf = requestAnimationFrame(step);
    return me;
  }
  function cut(s) {   // 문장 나누기: 마침표·물음표·느낌표 뒤가 공백/끝일 때만 (33.4% 같은 소수점은 안 자름)
    var out = [], st = 0, i, n;
    for (i = 0; i < s.length; i++) {
      if ('.!?…'.indexOf(s.charAt(i)) < 0) continue;
      n = i + 1; while (n < s.length && '.!?…"\'”’」』)'.indexOf(s.charAt(n)) >= 0) n++;
      if (n < s.length && !/\s/.test(s.charAt(n))) continue;
      while (n < s.length && /\s/.test(s.charAt(n))) n++;
      out.push(s.slice(st, n)); st = n; i = n - 1;
    }
    if (st < s.length) out.push(s.slice(st));
    return out;
  }
  function textNodes(el) { var tw = D.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false), a = [], n; while ((n = tw.nextNode())) if (n.nodeValue && n.nodeValue.trim()) a.push(n); return a; }
  function sentences(p, j) {
    var i = 0;
    textNodes(p).forEach(function (t) {
      var f = D.createDocumentFragment();
      cut(t.nodeValue).forEach(function (s) { var sp = mk('span', 'fx-s'); sp.style.setProperty('--i', Math.min(i++, 9)); sp.style.setProperty('--j', Math.min(j, 4)); sp.textContent = s; f.appendChild(sp); });
      t.parentNode.replaceChild(f, t);
    });
  }
  var HL = /(\d+(?:\.\d+)?(?:%|점)|\d+\.\d+|[\u3400-\u9fff]+(?:\([가-힣]{1,4}\))?|비견|겁재|식신|상관|편재|정재|편관|정관|편인|정인|비겁|식상|재성|관성|인성|용신|희신|기신|신강|신약|득령|득지|득세)/g;
  function mark(p) {   // 근거 문장 속 계산값(한자·십신·점수·퍼센트)에 금색 하이라이트
    if (p._fxm) return; p._fxm = 1; var i = 0;
    textNodes(p).forEach(function (t) {
      var s = t.nodeValue, f = D.createDocumentFragment(), at = 0, m; HL.lastIndex = 0;
      while ((m = HL.exec(s))) {
        if (m.index > at) f.appendChild(D.createTextNode(s.slice(at, m.index)));
        var k = mk('mark', 'fx-hl' + (/^\d/.test(m[0]) ? ' fx-n' : '')); k.style.setProperty('--i', Math.min(i++, 12)); k.textContent = m[0]; f.appendChild(k); at = m.index + m[0].length;
      }
      if (!at) return;
      if (at < s.length) f.appendChild(D.createTextNode(s.slice(at)));
      t.parentNode.replaceChild(f, t);
    });
  }
  function countUp(node, finalText, delay) {   // "33.4%" → 0.0% 에서 올라감. 끝나면 원래 글자 그대로
    var m = String(finalText).match(/^(\s*)(\d+(?:\.\d+)?)(.*)$/); if (!m || calm()) return;
    var to = parseFloat(m[2]), dec = (m[2].split('.')[1] || '').length, t0 = 0, dur = 750;
    node.nodeValue = m[1] + (0).toFixed(dec) + m[3];
    later(function () {
      (function step(ts) {
        if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        node.nodeValue = p >= 1 || calm() ? finalText : m[1] + (to * e).toFixed(dec) + m[3];
        if (p < 1 && !calm()) requestAnimationFrame(step);
      })(performance.now());
    }, delay || 0);
  }
  function countMarks(root) { $$('mark.fx-n', root).forEach(function (k, i) { if (k._fxc) return; k._fxc = 1; if (k.firstChild) countUp(k.firstChild, k.textContent, 200 + i * 70); }); }

  /* ---------- 1. 사주팔자 한자 기둥 카드 (table.pt → 카드 4장) ---------- */
  var PILLAR_HAN = { '연': '年', '년': '年', '월': '月', '일': '日', '시': '時' };
  function cellParts(td) {
    var o = { pre: '', han: '', color: '', post: '' }, seen = false;
    if (!td) return o;
    Array.prototype.forEach.call(td.childNodes, function (n) {
      if (n.nodeType === 1 && n.tagName === 'B' && !seen) { seen = true; o.han = txt(n); o.color = n.style.color || ''; }
      else o[seen ? 'post' : 'pre'] += n.nodeType === 1 && n.tagName === 'BR' ? ' ' : (n.textContent || '');
    });
    o.pre = o.pre.replace(/\s+/g, ' ').trim(); o.post = o.post.replace(/\s+/g, ' ').trim();
    return o;
  }
  function pillars(root) {
    $$('table.pt', root).forEach(function (tb) {
      if (tb._fx) return; tb._fx = 1;
      var heads = $$('thead th', tb), rows = $$('tbody tr', tb);
      if (heads.length < 2 || rows.length < 2) return;
      var wrap = mk('div', 'fx-pillars'); wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', '사주팔자 카드 ' + heads.length + '장');
      var cards = heads.map(function (th, i) {
        var name = txt(th), top = rows[0].cells[i], a = cellParts(top), b = cellParts(rows[1].cells[i]), c = rows[2] ? rows[2].cells[i] : null;
        var me = !!(top && top.classList.contains('me')), unknown = !a.han || a.han === '?';
        var foot = c && !unknown ? c.innerHTML.split(/<br\s*\/?>/i).map(function (s) { return s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); }) : [];
        var hid = (foot[0] || '').replace(/[^\u3400-\u9fff]/g, '').split('').join('·'), un = (foot[1] || '').replace(/^12\s*운성\s*/, '');
        var card = mk('div', 'fx-card' + (me ? ' fx-me' : '') + (unknown ? ' fx-unknown' : ''));
        card.setAttribute('role', 'img');
        card.setAttribute('aria-label', unknown ? name + ' 모름' : name + ' ' + a.han + b.han + '. 천간 ' + a.han + ' ' + a.post + ' ' + a.pre + ', 지지 ' + b.han + ' ' + b.post + (foot[0] ? ', 지장간 ' + foot[0] : '') + (foot[1] ? ', ' + foot[1] : ''));
        if (a.color) card.style.setProperty('--el', a.color); if (b.color) card.style.setProperty('--el2', b.color);
        card.innerHTML = '<div class="fx-card-in"><div class="fx-face fx-back"><b>命</b></div><div class="fx-face fx-front">'
          + '<span class="fx-c-top">' + escH(name) + (me ? '<em>나</em>' : '') + '</span><span class="fx-c-ss">' + escH(unknown ? '시간 모름' : a.pre) + '</span>'
          + '<b class="fx-han fx-han-a">' + escH(a.han || '?') + '</b><span class="fx-ko">' + escH(unknown ? '' : a.post) + '</span><i class="fx-c-div"></i>'
          + '<b class="fx-han fx-han-b">' + escH(b.han || '?') + '</b><span class="fx-ko">' + escH(unknown ? '' : b.post) + '</span>'
          + '<span class="fx-c-foot">' + (hid ? '<u>' + escH(hid) + '</u>' : '') + (un ? '<small>' + escH(un) + '</small>' : '') + '</span>'
          + '<i class="fx-seal">' + (PILLAR_HAN[name.charAt(0)] || '命') + '</i><i class="fx-shine"></i></div></div>';
        wrap.appendChild(card); return card;
      });
      var viz = tb.parentNode, det = mk('details', 'fx-pt-more', '<summary>표로 자세히 보기 · 지장간의 십신과 12운성</summary>');
      viz.classList.add('fx-viz-pillars'); viz.insertBefore(wrap, tb); viz.insertBefore(det, tb); det.appendChild(tb);
      tilt(wrap);
      reveal(wrap, function (el, instant) { deal(cards, instant); });
      used('pillars');
    });
  }
  function deal(cards, instant) {   // 내려앉기 → 빛 → 뒤집힘. 연·월·시 순서로 열고 일주(나)는 마지막에
    if (instant) { cards.forEach(function (c) { c.classList.add('fx-dealt', 'fx-open', 'fx-done'); }); return; }
    var me = cards.filter(function (c) { return c.classList.contains('fx-me'); })[0];
    var order = cards.filter(function (c) { return c !== me; }).reverse(); if (me) order.push(me);
    cards.forEach(function (c, i) { c.style.setProperty('--i', i); c.classList.add('fx-dealt'); });
    order.forEach(function (c, k) {
      var last = c === me, t = 620 + k * 430 + (last ? 280 : 0);
      later(function () { c.classList.add('fx-charge'); }, t - 260);
      later(function () { c.classList.add('fx-open'); Snd.play('paper'); if (last) later(function () { Snd.play('bell', { v: 0.7 }); }, 260); }, t);
      later(function () { c.classList.remove('fx-charge'); c.classList.add('fx-done'); }, t + 950);
    });
  }
  function tilt(wrap) {   // 손가락·마우스를 따라 기울고 빛이 지나감
    var cur = null, raf = 0, px = 0, py = 0;
    function paint() {
      raf = 0; if (!cur) return;
      var r = cur.getBoundingClientRect(), x = Math.max(0, Math.min(1, (px - r.left) / r.width)), y = Math.max(0, Math.min(1, (py - r.top) / r.height));
      cur.style.setProperty('--ry', ((x - 0.5) * 24).toFixed(1) + 'deg'); cur.style.setProperty('--rx', ((0.5 - y) * 16).toFixed(1) + 'deg');
      cur.style.setProperty('--mx', (x * 100).toFixed(0) + '%'); cur.style.setProperty('--my', (y * 100).toFixed(0) + '%');
    }
    function clear() { if (!cur) return; cur.classList.remove('fx-tilt'); cur.style.removeProperty('--rx'); cur.style.removeProperty('--ry'); cur = null; }
    function move(e) {
      if (calm()) return;
      var c = e.target && e.target.closest ? e.target.closest('.fx-card.fx-done') : null;
      if (c !== cur) { clear(); cur = c; if (c) c.classList.add('fx-tilt'); }
      if (!c) return; px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(paint);
    }
    wrap.addEventListener('pointermove', move, { passive: true }); wrap.addEventListener('pointerdown', move, { passive: true });
    ['pointerleave', 'pointercancel'].forEach(function (ev) { wrap.addEventListener(ev, clear, { passive: true }); });
    wrap.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') clear(); }, { passive: true });
  }

  /* ---------- 2. 오행 = 능력치(레이더 + 스탯 바) · 십신군 = 특성 아이콘 ---------- */
  var EL_HAN = { '목': '木', '화': '火', '토': '土', '금': '金', '수': '水' }, SS_HAN = { '비겁': '比', '식상': '食', '재성': '財', '관성': '官', '인성': '印' };
  function radarSvg(d) {
    var cx = 120, cy = 118, RR = 70, n = d.length, i, s, L = 0;
    function P(k, r) { var a = (-90 + k * 360 / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
    function f(p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }
    function poly(r) { var a = []; for (var k = 0; k < n; k++) a.push(f(P(k, r))); return a.join(' '); }
    s = '<svg viewBox="0 0 240 236" focusable="false"><g class="fx-cycle"><circle cx="' + cx + '" cy="' + cy + '" r="' + (RR + 13) + '"/>';
    for (i = 0; i < n; i++) { var mid = P(i + 0.5, RR + 13), ang = -90 + (i + 0.5) * 360 / n + 90; s += '<path d="M-4.5,-3.6 L4.5,0 L-4.5,3.6 Z" transform="translate(' + mid[0].toFixed(1) + ' ' + mid[1].toFixed(1) + ') rotate(' + ang.toFixed(0) + ')"/>'; }
    s += '</g>';
    for (i = 1; i <= 4; i++) s += '<polygon class="fx-grid" points="' + poly(RR * i / 4) + '"/>';
    for (i = 0; i < n; i++) { var e = P(i, RR); s += '<line class="fx-axis" x1="' + cx + '" y1="' + cy + '" x2="' + e[0].toFixed(1) + '" y2="' + e[1].toFixed(1) + '"/>'; }
    var pts = d.map(function (x, k) { return P(k, RR * Math.max(0.08, Math.min(1, x.pct / 50))); });
    pts.forEach(function (p, k) { var q = pts[(k + 1) % n]; L += Math.sqrt(Math.pow(q[0] - p[0], 2) + Math.pow(q[1] - p[1], 2)); });
    s += '<polygon class="fx-area" points="' + pts.map(f).join(' ') + '"/><polygon class="fx-line" style="--L:' + Math.ceil(L) + '" points="' + pts.map(f).join(' ') + '"/>';
    d.forEach(function (x, k) {
      var p = pts[k], l = P(k, RR + 31), col = escH(x.color || '#77695b');
      s += '<circle class="fx-dot" style="--i:' + k + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="4.2" fill="' + col + '"/>'
        + '<circle class="fx-chip" cx="' + l[0].toFixed(1) + '" cy="' + l[1].toFixed(1) + '" r="12" stroke="' + col + '"/><text class="fx-lab" x="' + l[0].toFixed(1) + '" y="' + l[1].toFixed(1) + '" fill="' + col + '">' + escH(x.han) + '</text>';
    });
    return s + '</svg>';
  }
  function stats(root) {
    $$('.viz', root).forEach(function (v) {
      if (v._fxs) return; var rows = $$('.hb', v); if (!rows.length) return; v._fxs = 1;
      var data = rows.map(function (r, i) {
        var name = r.children[0], bar = $('i b', r), val = r.children[2], k = txt(name), pct = parseFloat(txt(val)) || 0, han = EL_HAN[k] || SS_HAN[k];
        var color = (bar && bar.style.backgroundColor) || (name && name.style.color) || '';
        r.style.setProperty('--i', i); if (color) r.style.setProperty('--el', color);
        if (han && name) { var ic = mk('b', 'fx-ic'); ic.textContent = han; ic.setAttribute('aria-hidden', 'true'); name.insertBefore(ic, name.firstChild); }
        if (val && val.firstChild && val.firstChild.nodeType === 3) {
          r._fxNum = { node: val.firstChild, text: val.firstChild.nodeValue };
          if (attr('data-fx-level', 'on') !== 'off') { var lv = mk('b', 'fx-lv'); lv.textContent = 'Lv.' + Math.max(1, Math.min(10, Math.ceil(pct / 10))); lv.title = '비율을 10% 단위로 올림한 단계 표시'; val.insertBefore(lv, val.firstChild); }
        }
        return { k: k, han: han, pct: pct, color: color };
      });
      v.classList.add('fx-stats');
      if (data.length === 5 && data.every(function (x) { return EL_HAN[x.k]; })) {   // 오행 다섯이면 레이더(오각형)도 그림. 축 끝은 50% (막대와 같은 기준)
        var grid = mk('div', 'fx-stat-grid'), rd = mk('div', 'fx-radar', radarSvg(data)), box = mk('div', 'fx-stat-rows');
        rd.setAttribute('aria-hidden', 'true'); v.insertBefore(grid, rows[0]); grid.appendChild(rd); grid.appendChild(box); rows.forEach(function (r) { box.appendChild(r); });
      }
      reveal(v, function (el, instant) {
        v.classList.add('fx-in'); if (instant) return;
        rows.forEach(function (r, i) { if (r._fxNum) countUp(r._fxNum.node, r._fxNum.text, 250 + i * 90); });
        Snd.play('page', { v: 0.6 });
      });
      used('base');
    });
  }

  /* ---------- 3. 장(章) 펼침 + 본문 글자 효과 ---------- */
  function chapters(root) {
    $$('.chap', root).forEach(function (ch) {
      if (ch._fx) return; ch._fx = 1;
      var h = $('h2', ch), typed = false;
      if (h) { hold(h); reveal(h, function (el, instant) { free(h); h.classList.add('fx-in'); if (!instant) Snd.play('page'); }); }
      $$('.sec', ch).forEach(function (sec) {
        $$('.rb', sec).forEach(mark);
        var ps = $$('p', sec).filter(function (p) { return !p.classList.contains('rb'); }), first = !typed && ps.length ? ps[0] : null;
        if (first) typed = true;
        hold(sec);
        reveal(sec, function (el, instant) {
          free(sec); sec.classList.add('fx-in'); if (instant) return;
          countMarks(sec);
          ps.forEach(function (p, j) { if (p === first) typeInto(p, { sound: 1, max: 2.2 }); else sentences(p, j); });   // 장의 첫 문단은 타자기, 나머지는 문장 단위로 번지듯
        });
      });
      used('base');
    });
  }

  /* ---------- 4. 선생님 대화: 화면 아래 RPG 대화창(연출) + 본문 말풍선(기록) ---------- */
  var Dock = (function () {
    var box, face, nameEl, textEl, nextEl, cur = null, pages = [], pi = 0, typer = null, timer = 0, emo = 0, held = 0;
    function build() {
      if (box) return;
      box = mk('div', 'fx-dock', '<div class="fx-dock-box"><button type="button" class="fx-dock-skip" tabindex="-1">건너뛰기 ✕</button><div class="fx-dock-face"><img alt="" width="88" height="108"></div><b class="fx-dock-name"></b><p class="fx-dock-text"></p><i class="fx-dock-next"></i></div>');
      box.setAttribute('aria-hidden', 'true');   // 같은 글이 본문 말풍선에 그대로 있으므로 화면낭독기는 본문만 읽는다
      D.body.appendChild(box);
      face = $('img', box); nameEl = $('.fx-dock-name', box); textEl = $('.fx-dock-text', box); nextEl = $('.fx-dock-next', box);
      $('.fx-dock-box', box).addEventListener('click', function (e) { if (e.target.closest('.fx-dock-skip')) return close(); tap(); });
      D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cur) close(); });
    }
    function pagesOf(t) {
      var lim = W.innerWidth < 560 ? 62 : 110, out = [], buf = '';
      cut(String(t)).forEach(function (s) { if (buf && (buf + s).length > lim) { out.push(buf.trim()); buf = ''; } buf += s; });
      if (buf.trim()) out.push(buf.trim());
      return out.length ? out : [String(t)];
    }
    function show() {
      clearTimeout(timer); textEl.textContent = pages[pi]; nextEl.classList.remove('fx-on'); nextEl.textContent = pi < pages.length - 1 ? '다음 ▼' : '닫기 ▼';
      box.classList.remove('fx-emo-a', 'fx-emo-b', 'fx-emo-c'); void box.offsetWidth; box.classList.add('fx-emo-' + 'abc'.charAt(emo++ % 3));   // 초상 반응(끄덕·다가옴·갸웃)
      typer = typeInto(textEl, { sound: 1, cps: 34, max: 2.6, tap: false, done: function () { typer = null; nextEl.classList.add('fx-on'); timer = later(auto, Math.max(1900, pages[pi].length * 62)); } });
    }
    function auto() {   // 스스로 넘김. 마지막 쪽은 선생님 목소리가 끝날 때까지 기다렸다 닫는다(길어도 15초)
      if (cur && cur.voice && pi >= pages.length - 1 && Voice.on() && held < 15000) { held += 300; timer = later(auto, 300); return; }
      next();
    }
    function tap() { if (typer) typer.finish(); else next(); }
    function next() { clearTimeout(timer); if (!cur) return; if (++pi < pages.length) show(); else close(); }
    function close() {
      clearTimeout(timer); var o = cur; cur = null;
      if (typer) { var t = typer; typer = null; t.finish(); }
      if (box) box.classList.remove('fx-show');
      if (o && o.voice) Voice.stop();
      if (o && o.done) { try { o.done(); } catch (e) {} }
    }
    function say(o) {   // o: { img, name, text, src, done }
      if (calm() || !o || !o.text) { if (o && o.done) o.done(); return; }
      build(); if (cur) close();
      cur = o; pages = pagesOf(o.text); pi = 0; held = 0; nameEl.textContent = o.name || ''; if (o.img) face.src = o.img; face.parentNode.style.display = o.img ? '' : 'none';
      box.classList.add('fx-show'); show();
    }
    return { say: say, close: close, src: function () { return cur && cur.src; } };
  })();
  var sayIO = W.IntersectionObserver ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var ts = e.target, o = ts._fxSay; if (!o) return;
      if (!e.isIntersecting) { if (Dock.src() === ts) Dock.close(); return; }
      if (o.fired || e.intersectionRatio < 0.6) return;
      o.fired = 1;
      function said() { o.p.classList.remove('fx-hold'); ts.classList.remove('fx-talk'); }
      if (calm()) return said();
      ts.classList.add('fx-talk');
      if (o.mode === 'inline') { o.p.classList.remove('fx-hold'); typeInto(o.p, { sound: 1, max: 2.6, done: said }); }
      else Dock.say({ img: o.img, name: o.name, text: o.text, src: ts, voice: o.voice, done: said });
    });
  }, { threshold: [0, 0.6] }) : null;
  /* 첫 대사 아래 '인사 듣기' 버튼: 파일이 있을 때만 붙인다. 효과음 설정과 상관없이 누르면 난다 */
  function hiButton(ts, name) {
    if (ts.querySelector('.tsay-hi')) return;
    var url = (W.PINDA_VOICE && W.PINDA_VOICE.base || '/audio/teacher/') + name + '.mp3', a = null;
    fetch(url, { method: 'HEAD' }).then(function (r) {
      if (!r.ok || !/^audio\//i.test(r.headers.get('content-type') || '')) return;
      var b = D.createElement('button'); b.type = 'button'; b.className = 'tsay-hi noprint'; b.textContent = '🔊 인사 듣기';
      b.style.cssText = 'margin:8px 0 0;padding:6px 12px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;font-size:.85em;cursor:pointer;opacity:.85';
      b.addEventListener('click', function () {
        if (!a) { a = new Audio(url); a.addEventListener('ended', function () { b.textContent = '🔊 인사 듣기'; }); }
        if (!a.paused) { a.pause(); a.currentTime = 0; b.textContent = '🔊 인사 듣기'; return; }
        var p = a.play(); b.textContent = '⏹ 멈추기'; if (p && p.catch) p.catch(function () { b.textContent = '🔊 인사 듣기'; });
      });
      (ts.querySelector('p') || ts).insertAdjacentElement('afterend', b);
    }, function () {});
  }
  function says(root) {
    $$('.tsay', root).forEach(function (ts) {
      if (ts._fx) return; ts._fx = 1;
      var p = $('p', ts), img = $('img', ts), host = ts.closest('[data-fx-dialog]'), mode = host ? host.getAttribute('data-fx-dialog') : attr('data-fx-dialog', 'dock');
      // 사주 풀이(article.report)의 첫 대사면 '인사 듣기' 버튼. 인물 id 는 data-fx-voice 또는 사진 주소(/img/p-640/<id>.webp)에서 읽는다
      var rep = ts.closest('article.report, [data-fx-voice]');
      if (p && rep && $('.tsay', rep) === ts) {
        var vid = rep.getAttribute('data-fx-voice') || ((img && (img.getAttribute('src') || '').match(/\/img\/p(?:-640)?\/([a-z0-9-]{2,25})\.webp/)) || [])[1] || '';
        if (vid && vid !== 'off') hiButton(ts, vid + '-open');   // 목소리는 저절로 내지 않고, 누르면 튼다(2026-11-25 사용자 지시)
      }
      if (!p || !sayIO || calm() || mode === 'off') return;
      ts._fxSay = { p: p, img: img ? (img.currentSrc || img.src) : '', name: txt($('b', ts)).split('·')[0].trim(), text: txt(p), mode: mode, voice: '' };
      p.classList.add('fx-hold'); sayIO.observe(ts);
      used('say');
    });
  }

  /* ---------- 5. 여정 지도: 장 = 길 위의 등불 · 읽은 장은 불 켜짐 · 진행 바 · 완주 칭호 ---------- */
  var barEl = null, uid = 0;
  function bar(p) { if (!barEl) { barEl = mk('i', 'fx-bar'); barEl.setAttribute('aria-hidden', 'true'); D.body.appendChild(barEl); } barEl.style.setProperty('--p', Math.max(0, Math.min(1, p)).toFixed(3)); }
  function buildMap(nodes, anchor, opt) {
    var nav = mk('nav', 'fx-map', '<div class="fx-map-head"><b>여정 지도</b><span class="fx-map-pct"></span></div><div class="fx-map-body"><div class="fx-map-scroll"><div class="fx-map-road"><svg aria-hidden="true" focusable="false"><path class="fx-road"/><path class="fx-road-lit"/></svg><i class="fx-walker" aria-hidden="true"></i></div></div></div>');
    nav.setAttribute('aria-label', '사주 풀이 여정 지도 (장 목록)');
    anchor.parentNode.insertBefore(nav, anchor);
    var road = $('.fx-map-road', nav), scroll = $('.fx-map-scroll', nav), svg = $('svg', nav), base = $('.fx-road', nav), lit = $('.fx-road-lit', nav), walker = $('.fx-walker', nav), pctEl = $('.fx-map-pct', nav);
    var n = nodes.length, PAD = 54, avail = scroll.clientWidth || 320, GAP = n > 1 ? Math.max(90, Math.min(150, (avail - PAD * 2) / (n - 1))) : 0, w = Math.max(avail, PAD * 2 + GAP * (n - 1)), x0 = (w - GAP * (n - 1)) / 2;
    road.style.width = w + 'px'; svg.setAttribute('width', w); svg.setAttribute('height', 142); svg.setAttribute('viewBox', '0 0 ' + w + ' 142');
    var pts = nodes.map(function (nd, i) { return [Math.round(x0 + i * GAP), i % 2 ? 60 : 34]; }), lens = [0], d = '';
    pts.forEach(function (p, i) {
      if (!i) { d = 'M' + p[0] + ' ' + p[1]; return; }
      var q = pts[i - 1], h = GAP / 2; d += ' C' + (q[0] + h) + ' ' + q[1] + ' ' + (p[0] - h) + ' ' + p[1] + ' ' + p[0] + ' ' + p[1];
      var len = i * GAP; try { base.setAttribute('d', d); len = base.getTotalLength(); } catch (e) {} lens.push(len);
    });
    base.setAttribute('d', d || 'M0 0'); lit.setAttribute('d', d || 'M0 0');
    var total = lens[lens.length - 1] || 1; lit.style.strokeDasharray = total + ' ' + total; lit.style.strokeDashoffset = total;
    var links = nodes.map(function (nd, i) {
      var a = mk('a', 'fx-node' + (nd.locked ? ' fx-locked' : ''), '<i class="fx-lamp" aria-hidden="true">' + escH(nd.no) + '</i><span><b class="fx-sr">' + (nd.locked ? '잠긴 장 ' : '') + escH(nd.no) + '장 </b>' + escH(nd.title) + '</span>');
      a.href = nd.href; a.style.left = pts[i][0] + 'px'; a.style.top = pts[i][1] + 'px'; road.appendChild(a); return a;
    });
    function set(flags, cur) {
      var read = 0, k = 0; flags.forEach(function (f) { if (f) read++; }); while (k < n && flags[k]) k++;
      var at = cur >= 0 ? cur : Math.min(n - 1, k);
      links.forEach(function (a, i) { a.classList.toggle('fx-done', !!flags[i]); a.classList.toggle('fx-now', i === at && !nodes[i].locked); if (i === at) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
      lit.style.strokeDashoffset = total - lens[Math.max(at, Math.min(n - 1, k - 1))];   // 불 켜진 길: 지금 자리 또는 이어서 읽은 마지막 장까지
      walker.style.setProperty('--wx', pts[at][0] + 'px'); walker.style.setProperty('--wy', pts[at][1] + 'px');
      pctEl.textContent = opt && opt.locked ? '여정 ' + read + '/' + n + '장 · 봉인 ' + opt.locked + '장' : '여정 ' + Math.round(read / n * 100) + '% · ' + read + '/' + n + '장';
      var left = pts[at][0] - scroll.clientWidth / 2;
      if (Math.abs(scroll.scrollLeft - left) > 30) { try { scroll.scrollTo({ left: left, behavior: calm() ? 'auto' : 'smooth' }); } catch (e) { scroll.scrollLeft = left; } }
      if (!opt || !opt.locked) bar(read / n);
    }
    used('map');
    return { set: set, el: nav };
  }
  function chapTitle(c, i) { var h = $('h2', c), no = (txt($('h2 i', c)).match(/\d+/) || [i + 1])[0]; return { no: no, title: h ? txt(h).replace(/^\s*\d+\s*장\s*/, '').replace(/\s*무료 공개.*$/, '') : '' }; }
  function journey(root) {
    $$('article.report, [data-fx-journey]', root).forEach(function (rep) {   // 전체 풀이
      if (rep._fxj) return; var chaps = $$('.chap[id]', rep); if (chaps.length < 2) return; rep._fxj = 1;
      var tabs = $('nav.tabs', rep), nodes = chaps.map(function (c, i) { var t = chapTitle(c, i); t.href = '#' + c.id; return t; });
      var map = buildMap(nodes, tabs || chaps[0]); if (tabs) tabs.classList.add('fx-hide');
      var key = 'pinda_fx_read:' + location.pathname + (rep.getAttribute('data-fx-journey') || ''), read = {}, cur = -1;
      try { read = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) {}
      function flags() { return chaps.map(function (c) { return !!read[c.id]; }); }
      function update() { map.set(flags(), cur); }
      function done(c) {
        if (read[c.id]) return; read[c.id] = 1; try { localStorage.setItem(key, JSON.stringify(read)); } catch (e) {}
        update(); Snd.play('bell', { v: 0.4 });
        if (flags().every(Boolean)) complete(rep, key);
      }
      if (W.IntersectionObserver) {
        var endIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { endIO.unobserve(e.target); done(e.target.parentNode); } }); }, { rootMargin: '0px 0px -22% 0px' });
        var nowIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { cur = chaps.indexOf(e.target); update(); } }); }, { rootMargin: '-45% 0px -50% 0px' });
        chaps.forEach(function (c) { var s = mk('i', 'fx-end'); s.setAttribute('aria-hidden', 'true'); c.appendChild(s); endIO.observe(s); nowIO.observe(c); });
      }
      update(); if (flags().every(Boolean)) complete(rep, key, true);
    });
    $$('ol.toc.lock, ul.toc.lock', root).forEach(function (ol) {   // 무료 미리보기: 1장만 열려 있고 나머지는 봉인
      if (ol._fxj) return; ol._fxj = 1;
      var sec = ol.closest('section') || ol.parentNode, first = $('.chap', sec); if (!first) return;
      if (!first.id) first.id = 'fx-c' + (++uid);
      var t = chapTitle(first, 0), nodes = [{ no: t.no, title: t.title, href: '#' + first.id }], start = parseInt(ol.getAttribute('start'), 10) || 2, pf = $('[data-report-order]'), payBox = pf && pf.closest('[id]'), payId = payBox ? payBox.id : '';
      $$('li', ol).forEach(function (li, i) { var c = li.cloneNode(true); $$('small', c).forEach(function (s) { s.parentNode.removeChild(s); }); nodes.push({ no: start + i, title: txt(c), href: '#' + (payId || 'pay'), locked: true }); });
      var map = buildMap(nodes, first, { locked: nodes.length - 1 }), flags = nodes.map(function () { return false; });
      map.set(flags, 0);
      if (W.IntersectionObserver) { var s = mk('i', 'fx-end'); s.setAttribute('aria-hidden', 'true'); first.appendChild(s); var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); flags[0] = true; map.set(flags, 0); Snd.play('bell', { v: 0.4 }); } }, { rootMargin: '0px 0px -22% 0px' }); io.observe(s); }
    });
  }
  function complete(rep, key, quiet) {   // 모든 장을 끝까지 읽으면 칭호
    var m = (txt($('.cover', rep)).match(/「([^」]+)」/) || [])[1], title = rep.getAttribute('data-fx-title') || (m ? '「' + m + '」의 여정 완주' : '사주 풀이 여정 완주');
    if (!$('.fx-title-badge', rep)) { var last = $$('.chap', rep).pop(), b = mk('p', 'fx-title-badge', '<i aria-hidden="true">完</i><span><small>획득한 칭호</small>' + escH(title) + '</span>'); last.parentNode.insertBefore(b, last.nextSibling); }
    var seen = null; try { seen = localStorage.getItem(key + ':done'); localStorage.setItem(key + ':done', '1'); } catch (e) {}
    if (!seen && !quiet) later(function () { award(title, '모든 장을 끝까지 읽었어요'); }, 700);
  }
  function award(title, sub) {
    Assets.need(GROUP.award);
    var a = mk('div', 'fx-award', '<div class="fx-award-box"><i class="fx-award-rays" aria-hidden="true"></i><i class="fx-award-badge" aria-hidden="true"><b>完</b></i><small>칭호 획득</small><strong>' + escH(title) + '</strong>' + (sub ? '<span>' + escH(sub) + '</span>' : '') + '<button type="button" class="fx-award-x">닫기</button></div>');
    a.setAttribute('role', 'status'); a.setAttribute('aria-live', 'polite');
    Dock.close(); D.body.appendChild(a); void a.offsetWidth; a.classList.add('fx-show'); Snd.play('chime');
    var t = later(close, 8000);
    function close() { clearTimeout(t); a.classList.remove('fx-show'); later(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 400); }
    a.addEventListener('click', close);
    return a;
  }

  /* ---------- 6. 잠긴 장(봉인) · 봉인된 문 · 결제 버튼 · 봉인 해제 ---------- */
  function gateEl(cap) { var g = mk('div', 'fx-gate', '<i class="fx-gate-glow"></i><i class="fx-door fx-door-l"></i><i class="fx-door fx-door-r"></i><i class="fx-talisman"><b>封</b><b>印</b></i><span class="fx-gate-cap">' + escH(cap) + '</span>'); g.setAttribute('aria-hidden', 'true'); return g; }
  function unseal(target) {   // 봉인 해제: 부적이 찢기고 문이 열리며 빛 + 풍경 소리. target(.fx-gate)이 없으면 화면 가운데 덮개로
    Assets.need(GROUP.lock);
    return new Promise(function (ok) {
      var g = target && target.classList && target.classList.contains('fx-gate') ? target : null, ov = null, ended = false, t;
      if (!g) { ov = mk('div', 'fx-unseal'); ov.setAttribute('aria-hidden', 'true'); g = gateEl('봉인 해제'); ov.appendChild(g); D.body.appendChild(ov); void ov.offsetWidth; ov.classList.add('fx-show'); ov.addEventListener('click', function () { end(); }); }
      function opened() { g.classList.add('fx-open'); var cap = $('.fx-gate-cap', g); if (cap) cap.textContent = '봉인이 풀렸어요'; Snd.play('chime'); }
      function end() { if (ended) return; ended = true; clearTimeout(t); if (ov) { ov.classList.remove('fx-show'); later(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 400); } ok(); }
      if (calm()) { opened(); t = later(end, 600); return; }
      Snd.play('crack'); g.classList.add('fx-crack');
      later(opened, 480);
      t = later(end, 2300);
    });
  }
  function locked(root) {
    $$('ol.toc.lock, ul.toc.lock', root).forEach(function (ol) { if (ol._fx) return; ol._fx = 1; $$('li', ol).forEach(function (li, i) { li.style.setProperty('--i', i % 7); }); used('lock'); });
    $$('[data-report-order]', root).forEach(function (f) {
      if (f._fx) return; f._fx = 1;
      var panel = f.closest('section') || f.parentNode, h = $('h2', panel), n = $$('.toc.lock li').length;
      if (!$('.fx-gate', panel) && attr('data-fx-gate', 'on') !== 'off') panel.insertBefore(gateEl(n ? '잠긴 장 ' + n + '개 · 봉인됨' : '봉인됨'), h ? h.nextSibling : panel.firstChild);
      var btn = $('button[type=submit]', f); if (btn) btn.addEventListener('click', function () { Snd.play('bell'); });
      used('lock');
    });
    $$('[data-report-open], [data-pay-open]', root).forEach(function (b) {
      if (b._fx) return; b._fx = 1;
      b.addEventListener('click', function () {
        if (!b.hasAttribute('data-report-open')) return Snd.play('bell');
        try { sessionStorage.setItem('pinda_fx_unseal', '1'); } catch (e) {}
        unseal();   // 열람하기: 덮개 연출(사이트 스크립트의 열람 요청·이동은 그대로 진행)
      });
      used('lock');
    });
  }

  /* ---------- 7. 대운 타임라인 · 8. 2027 달력 길일 인장 ---------- */
  function daeun(root) {
    $$('.dt', root).forEach(function (dt) {
      if (dt._fx) return; dt._fx = 1;
      $$('div', dt).forEach(function (d, i) { d.style.setProperty('--i', Math.min(i, 10)); });
      hold(dt);
      reveal(dt, function (el, instant) {
        free(dt); dt.classList.add('fx-in'); if (!instant) Snd.play('page', { v: 0.6 });
        var cur = $('.cur', dt); if (!cur) return;
        later(function () {   // 지금 대운이 가운데 오게
          var left = cur.getBoundingClientRect().left - dt.getBoundingClientRect().left + dt.scrollLeft - (dt.clientWidth - cur.offsetWidth) / 2;
          try { dt.scrollTo({ left: left, behavior: instant ? 'auto' : 'smooth' }); } catch (e) { dt.scrollLeft = left; }
        }, instant ? 0 : 650);
      });
    });
  }
  function calendar(root) {
    $$('.cal table', root).forEach(function (tb) {
      if (tb._fx) return; tb._fx = 1;
      var days = $$('td.lk', tb).map(function (td, i) { var s = mk('span', 'fx-day'); s.style.setProperty('--i', Math.min(i, 8)); while (td.firstChild) s.appendChild(td.firstChild); td.appendChild(s); return s; });
      hold(tb);
      reveal(tb, function (el, instant) {
        free(tb); tb.classList.add('fx-in'); if (instant) return;
        for (var i = 0; i < Math.min(3, days.length); i++) later(function () { Snd.play('stamp', { v: 0.45 }); }, 260 + i * 110);   // 인장 '퉁' (달마다 세 번까지만)
      });
    });
  }

  /* ---------- 9. 토정비결: 괘 패 세 개가 하나씩 떨어져 뒤집히며 괘 번호 공개 ---------- */
  var NUM_HAN = ['', '一', '二', '三', '四', '五', '六', '七', '八'], POS_HAN = ['上', '中', '下'];
  function tojeong(root) {
    $$('[data-fx-tojeong]', root).forEach(function (tj) {
      if (tj._fx) return; tj._fx = 1; tj.classList.add('tj');
      var paes = $$('.tj-pae', tj); if (!paes.length) return;
      paes.forEach(function (p, i) {
        var n = p.getAttribute('data-n') || txt($('b', p)), label = txt($('span', p)) || (['상', '중', '하'][i] || '') + '괘';
        p.setAttribute('role', 'img'); p.setAttribute('aria-label', label + ' ' + n); p.classList.add('fx-built');
        p.innerHTML = '<div class="tj-pae-in"><div class="tj-face tj-back"><b>' + (POS_HAN[i] || '卦') + '</b></div><div class="tj-face tj-front"><span>' + escH(label) + '</span><b>' + (NUM_HAN[+n] || escH(n)) + '</b><small>' + escH(n) + '</small></div></div>';
      });
      function run(instant) {
        if (instant) { tj.classList.remove('fx-ready'); tj.classList.add('fx-done'); paes.forEach(function (p) { p.classList.add('fx-open'); }); return; }
        var T = 260, STEP = 520;
        paes.forEach(function (p, i) {
          later(function () { p.style.opacity = '1'; p.classList.add('fx-drop'); later(function () { Snd.play('wood'); }, 440); }, T + i * STEP);                    // 떨어짐 + 나무 '딱'
          later(function () { p.classList.add('fx-open'); Snd.play('paper', { v: 0.7 }); }, T + paes.length * STEP + 420 + i * 300);                                 // 뒤집혀 숫자 공개
        });
        later(function () { tj.classList.remove('fx-ready'); tj.classList.add('fx-done'); paes.forEach(function (p) { p.style.opacity = ''; }); Snd.play('stamp'); }, T + paes.length * STEP + 420 + paes.length * 300 + 520);   // 괘 번호 인장
      }
      used('tojeong');
      if (calm()) return run(true);
      tj.classList.add('fx-ready');
      if (tj.getAttribute('data-fx-tojeong') === 'tap') {   // 산통을 눌러서 뽑기
        var b = mk('button', 'fx-tj-start', '<i class="fx-santong" aria-hidden="true"><u></u><u></u><u></u></i><span>통을 눌러 괘 뽑기</span>'); b.type = 'button';
        var row = paes[0].parentNode; if (row === tj) tj.insertBefore(b, paes[0]); else row.parentNode.insertBefore(b, row);
        tj.classList.add('fx-idle');   // 뽑기 전에는 패 자리와 결과 글을 접어 둔다
        b.addEventListener('click', function () {
          if (b.classList.contains('fx-shake')) return; b.classList.add('fx-shake');
          [0, 150, 310].forEach(function (ms, i) { later(function () { Snd.play('wood', { v: 0.6 + i * 0.15 }); }, ms); });
          later(function () { b.classList.add('fx-gone'); tj.classList.remove('fx-idle'); run(calm()); }, 640);
        });
      } else reveal(tj, function (el, instant) { run(instant); });
    });
  }

  /* ---------- 10. 설정 버튼(오른쪽 위) · 먹 입자 ---------- */
  var hudEl = null, usedSet = {};
  var ICON = {
    on: '<svg class="fx-onp" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/></svg>',
    off: '<svg class="fx-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3l1.9 4.6L18.5 9l-4.6 1.9L12 15.5l-1.9-4.6L5.5 9l4.6-1.4z"/><circle cx="18.5" cy="17.5" r="1.8"/><circle cx="6" cy="18" r="1.2"/></svg>'
  };
  function paintHud() {
    if (!hudEl) return;
    var s = $('[data-fx-set="s"]', hudEl), b = $('[data-fx-set="b"]', hudEl), m = $('[data-fx-set="m"]', hudEl), c = calm();
    s.setAttribute('aria-pressed', String(!!cfg.s)); s.setAttribute('aria-label', cfg.s ? '효과음 끄기' : '효과음 켜기'); s.title = cfg.s ? '효과음 켜짐' : '효과음 꺼짐';
    b.setAttribute('aria-pressed', String(!!cfg.b)); $('i', b).textContent = cfg.b ? '켜짐' : '꺼짐';
    m.setAttribute('aria-pressed', String(c)); $('i', m).textContent = c ? '켜짐' : '꺼짐';
    $('small', hudEl).textContent = RM && RM.matches ? '기기의 "동작 줄이기" 설정에 맞춰 효과를 줄였어요.' : '설정은 이 기기에 저장돼요.';
  }
  function hud() {
    if (hudEl || attr('data-fx-hud', 'on') === 'off') return;
    hudEl = mk('div', 'fx-hud noprint', '<button type="button" class="fx-hud-b" data-fx-set="s">' + ICON.on + ICON.off + '</button><button type="button" class="fx-hud-b fx-hud-more" aria-expanded="false" aria-label="연출 설정 (배경음·효과 줄이기)" title="연출 설정">' + ICON.more + '</button>'
      + '<div class="fx-hud-menu" hidden><button type="button" data-fx-set="b">배경음 <i></i></button><button type="button" data-fx-set="m">효과 줄이기 <i></i></button><small></small></div>');
    hudEl.setAttribute('role', 'group'); hudEl.setAttribute('aria-label', '연출 설정');
    D.body.appendChild(hudEl);
    var menu = $('.fx-hud-menu', hudEl), more = $('.fx-hud-more', hudEl);
    hudEl.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var k = b.getAttribute('data-fx-set');
      if (!k) { menu.hidden = !menu.hidden; more.setAttribute('aria-expanded', String(!menu.hidden)); return; }
      set(k, k === 'm' ? (calm() ? 1 : 0) : (cfg[k] ? 0 : 1));
    });
    D.addEventListener('click', function (e) { if (!menu.hidden && !hudEl.contains(e.target)) { menu.hidden = true; more.setAttribute('aria-expanded', 'false'); } });
    paintHud();
    if (attr('data-fx-motes', 'on') !== 'off') {   // 은은한 먹 입자 (모바일은 개수를 줄임)
      var box = mk('div', 'fx-motes'), n = W.innerWidth < 600 ? 7 : 12, i, m;
      box.setAttribute('aria-hidden', 'true');
      for (i = 0; i < n; i++) { m = D.createElement('i'); m.style.cssText = '--x:' + (4 + Math.random() * 92).toFixed(1) + '%;--s:' + (5 + Math.random() * 11).toFixed(0) + 'px;--t:' + (16 + Math.random() * 16).toFixed(1) + 's;--d:-' + (Math.random() * 30).toFixed(1) + 's;--o:' + (0.1 + Math.random() * 0.16).toFixed(2) + ';--dx:' + (Math.random() * 90 - 45).toFixed(0) + 'px'; box.appendChild(m); }
      D.body.appendChild(box);
    }
  }
  function used(name) { if (!usedSet.hud) { usedSet.hud = 1; hud(); Assets.need(GROUP.base); } if (usedSet[name]) return; usedSet[name] = 1; if (GROUP[name]) Assets.need(GROUP[name]); }
  function settle() {   // 효과 줄이기로 바꿨을 때: 기다리던 것 전부 바로 보여 주기
    pending.splice(0).forEach(function (el) { var fn = el._fxr; if (!fn) return; el._fxr = null; if (IO) IO.unobserve(el); try { fn(el, true); } catch (e) {} });
    typers.slice().forEach(function (t) { t.finish(); }); Dock.close(); Voice.stop();
    $$('.fx-wait').forEach(free); $$('.fx-hold').forEach(function (e) { e.classList.remove('fx-hold'); });
    $$('.fx-card').forEach(function (c) { c.classList.add('fx-dealt', 'fx-open', 'fx-done'); });
    $$('.tj-pae').forEach(function (p) { p.classList.add('fx-open'); p.style.opacity = ''; }); $$('.tj.fx-ready').forEach(function (t) { t.classList.remove('fx-ready', 'fx-idle'); t.classList.add('fx-done'); });
    $$('.fx-tj-start').forEach(function (b) { b.classList.add('fx-gone'); }); $$('.fx-stats').forEach(function (v) { v.classList.add('fx-in'); });
  }
  function set(k, v) {
    if (!(k in cfg)) return; cfg[k] = v ? 1 : 0; save();
    if (k === 's' && v) { Snd.unlock(); later(function () { Snd.play('bell', { v: 0.6 }); }, 30); }
    if (k === 's' && !v) Voice.stop();   // 효과음을 끄면 나오던 선생님 목소리도 멈춘다
    if (k === 'b') Snd.bgm(!!v);
    if (k === 'm') { applyMode(); if (calm()) settle(); }
    paintHud();
  }
  if (RM) { var onRm = function () { applyMode(); if (calm()) settle(); paintHud(); }; if (RM.addEventListener) RM.addEventListener('change', onRm); else if (RM.addListener) RM.addListener(onRm); }

  /* ---------- 훑기 · 시작 ---------- */
  function scan(root) {
    root = root && root.querySelectorAll ? root : D;
    [pillars, stats, says, chapters, daeun, calendar, tojeong, locked, journey].forEach(function (fn) { try { fn(root); } catch (e) { if (W.console) console.warn('[report-fx]', e); } });
  }
  function start() {
    scan(D);
    try { if (sessionStorage.getItem('pinda_fx_unseal') && $('article.report')) { sessionStorage.removeItem('pinda_fx_unseal'); var cv = $('article.report .cover'); if (cv) cv.classList.add('fx-arrive'); } } catch (e) {}
    if (W.MutationObserver) {   // 미리보기처럼 나중에 끼워 넣는 조각
      var t = 0;
      new MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) { var n = ms[i].addedNodes[j]; if (n.nodeType === 1 && !ours(n) && !(n.closest && n.closest('.fx-dock,.fx-hud,.fx-map,.fx-pillars,.fx-radar,.fx-typing'))) { clearTimeout(t); t = later(function () { scan(D); }, 40); return; } }
      }).observe(D.body, { childList: true, subtree: true });
    }
    W.addEventListener('beforeprint', function () { settle(); $$('details.fx-pt-more').forEach(function (d) { d._fxo = d.open; d.open = true; }); });
    W.addEventListener('afterprint', function () { $$('details.fx-pt-more').forEach(function (d) { d.open = !!d._fxo; }); });
  }
  W.PindaFX = { scan: scan, say: Dock.say, unseal: unseal, award: award, sound: Snd.play, voice: Voice.play, set: set, calm: calm, type: typeInto, version: '1.1.0' };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
