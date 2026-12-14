/* 사주핀다AI 포스터형 화면 동작 (docs/revamp/VIDEO2-FLOW.md)
   · 인물 상세(/t/<id>, /tojeong): 하단 고정 바, 태어난 시간(시진) 고르기, 결제 판(상품 고르기·결제 금액·상대 정보)
   · 주문 화면: "사주 풀이 열람하기" 뒤의 분석 중 화면 (window.PindaAnalyze, pinda-report.js 가 부른다)
   · 결과: 책장 넘김(◀ ▶·밀어 넘기기·방향키) + 목차 + 전체 보기
   주문·결제·열람 요청 자체는 pinda-report.js 가 한다. 이 파일이 없어도 글은 전부 보인다. */
(function () {
  'use strict';
  var D = document, R = D.documentElement;
  var $ = function (s, r) { return (r || D).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || D).querySelectorAll(s)); };
  var won = function (n) { return (Number(n) || 0).toLocaleString('ko-KR') + '원'; };
  function store(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }

  /* ---------- 태어난 시간: 저장해 둔 시각(HH:MM)을 시진 선택값으로 ---------- */
  function sijinOf(hhmm) {
    if (!hhmm) return '';
    var p = String(hhmm).split(':'), m = (+p[0] || 0) * 60 + (+p[1] || 0);
    if (m >= 1410) return '23:45';                       // 23:30 이후는 밤 자시
    var h = Math.floor((m + 30) / 120) * 2;               // 01:30~03:29 → 2(축시) …
    return (h < 10 ? '0' : '') + h + ':30';
  }
  var saved = store('pinda_birth');
  $$('select[data-sijin]').forEach(function (sel) { sel.value = sel.name === 'a_time' && saved ? sijinOf(saved.time) : ''; if (sel.selectedIndex < 0) sel.selectedIndex = 0; });

  /* ---------- 하단 고정 바 + 결제 판 ---------- */
  var bar = $('[data-pz-bar]');
  if (bar) {
    R.classList.add('has-bar');
    var cta = $('[data-pz-cta]', bar), ck = null, gate = null;   // gate: 결과가 떴는데 로그인 전이면 하단 버튼이 가는 곳(다음 행동)
    var openCk = function () { if (!ck) return; ck.hidden = false; R.style.overflow = 'hidden'; ck.scrollTop = 0; try { history.pushState({ ck: 1 }, ''); } catch (e) {} };
    var closeCk = function () { if (!ck || ck.hidden) return; ck.hidden = true; R.style.overflow = ''; };
    window.addEventListener('popstate', closeCk);
    cta.addEventListener('click', function () {
      if (ck) return openCk();
      if (gate) {   // 로그인 없이 부분 미리보기를 본 상태: 무료 폼을 다시 부르지 않고 '이어서 보기'로 데려간다
        gate.scrollIntoView({ behavior: 'smooth', block: 'center' });
        var lg = $('[data-login]', gate); if (lg) setTimeout(function () { try { lg.focus({ preventScroll: true }); } catch (e) {} }, 450);
        return;
      }
      var st = $('#start'); if (!st) return;
      st.scrollIntoView({ behavior: 'smooth', block: 'start' });
      var first = $('input[name=a_name]', st); if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) {} }, 450);
    });
    D.addEventListener('click', function (ev) { if (ev.target.closest('[data-ck-open]')) { if (ck) openCk(); return; }   // 미리보기 끝의 "이어서 보기"
      if (ev.target.closest('[data-ck-close]')) { closeCk(); try { if (history.state && history.state.ck) history.back(); } catch (e) {} } });
    D.addEventListener('pinda:preview', function () {   // 입력 뒤 결과가 붙었다 → 바의 버튼은 결제 판을 연다
      var res = $('[data-poster-ready]'); ck = $('#checkout');
      if (!res || !ck) {   // 로그인 전 부분 미리보기: 결제 판이 없으니 다음 행동(자세한 풀이 로그인)으로 바꾼다
        ck = null; gate = $('[data-login-gate="view"]') || $('[data-login-gate]') || $('#pay');
        if (gate) cta.textContent = '로그인하고 이어서 보기';
        else if (!res) { cta.textContent = '전체 보기 안내'; gate = $('#pay'); }
        return;
      }
      gate = null;
      cta.textContent = res.dataset.buy === '1' ? (bar.dataset.ctaAfter || '남은 풀이 열기') : '전체 보기 안내';
      var rs = window.PindaResume; window.PindaResume = null;   // 로그인하고 돌아온 경우: 구매 화면을 바로 연다(pinda-report.js 가 미리보기를 다시 만들었다)
      $$('select[data-sijin]', ck).forEach(function (sel) { sel.selectedIndex = 0; });
      var form = $('form[data-report-order]', ck); if (!form) return;   // 로그인 전에는 로그인 안내만 있다
      var sum = $('[data-ck-sum]', ck), off = $('[data-ck-off]', ck), tot = $('[data-ck-total]', ck), btn = $('[data-ck-btn]', ck), pbox = $('[data-ck-partner]', ck);
      var sync = function () {
        var r = $('input[name=plan]:checked', form); if (!r) return;
        var price = +r.dataset.price, list = +r.dataset.sum;
        sum.textContent = won(list); off.textContent = '-' + won(list - price); tot.textContent = won(price); if (btn) btn.textContent = won(price);
        if (pbox) pbox.hidden = r.dataset.partner !== '1';
        var pay = $('[data-ck-pay]', ck);   // 고른 상품에 따라 버튼 문구를 바꾼다: "○○ 풀이 구매하기" / "<묶음 이름> 구매하기". 금액은 위의 상품 줄과 결제 금액 내역에만 있다
        if (pay && r.dataset.buy && form.dataset.mode !== 'test') pay.textContent = r.dataset.buy;
      };
      form.addEventListener('change', function (ev) { if (ev.target.name === 'plan') sync(); });
      if (rs && rs.plan) { var r0 = $('input[name=plan][value="' + rs.plan + '"]', form); if (r0) r0.checked = true; }
      sync();
      if (rs) setTimeout(openCk, 600);
    });
  }

  /* ---------- 가로로 넘기는 카드 묶음(.swp): 밀어 넘기기 + 점 + 좌우 버튼 + 방향키 (19차) ----------
     스크립트가 없어도 손가락으로 밀면 넘어간다(CSS scroll-snap). 여기서는 지금 몇 번째 카드인지 표시하고 버튼으로 넘기게 한다 */
  function swpInit() {
    $$('[data-swp]').forEach(function (w) {
      if (w._swp) return; w._swp = 1;
      var tr = $('.swp-track', w), cards = $$('.swp-card', tr), dots = $$('.swp-dots i', w), pos = $('[data-swp-pos]', w), pv = $('[data-swp-prev]', w), nx = $('[data-swp-next]', w), cur = 0, tm = 0;
      if (!tr || !cards.length) return;
      var at = function () { var c = tr.scrollLeft + tr.clientWidth / 2, best = 0, bd = 1e9; cards.forEach(function (el, i) { var d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - c); if (d < bd) { bd = d; best = i; } }); return best; };
      var paint = function () { if (tr.clientWidth) cur = at(); dots.forEach(function (d, i) { d.classList.toggle('on', i === cur); }); if (pos) pos.textContent = (cur + 1) + ' / ' + cards.length; if (pv) pv.disabled = cur === 0; if (nx) nx.disabled = cur === cards.length - 1; };
      var go = function (i) { i = Math.max(0, Math.min(cards.length - 1, i)); var el = cards[i]; tr.scrollTo({ left: el.offsetLeft - (tr.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' }); cur = i; dots.forEach(function (d, k) { d.classList.toggle('on', k === i); }); if (pos) pos.textContent = (i + 1) + ' / ' + cards.length; if (pv) pv.disabled = i === 0; if (nx) nx.disabled = i === cards.length - 1; };
      tr.addEventListener('scroll', function () { clearTimeout(tm); tm = setTimeout(paint, 90); }, { passive: true });
      if (pv) pv.addEventListener('click', function () { go(cur - 1); });
      if (nx) nx.addEventListener('click', function () { go(cur + 1); });
      tr.addEventListener('keydown', function (ev) { if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); ev.stopPropagation(); go(cur + (ev.key === 'ArrowRight' ? 1 : -1)); } });
      paint();
    });
  }
  swpInit(); D.addEventListener('pinda:preview', function () { setTimeout(swpInit, 30); });

  /* ---------- 분석 중: 실제 생성(열람 요청)이 끝나고, 최소 4초가 지나야 넘어간다 ---------- */
  var STEPS = [['만세력 계산', '태어난 해·달·날·시를 간지로 바꾸고 있어요'], ['오행 분석', '여덟 글자의 오행과 십신 균형을 살피고 있어요'], ['대운 흐름', '10년 단위 대운과 2027년의 흐름을 겹쳐 보고 있어요'], ['사주 풀이 작성', '선생님이 풀이를 한 장씩 엮고 있어요']];
  window.PindaAnalyze = function (promise) {
    return new Promise(function (ok, fail) {
      var done = null, err = null; promise.then(function (j) { done = j; }, function (e) { err = e; });
      var fx = window.PindaFX, wait0 = fx && fx.calm && !fx.calm() && $('.fx-unseal') ? 2300 : 0;   // 봉인 해제 연출이 떠 있으면 끝난 뒤에
      setTimeout(function () {
        var el = D.createElement('div'); el.className = 'anz'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
        el.innerHTML = '<div><h2>사주팔자 분석 중…</h2><p data-t></p><div class="anz-bar"><i></i></div><b data-p>0%</b><ol>' + STEPS.map(function (s) { return '<li>' + s[0] + '</li>'; }).join('') + '</ol></div>';
        D.body.appendChild(el);
        var txt = $('[data-t]', el), barI = $('.anz-bar i', el), pct = $('[data-p]', el), lis = $$('li', el), t0 = Date.now(), i = 0;
        var set = function (n, p) { txt.innerHTML = '<b style="color:#fff;font-size:16px">' + STEPS[n][0] + '</b><br>' + STEPS[n][1]; barI.style.width = p + '%'; pct.textContent = p + '%'; lis.forEach(function (li, k) { li.classList.toggle('on', k < n); }); };
        (function tick() {
          if (err) { el.remove(); return fail(err); }
          if (i < 3) { set(i, [12, 38, 62][i]); i++; return setTimeout(tick, 1050); }
          set(3, done ? 92 : 80);
          if (done && Date.now() - t0 >= 4000) { barI.style.width = '100%'; pct.textContent = '100%'; lis.forEach(function (li) { li.classList.add('on'); }); if (fx && fx.sound) try { fx.sound('chime'); } catch (e) {} return setTimeout(function () { ok(done); }, 500); }
          setTimeout(tick, 160);
        })();
      }, wait0);
    });
  };

  /* ---------- 결과: 책장 넘김 ---------- */
  var bk = $('[data-book]');
  if (bk) {
    var allPgs = $$('[data-pg]', bk), pgs = allPgs, last = pgs.length - 1, cur = 0, KEY = 'pinda_bk:' + location.pathname, rv = 'full';   // rv: 보기 방식 — 'full' 자세히(기존), 'sum' 요약 쪽만(data-v)
    var noEl = $('[data-bk-no]', bk), ttl = $('[data-bk-title]', bk), pos = $('[data-bk-pos]', bk), nowEl = $('[data-bk-now]', bk), prev = $('[data-bk-prev]', bk), next = $('[data-bk-next]', bk), allBtn = $('[data-bk-all]', bk), list = $('[data-bk-list]', bk);
    var isAll = function () { return R.classList.contains('bk-all'); };
    var show = function (i, dir, keep) {
      i = Math.max(0, Math.min(last, i));
      pgs.forEach(function (p, k) { p.classList.toggle('is-on', k === i); });
      pgs[i].style.setProperty('--pgx', (dir < 0 ? -12 : 12) + 'px');   // 화면 옆 여백(16px)보다 짧게: 넘기는 동안 책장이 화면 밖으로 나가지 않는다(17차)
      cur = i; noEl.textContent = pgs[i].dataset.no; ttl.textContent = pgs[i].dataset.title; pos.textContent = (i + 1) + ' / ' + pgs.length; nowEl.textContent = pgs[i].dataset.no + ' · ' + pgs[i].dataset.title;
      prev.disabled = i === 0; next.disabled = i === last; R.classList.toggle('bk-last', i === last);
      try { sessionStorage.setItem(KEY + rv, String(i)); } catch (e) {}
      if (!keep && !isAll()) window.scrollTo(0, Math.max(0, bk.getBoundingClientRect().top + window.pageYOffset - 64));
    };
    var go = function (i, dir) { if (isAll()) { pgs[Math.max(0, Math.min(last, i))].scrollIntoView({ behavior: 'smooth', block: 'start' }); } else show(i, dir); };
    var pageOf = function (el) { for (var k = 0; k < pgs.length; k++) if (pgs[k].contains(el)) return k; return -1; };
    R.classList.add('bk-on');
    var buildList = function () {
      var box = list.firstElementChild; $$('button', box).forEach(function (b) { box.removeChild(b); });
      box.insertAdjacentHTML('beforeend', pgs.map(function (p, k) { return '<button type="button" data-i="' + k + '"><small>' + p.dataset.no + '</small>' + p.dataset.title.replace(/</g, '&lt;') + '</button>'; }).join(''));
    };
    var setMode = function (m, i, init) {   // 요약보기 ↔ 자세히보기: 맞는 쪽만 책장으로 넘긴다
      rv = m === 'sum' ? 'sum' : 'full'; R.classList.toggle('rv-sum', rv === 'sum');
      pgs = allPgs.filter(function (p) { return !p.dataset.v || p.dataset.v === rv; }); last = pgs.length - 1;
      $$('.rv-seg button', bk).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.rv === rv ? 'true' : 'false'); });
      buildList(); if (init) return;
      try { localStorage.setItem('pinda_rv_mode', rv); } catch (e) {}
      allPgs.forEach(function (p) { p.classList.remove('is-on'); }); show(i || 0, 1, isAll());
    };
    var m0 = 'full'; try { m0 = localStorage.getItem('pinda_rv_mode') === 'sum' ? 'sum' : 'full'; } catch (e) {}
    setMode(m0, 0, true);
    bk.addEventListener('click', function (ev) { var b = ev.target.closest('[data-rv]'); if (b) setMode(b.dataset.rv); });
    prev.addEventListener('click', function () { show(cur - 1, -1); });
    next.addEventListener('click', function () { show(cur + 1, 1); });
    $('[data-bk-toc]', bk).addEventListener('click', function () { $$('button', list).forEach(function (b) { b.classList.toggle('on', +b.dataset.i === cur); }); list.hidden = false; });
    list.addEventListener('click', function (ev) { var b = ev.target.closest('button[data-i]'); list.hidden = true; if (b) go(+b.dataset.i, 1); });
    allBtn.addEventListener('click', function () {
      var on = !isAll(); R.classList.toggle('bk-all', on); allBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); allBtn.textContent = on ? '책장으로 보기' : '전체 보기';
      try { localStorage.setItem('pinda_bk_mode', on ? 'all' : 'book'); } catch (e) {}
      if (on) { noEl.textContent = '전체 보기'; ttl.textContent = pgs[0].dataset.title; nowEl.textContent = '전체를 이어서 보는 중'; } else show(cur, 1);
    });
    bk.addEventListener('click', function (ev) {   // 본문 안의 장 링크(#c3) → 그 장이 든 쪽으로
      var a = ev.target.closest('a[href^="#"]'); if (!a) return;
      var t = D.getElementById(a.getAttribute('href').slice(1)), k = t ? pageOf(t) : -1;
      if (k < 0 && t && rv === 'sum' && allPgs.some(function (p) { return p.contains(t); })) { ev.preventDefault(); setMode('full'); k = pageOf(t); if (k >= 0) show(k, 1); return; }   // 요약에서 '자세히 보기' → 자세히보기로 바꿔 그 장으로
      if (k < 0) return;
      if (!isAll()) { ev.preventDefault(); show(k, k < cur ? -1 : 1); }
    });
    D.addEventListener('keydown', function (ev) { if (isAll() || /INPUT|TEXTAREA|SELECT/.test((ev.target.tagName || ''))) return; if (ev.key === 'ArrowRight') show(cur + 1, 1); else if (ev.key === 'ArrowLeft') show(cur - 1, -1); });
    var sx = 0, sy = 0, st = 0;
    bk.addEventListener('touchstart', function (ev) { var t = ev.changedTouches[0]; sx = t.clientX; sy = t.clientY; st = ev.target.closest('.dt,.tjwrap,.cal,table,textarea,.fx-map,.swp') ? 0 : Date.now(); }, { passive: true });
    bk.addEventListener('touchend', function (ev) {
      if (!st || isAll()) return; var t = ev.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Date.now() - st < 700 && Math.abs(dx) > 70 && Math.abs(dy) < 50) show(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    }, { passive: true });
    var start = 0; try { start = +sessionStorage.getItem(KEY + rv) || 0; } catch (e) {}
    if (location.hash) { var h = D.getElementById(location.hash.slice(1)), hk = h ? pageOf(h) : -1;
      if (hk < 0 && h && rv === 'sum' && allPgs.some(function (p) { return p.contains(h); })) { setMode('full', 0, true); hk = pageOf(h); }
      if (hk >= 0) start = hk; }
    show(start, 1, true);
    var mode = null; try { mode = localStorage.getItem('pinda_bk_mode'); } catch (e) {}
    if (mode === 'all') allBtn.click();
  }
})();
