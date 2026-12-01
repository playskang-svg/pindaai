/* 사주핀다AI 홈 첫 화면 "지금 이 순간의 만세력" 동작. 의존성 없음.
   마크업: src/pages/hero.js heroNow() · 모양: public/css/dark.css 끝 'hero now' · 문구: content/personas/cro-common.json homeHero.now · 설명: docs/revamp/HERO-FX.md 7장
   서버 HTML 만으로 화면은 완성돼 있다. 이 파일은 그 위에 얹는 것만 맡는다:
   · 시계와 네 기둥: 시주는 2시간마다(01:30·03:30 … 23:30), 일주는 한국 시간 0시, 월주·연주는 절입 순간에 넘어간다
   · 문구: 방문마다 다른 한 줄(최근 본 8줄 제외), 7초 뒤 두 번까지 바뀌고 화면을 건드리면 멈춘다
   · 내 일주: 생일 여덟 자리를 넣는 순간 큰 기둥 줄이 "내 사주"로 바뀌고 일주가 열린다(이 브라우저 안에서만 계산, 서버로 보내지 않는다)
   배경 영상·금가루·화면 밖 정지·동작 줄이기는 hero-fx.js 와 dark.css 의 .hv 규칙이 맡는다.
   검증: node tools/test-hero-now.mjs (서버 계산·만세력 엔진과 같은 값을 내는지) */
(function () {
  'use strict';
  var W = window, D = document;
  var GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥', GK = '갑을병정무기경신임계', ZK = '자축인묘진사오미신유술해',
    GE = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4], ZE = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4], EL = '목화토금수', ELH = '木火土金水',   // 오행 번호: 목 화 토 금 수
    AN = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'], CO = ['푸른', '붉은', '황금', '흰', '검은'],
    DAY = 864e5, KST = 324e5;

  /* ---------- 계산(화면과 무관한 순수 함수). 서버의 src/pages/hero.js skyNow·pillarInfo 와 같은 값을 낸다 ---------- */
  function mod(a, n) { return ((a % n) + n) % n; }
  function dayIdx(y, m, d) { return mod(Math.floor(Date.UTC(y, m - 1, d) / DAY) + 2440588 + 49, 60); }   // src/engine/pillars.js dayPillarIndex 와 같은 식
  function gz(i) { return GAN[mod(i, 10)] + ZHI[mod(i, 12)]; }
  /* ko: 기둥 아래 읽기 · nm: 문장 속에 쓰는 이름(丙申·壬申 은 한글만 쓰면 다른 말로 읽혀 한자를 붙인다) */
  function info(p) { var g = GAN.indexOf(p[0]), z = ZHI.indexOf(p[1]), ko = GK[g] + ZK[z]; return { han: p, ko: ko, nm: p === '丙申' || p === '壬申' ? ko + '(' + p + ')' : ko, e: GE[g], ze: ZE[z], col: CO[GE[g]], ani: AN[z] }; }
  /* t(UTC ms)의 네 기둥. ym: 서버가 준 [연주, 월주], jie: 다음 절입들 [UTC ms, 절기, 연주, 월주], ipchun: 입춘 날짜(UTC 자정 ms)
     shortcut: 기기 시계를 그대로 믿는다(서버 HTML 은 5분 캐시라 서버 시각으로 맞출 수 없다). 시계가 틀린 기기는 기둥도 틀린다 */
  function sky(t, ym, jie, ipchun) {
    var k = new Date(t + KST), c = { y: k.getUTCFullYear(), mo: k.getUTCMonth() + 1, d: k.getUTCDate(), h: k.getUTCHours(), mi: k.getUTCMinutes(), s: k.getUTCSeconds(), w: k.getUTCDay() };
    var di = dayIdx(c.y, c.mo, c.d), mins = c.h * 60 + c.mi, sl = Math.floor((mins + 30) / 120), hb = sl % 12,
      hs = mod(((di + (mins >= 1410 ? 1 : 0)) % 10 % 5) * 2 + hb, 10), y = ym[0], m = ym[1], nx = null, i;
    for (i = 0; i < jie.length; i++) { if (t >= jie[i][0]) { y = jie[i][2]; m = jie[i][3]; } else { nx = jie[i]; break; } }
    var today = Date.UTC(c.y, c.mo - 1, c.d), left = (sl * 120 + 90) * 60 - (mins * 60 + c.s);   // 이번 시진이 끝날 때까지 남은 초
    return { c: c, di: di, hb: hb, y: y, m: m, d: gz(di), h: GAN[hs] + ZHI[hb], left: left, frac: 1 - left / 7200,
      jn: nx ? nx[1] : '', jd: nx ? Math.round((Math.floor((nx[0] + KST) / DAY) * DAY - today) / DAY) : -1, ip: Math.round((ipchun - today) / DAY) };
  }
  /* 생년월일 8자리(양력) → 일주. null: 아직 8자리 아님, { bad: 1 }: 없는 날짜·미래 */
  function birth(v, t) {
    var d = String(v || '').replace(/\D/g, ''); if (d.length !== 8) return null;
    var y = +d.slice(0, 4), m = +d.slice(4, 6), dd = +d.slice(6), u = Date.UTC(y, m - 1, dd), k = new Date(u);
    if (y < 1900 || k.getUTCFullYear() !== y || k.getUTCMonth() !== m - 1 || k.getUTCDate() !== dd || u > t + KST) return { bad: 1 };
    var i = dayIdx(y, m, dd); return { i: i, han: gz(i), iso: d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6) };
  }
  /* 오늘 일간이 내 일간에게 무엇인가(오행 상생 순서의 차): 0 같은 기운 1 내가 낳는 기운 2 내가 다스리는 기운(돈) 3 나를 다스리는 기운(직장) 4 나를 낳는 기운(배움) */
  function rel(me, di) { return mod(GE[di % 10] - GE[me % 10], 5); }
  function fill(t, v) { return String(t || '').replace(/\{\{(\w+)\}\}/g, function (_, k) { return v[k] == null ? '' : v[k]; }); }
  /* 문구 빈칸 값: 전부 그 순간 계산한 실제 값 */
  function vars(s, me, name) {
    var d = info(s.d), y = info(s.y), v = { dKo: d.nm, dCol: d.col, dAni: d.ani, dEl: EL[d.e], dElH: ELH[d.e], dElN: EL[d.e] + (d.e === 0 || d.e === 3 ? '은' : '는'),
      yKo: y.nm, yCol: y.col, yAni: y.ani, mKo: info(s.m).nm, h: s.c.h, hLeft: s.left < 60 ? '곧' : Math.ceil(s.left / 60) + '분 뒤,', jName: s.jn, jd: s.jd, ip: s.ip };
    if (me) { var o = info(me.han); v.meKo = o.nm; v.meCol = o.col; v.meAni = o.ani; v.meName = name || ''; }
    return v;
  }
  function rng(v, r) { return r[0] <= r[1] ? v >= r[0] && v <= r[1] : v >= r[0] || v <= r[1]; }   // 끝이 작으면 자정을 넘는 구간
  function ok(c, s) { return !c || ((!c.h || rng(s.c.h, c.h)) && (!c.wd || c.wd.indexOf(s.c.w) >= 0) && (!c.dom || rng(s.c.d, c.dom)) && (!c.jd || rng(s.jd, c.jd)) && (!c.ip || rng(s.ip, c.ip))); }
  /* 한 방문에 보여 줄 문구 id(최대 3개): 지금 조건에 맞는 것 중 최근에 본 것을 빼고, 묶음(하늘·지금·늘)마다 하나씩. 앞에 설 묶음은 방문마다 돌린다 */
  function deal(pool, s, n, recent) {
    var el = pool.filter(function (x) { return ok(x['if'], s); }), fresh = el.filter(function (x) { return recent.indexOf(x.id) < 0; }), out = [], old = [];
    [['sky', 'moment', 'ever'], ['moment', 'ever', 'sky'], ['ever', 'sky', 'moment']][n % 3].forEach(function (t) {
      var l = fresh.filter(function (x) { return x.tier === t; }), o = out; if (!l.length) { l = el.filter(function (x) { return x.tier === t; }); o = old; }   // 새 문구가 없는 묶음은 뒤로
      if (l.length) o.push(l[(s.di + n) % l.length].id);
    });
    return out.concat(old);
  }
  W.PindaNow = { sky: sky, birth: birth, rel: rel, info: info, fill: fill, vars: vars, ok: ok, deal: deal, dayIdx: dayIdx };

  /* ---------- 화면 ---------- */
  var root = D.querySelector && D.querySelector('[data-nw]'), data = null;
  if (!root) return;
  try { data = JSON.parse(root.querySelector('[data-nw-data]').textContent); } catch (e) { return; }
  function $(s) { return root.querySelector(s); }
  var E = { q: $('[data-nw-q]'), date: $('[data-nw-date]'), clock: $('[data-nw-clock]'), prog: $('.nw-prog i'), say: $('[data-nw-say]'), inp: $('[data-nw-in]'), cta: $('[data-nw-cta]'), alt: $('[data-nw-alt]'), re: $('[data-nw-re]') };
  var KEYS = ['h', 'd', 'm', 'y'], LB = { h: '지금 · 時', d: '오늘 · 日', m: '이달 · 月', y: '올해 · 年' }, SM = { h: '지금', d: '오늘', m: '이달', y: '올해' }, NM = { h: '시주', d: '일주', m: '월주', y: '연주' }, SUF = { h: '시', d: '일', m: '월', y: '년' }, WK = '일월화수목금토';
  var big = {}, small = {}, byId = {}, list = $('.nw-ps'), hookA = D.querySelector('.hookbar a');
  KEYS.forEach(function (k) { big[k] = $('.nw-p[data-p=' + k + ']'); small[k] = $('.nw-s[data-p=' + k + ']'); });
  var POOL = new Date().getTimezoneOffset() === -540 ? data.pool : data.pool.filter(function (x) { return x.tier !== 'moment'; });   // 시각·요일 문구는 한국 시간대 기기에만
  data.pool.forEach(function (x) { byId[x.id] = x; });
  var CALM = !!(W.PindaHero && W.PindaHero.calm && W.PindaHero.calm()) || !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var state = null, me = null, mine = false, deck = [], pos = 0, swaps = 0, stopped = false, N = 0, recent = [], T = 0, RT = 0, inView = true, cache = {};
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function txt(k, el, v) { if (el && cache[k] !== v) { cache[k] = v; el.textContent = v; } }
  function seen(id) { if (!id) return; recent = recent.filter(function (x) { return x !== id; }).concat(id).slice(-8); ls('pinda_hh', JSON.stringify(recent)); }

  /* ----- 제목: 두 줄(높이는 CSS 가 잡아 둔다). 넘치는 줄만 그 줄을 줄인다(transform) ----- */
  function fit() { var w = E.q.clientWidth; [].forEach.call(E.q.children, function (s) { s.style.transform = ''; var sw = s.scrollWidth; if (sw > w) s.style.transform = 'scale(' + (w / sw).toFixed(3) + ')'; }); }
  function put(t) { E.q.textContent = ''; t.split('|').forEach(function (x) { var s = D.createElement('span'); s.textContent = x; E.q.appendChild(s); }); fit(); E.q.classList.remove('out'); }
  function title(t, anim) { if (!t || t === cache.q) return; var first = cache.q == null; cache.q = t; if (anim && !CALM && !first) { E.q.classList.add('out'); setTimeout(function () { put(cache.q); }, 340); } else put(t); }
  function head() {   // 지금 보여 줄 제목: 방금 넣은 생일 > 다시 온 사람(날마다 다른 줄) > 이번 방문의 문구
    var v = vars(state, me), x;
    if (me) return fill(mine ? data.done[me.i % data.done.length] : data.back[(state.di + N) % data.back.length], v);
    x = byId[deck[pos]]; return x ? fill(x.t, v) : '';
  }

  /* ----- 기둥: 큰 줄(네 기둥)과 작은 줄(네 칸). mine 이면 큰 줄이 "내 사주", 작은 줄이 "지금 하늘"로 자리를 바꾼다 ----- */
  function setBig(k, han, label, read, sr, anim) {
    var li = big[k], g = li.querySelectorAll('.nw-g'), sig = han + '|' + label, first = cache['b' + k] == null;
    if (cache['b' + k] === sig) return; cache['b' + k] = sig;
    function swap() {
      var o = han ? info(han) : null;
      g[0].textContent = han ? han[0] : '?'; g[1].textContent = han ? han[1] : '?';
      g[0].className = 'nw-g ' + (o ? 'e' + o.e : 'nw-u'); g[1].className = 'nw-g ' + (o ? 'e' + o.ze : 'nw-u');
      li.querySelector('.nw-k').textContent = label; li.querySelector('.nw-r').textContent = read; li.querySelector('.nw-sr').textContent = sr;
    }
    if (!anim || CALM || first) return swap();
    li.classList.add('fl'); setTimeout(swap, 250); setTimeout(function () { li.classList.remove('fl'); }, 540);   // 반쯤 접혔을 때 글자를 바꾼다
  }
  function setSmall(k, han, label, hot) {
    var el = small[k], sig = han + '|' + label, b;
    if (cache['s' + k] === sig) return; cache['s' + k] = sig;
    b = el.querySelector('b'); b.textContent = han ? '' : '?';
    if (han) { var o = info(han); [[han[0], o.e], [han[1], o.ze]].forEach(function (x) { var i = D.createElement('i'); i.className = 'e' + x[1]; i.textContent = x[0]; b.appendChild(i); }); }
    el.querySelector('small').textContent = label; el.className = 'nw-s' + (han ? ' got' : '') + (hot ? ' hot' : '');
  }
  function draw(anim) {
    KEYS.forEach(function (k) {
      var p = state[k], o = info(p), m;
      if (mine) {
        m = info(me.han);
        if (k === 'd') setBig(k, me.han, '내 일주', m.ko + '일주', '내 일주 ' + m.ko + '(' + me.han + ')', anim);
        else setBig(k, '', '내 ' + NM[k], ' ', '내 ' + NM[k] + ' ?', anim);
        setSmall(k, p, SM[k], false);
      } else {
        setBig(k, p, LB[k], o.ko + SUF[k], NM[k] + ' ' + o.ko + '(' + p + ')', anim);
        setSmall(k, k === 'd' && me ? me.han : '', '내 ' + NM[k], k === 'd');
      }
    });
    root.classList.toggle('nw-mine', mine); list.setAttribute('aria-label', mine ? '내 사주 네 기둥' : '지금 이 순간의 사주 네 기둥');
  }

  /* ----- 안내 두 줄·버튼·보조 링크 ----- */
  function say(a, b, cls) { var sig = a + '|' + b + '|' + cls; if (cache.say === sig) return; cache.say = sig; E.say.className = 'nw-say' + (cls ? ' ' + cls : ''); E.say.firstChild.textContent = a; E.say.lastChild.textContent = b; }
  function refresh(anim) {   // 기둥·제목·안내·버튼을 지금 상태(state, me, mine)에 맞춘다
    var c = me ? data.names[me.i] || [] : [], v = vars(state, me, c[0]);
    draw(anim); title(head(), anim);
    if (me) say(c[0] ? fill(data.mine, v) : v.meKo + '일주', me.i === state.di ? data.same : fill(data.rel[rel(me.i, state.di)], v), 'res'); else say(data.say[0], data.say[1], '');
    txt('cta', E.cta, data.cta[me ? 1 : 0]);
    txt('alt', E.alt, (me && c[1] ? fill(data.alt[2], v) : data.alt[0]) + ' →'); E.alt.setAttribute('href', me && c[1] ? '/ilju/' + c[1] : '/t');
    txt('re', E.re, data.alt[me ? 3 : 1]);
  }

  /* ----- 문구 교체: 7초 뒤 두 번까지. 화면을 건드리면(누르기·입력 칸) 그 자리에서 멈춘다 ----- */
  function rotate() {
    clearInterval(RT); RT = 0;
    if (CALM || stopped || me || swaps >= 2 || deck.length < 2 || D.hidden || !inView) return;
    RT = setInterval(function () { pos = (pos + 1) % deck.length; swaps++; seen(deck[pos]); title(head(), true); if (swaps >= 2) { clearInterval(RT); RT = 0; } }, 7000);
  }
  function touched() { stopped = true; clearInterval(RT); RT = 0; }
  root.addEventListener('pointerdown', touched, { passive: true }); root.addEventListener('focusin', touched);

  /* ----- 시계: 1초마다(동작 줄이기면 1분마다) 글자만 바꾼다. 기둥이 넘어가면 그때 문구도 다시 뽑는다 ----- */
  function tick() {
    clearTimeout(T); if (D.hidden || !inView) return;
    var t = Date.now(), s = sky(t, data.ym, data.jie, data.ipchun), prev = state, c = s.c, x; state = s;
    txt('date', E.date, c.mo + '월 ' + c.d + '일 ' + WK[c.w] + '요일');
    txt('clock', E.clock, p2(c.h) + ':' + p2(c.mi) + (CALM ? '' : ':' + p2(c.s)) + ' · ' + ZK[(s.hb + 1) % 12] + '시까지 ' + (s.left >= 60 || CALM ? Math.ceil(s.left / 60) + '분' : s.left + '초'));
    x = s.frac.toFixed(3); if (E.prog && cache.f !== x) { cache.f = x; E.prog.style.transform = 'scaleX(' + x + ')'; }
    if (s.di !== data.di && hookA && hookA.firstChild && data.hookAny) txt('hook', hookA.firstChild, data.hookAny + ' ');   // 훅 띠가 다른 날의 값이면 날짜 없는 문구로
    if (!prev) refresh(false);
    else if (prev.h !== s.h || prev.d !== s.d || prev.m !== s.m || prev.y !== s.y) { if (!me) { deck = deal(POOL, s, N, recent); pos = 0; seen(deck[0]); } refresh(true); }
    else if (!me && (byId[deck[pos]] || {}).live) title(head(), false);
    T = setTimeout(tick, CALM ? 60000 - t % 60000 + 40 : 1000 - t % 1000 + 20);
  }

  /* ----- 내 일주: 숫자 8자리를 다 넣는 순간 열린다 ----- */
  function onInput() {
    var d = E.inp.value.replace(/\D/g, '').slice(0, 8), b = birth(d, Date.now()), had = me;
    E.inp.value = d.length > 6 ? d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6) : d.length > 4 ? d.slice(0, 4) + '-' + d.slice(4) : d;
    E.say.setAttribute('aria-live', 'polite');   // 처음 건드린 뒤부터만 읽어 준다(들어오자마자 읽지 않게)
    if (b && !b.bad) { me = b; mine = true; refresh(true); if (D.activeElement === E.inp) { try { E.cta.focus({ preventScroll: true }); } catch (e) { E.inp.blur(); } } return; }   // 초점을 버튼으로 옮긴다(자판이 내려가 열린 기둥이 보인다)
    me = null; mine = false; if (had) refresh(true);
    var yy = +d.slice(0, 4), mm = +d.slice(4, 6), off = (d.length >= 4 && (yy < 1900 || yy > new Date(Date.now() + KST).getUTCFullYear())) || (d.length >= 6 && (mm < 1 || mm > 12));
    if (b || off) say(data.err[0], data.err[1], 'err');
    else if (d.length >= 6) say(fill(data.coach[1], { y: d.slice(0, 4), m: +d.slice(4, 6) }), data.say[1], '');
    else if (d.length >= 4) say(fill(data.coach[0], { y: d.slice(0, 4) }), data.say[1], '');
    else say(data.say[0], data.say[1], '');
  }
  E.inp.addEventListener('input', onInput);
  E.inp.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; if (me) E.cta.click(); else if (E.inp.value) say(data.err[0], data.err[1], 'err'); });
  /* 버튼은 평범한 링크다. 넘어가기 전에 생일만 이 브라우저에 적어 두면 /t/lifetime#start 의 입력 칸이 채워져 있다(pinda-report.js wirePerson 이 pinda_birth 를 읽는다).
     다른 날짜를 넣었으면 다른 사람으로 보고 이름·시간·성별은 비운다. 적어 둔 생일은 다음에 홈의 기질 카드가 서버에 계산을 맡길 때도 쓰인다(pinda-card.js) */
  E.cta.addEventListener('click', function () {
    if (!me) return;
    var o = null; try { o = JSON.parse(ls('pinda_birth') || 'null'); } catch (e) {}
    if (!o || o.date !== me.iso) o = { date: me.iso, calendar: '양력', time: '', gender: '', nick: '', name: '' };   // 같은 날짜로 저장해 둔 정보(음력·이름·시간)는 건드리지 않는다
    ls('pinda_birth', JSON.stringify(o));
  });
  /* 보조 링크 둘째: 평소엔 "음력 생일이면 여기서"(#me), 내 일주가 열린 뒤엔 "다른 생일로 보기" */
  E.re.addEventListener('click', function (e) { if (!me) return; e.preventDefault(); E.inp.value = ''; onInput(); E.inp.focus(); });

  /* ----- 화면 밖·탭 숨김이면 시계와 문구 교체를 멈춘다 ----- */
  function wake() { if (D.hidden || !inView) { clearTimeout(T); clearInterval(RT); RT = 0; } else { tick(); rotate(); } }
  D.addEventListener('visibilitychange', wake);
  if (W.IntersectionObserver) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; wake(); }, { rootMargin: '60px 0px' }).observe(root);
  W.addEventListener('resize', fit, { passive: true });

  /* ----- 시작 ----- */
  N = Math.max(0, parseInt(ls('pinda_hn'), 10) || 0); ls('pinda_hn', String(N + 1));
  try { recent = JSON.parse(ls('pinda_hh') || '[]'); } catch (e) {}
  if (!Array.isArray(recent)) recent = [];   // 저장된 값이 깨졌거나 다른 형식이면 처음부터
  state = sky(Date.now(), data.ym, data.jie, data.ipchun);
  deck = deal(POOL, state, N, recent);
  var sid = E.q.getAttribute('data-nw-q');   // 첫 방문은 서버가 그린 문구를 그대로 첫 줄로(글자가 바뀌어 보이지 않게)
  if (N === 0 && byId[sid] && ok(byId[sid]['if'], state)) deck = [sid].concat(deck.filter(function (x) { return byId[x].tier !== byId[sid].tier; }));   // 같은 묶음의 문구는 빼서 한 방문에 묶음마다 한 줄
  var saved = null; try { saved = JSON.parse(ls('pinda_birth') || 'null'); } catch (e) {}
  /* 다시 온 사람: 저장해 둔 양력 생일로 내 일주 칸을 채워 둔다. 23·00시대로 저장된 생일은 옛 표준시·서머타임에 따라 일주가 하루 밀릴 수 있어 채우지 않는다 */
  var b0 = saved && saved.date && (!saved.calendar || saved.calendar === '양력') && !/^(23|00)/.test(saved.time || '') ? birth(saved.date, Date.now()) : null;
  if (b0 && !b0.bad) { me = b0; E.inp.value = b0.iso; } else seen(deck[0]);
  refresh(false); tick();
  if (!me && E.inp.value) onInput();   // 뒤로 가기로 돌아왔을 때 브라우저가 되살린 입력값
  root.classList.add('nw-on');   // 입력 칸·안내는 준비가 끝난 뒤에만 보인다(dark.css .nw-on)
  if (!(W.performance && performance.now() > 1200)) E.q.classList.add('nw-ok');   // 늦게 떴으면 이미 보이는 제목을 다시 숨기지 않는다
  rotate();
})();
