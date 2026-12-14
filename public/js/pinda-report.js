/* 사주핀다AI 사주 선생님·사주 풀이 화면: 무료 미리보기 → 결제 → 열람 → 다시 보기.
   /t/<선생님>, /t/allinone, /t/today, /report/add, /report/<주문> 에서 쓴다. 생년월일은 결제 전에는 서버에 저장하지 않는다. */
(function () {
  'use strict';
  var KEY = 'pinda_birth', ORDERS = 'pinda_reports';
  var ERR = {
    invalid_birth: '생년월일을 다시 확인해 주세요. 음력 생일이라면 음력을 선택해 주세요.',
    invalid_partner_birth: '상대(부모)의 생년월일을 다시 확인해 주세요.', name_required: '아이 이름을 입력해 주세요.', time_required: '자미두수는 태어난 시간이 있어야 명반을 그릴 수 있어요. 태어난 시간을 넣어 주세요.',
    invalid_parent: '원래 주문을 확인할 수 없어요. 주문 화면에서 다시 시도해 주세요.',
    not_on_sale: '결제는 준비 중이에요. 지금은 무료 미리보기까지 볼 수 있어요.',
    trial_used: '무료 전체 풀이는 한 분께 한 번이에요. 이미 보셨어요. 계속 보려면 구매해 주세요.', trial_over: '⏱️ 무료 열람 시간이 끝났어요. 계속 보려면 구매해 주세요.',
    free_ask_used: '무료 풀이의 AI 질문은 한 분께 1번이에요. 이미 받으셨어요.',
    agree_required: '필수 항목 두 가지에 모두 동의해 주세요.',
    pay_failed: '결제창을 열지 못했어요. 잠시 뒤 다시 시도해 주세요.',
    not_paid: '아직 결제가 확인되지 않았어요.',
    build_failed: '사주 풀이를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요. 계속 안 되면 화면 아래 판매자 정보의 연락처로 알려 주세요.',
    login_required: '구매는 로그인한 뒤에 할 수 있어요. 화면을 새로고침한 뒤 다시 시도해 주세요.',
    claimed: '이미 다른 계정의 내 풀이에 담긴 주문이에요.',
    too_many: '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.',
    not_ready: '이 괘의 전체 풀이는 준비 중이에요. 준비되면 바로 볼 수 있어요.',
    invalid_partner_birth: '상대(부모)의 생년월일을 다시 확인해 주세요.', name_required: '아이 이름을 입력해 주세요.', time_required: '자미두수는 태어난 시간이 있어야 명반을 그릴 수 있어요. 태어난 시간을 넣어 주세요.',
    empty: '질문을 적어 주세요.',
    too_long: '질문은 300자까지 쓸 수 있어요. 조금 줄여 주세요.',
    no_left: '이 주문의 질문을 모두 사용했어요.',
    busy: '앞선 질문의 답을 쓰는 중이에요. 잠시 뒤 화면을 새로고침해 주세요.',
    not_open: '사주 풀이를 열람한 뒤에 질문할 수 있어요. 화면을 새로고침해 주세요.',
    ai_off: '지금은 질문을 받을 수 없어요. 잠시 뒤 다시 시도해 주세요. 질문 횟수는 줄지 않았어요.',
    ai_failed: '답을 만들지 못했어요. 잠시 뒤 다시 보내 주세요. 질문 횟수는 줄지 않았어요.',
    ai_refused: '이 질문에는 답하기 어려워요. 다른 질문을 보내 주세요. 질문 횟수는 줄지 않았어요.'
  };
  var payload = null;   // 마지막 미리보기에 쓴 입력(결제할 때 그대로 보냄)
  var lastPreview = '';   // 같은 입력으로 이미 미리보기를 만들었는지(같은 폼을 또 누를 때 서버 계산·IP 한도를 다시 쓰지 않는다)

  /* ---------- GA4 측정 (2026-12-14) ----------
     화면에서 실제로 일어난 단계만 보낸다. 로그인 벽·오류 화면은 세지 않는다.
       view_item      : 상품 페이지를 열었을 때(폼에 실린 상품 정보)
       report_preview : 무료 미리보기가 실제로 나왔을 때(부분/전체)
       begin_checkout : 주문이 실제로 만들어져 결제창을 열 때
       select_item    : 추가 구매에서 상품을 고를 때
     purchase 는 결제 확인 전에는 절대 보내지 않는다(확인은 서버·페이앱 몫). */
  function track(name, params) { try { if (typeof window.gtag === 'function') window.gtag('event', name, params); } catch (e) {} }
  function planItems(el, fallbackId) {
    var d = (el && el.dataset) || {}, id = d.planId || d.plan || fallbackId || '';
    if (!id) return null;
    var price = Number(d.planPrice || 0), it = { item_id: String(id), item_name: String(d.planName || id), price: price };
    return { items: [it], value: price, currency: 'KRW' };
  }

  /* ---------- 페이앱 결제창 (JS 방식) ----------
     결제창에 넘기는 값(상품명·금액·주문번호·서명 등)은 전부 서버가 내려준 것을 그대로 쓴다. 휴대폰 번호는 우리 화면에서 받지 않는다(recvphone 은 빈 값, 필요하면 구매자가 페이앱 결제창에서 넣는다). */
  var PAYAPP_SRC = 'https://lite.payapp.kr/public/api/v2/payapp-lite.js', PAY_WIN = 'PayAppWindow', payLoading = null;
  function loadPayApp() {
    if (window.PayApp) return Promise.resolve();
    if (!payLoading) payLoading = new Promise(function (ok, fail) {
      var s = document.createElement('script'); s.src = PAYAPP_SRC; s.async = true;
      s.onload = function () { window.PayApp ? ok() : fail(new Error('payapp')); };
      s.onerror = function () { payLoading = null; fail(new Error('payapp')); };
      document.head.appendChild(s);
    });
    return payLoading;
  }
  function openPay(p) {
    var P = window.PayApp; if (!P || !p) return false;
    P.setDefault('userid', p.userid); P.setDefault('shopname', p.shopname);
    Object.keys(p).forEach(function (k) { if (k !== 'userid' && k !== 'shopname') P.setParam(k, p[k]); });
    P.payrequest();
    return true;
  }
  // 결제가 끝나 결제창(새 창)이 주문 화면으로 돌아온 경우: 원래 창에 주문 화면을 띄우고 결제창은 닫는다 (안 되면 이 창에서 그대로 본다)
  try { if (window.name === PAY_WIN && window.opener && !window.opener.closed && /^\/report\/R/.test(location.pathname)) { window.opener.location.href = location.href; window.close(); } } catch (e) {}

  function toast(msg) { var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2800); }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function fmtDate(v) { var d = String(v || '').replace(/\D/g, '').slice(0, 8); return d.length > 6 ? d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6) : d.length > 4 ? d.slice(0, 4) + '-' + d.slice(4) : d; }
  function checkDate(v, who) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length !== 8) return who + '생년월일 8자리를 입력해 주세요. (예: 19900215)';
    var y = +d.slice(0, 4), m = +d.slice(4, 6), day = +d.slice(6);
    if (y < 1900 || y > new Date().getFullYear() || m < 1 || m > 12 || day < 1 || day > 31) return who + '생년월일을 확인해 주세요.';
    return '';
  }
  function api(method, url, body) {
    return fetch(url, { method: method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(ERR[j.error] || '잠시 뒤 다시 시도해 주세요.'); e.code = j.error; throw e; } return j; }); });
  }
  function showErr(form, msg) { var e = form.querySelector('.err'); if (e) { e.textContent = msg || ''; e.hidden = !msg; } }
  function person(form, px) {
    var el = function (n) { return form.elements[px + n]; }, v = function (n) { var x = el(n); return x ? String(x.value || '').trim() : ''; };
    return { name: v('name'), date: fmtDate(v('date')), calendar: v('calendar') || '양력', time: el('notime') && el('notime').checked ? '' : v('time'), gender: v('gender') };
  }
  function wirePerson(form, px, saved) {
    var date = form.elements[px + 'date'], nt = form.elements[px + 'notime'], time = form.elements[px + 'time'];
    if (!date) return;
    date.addEventListener('input', function () { date.value = fmtDate(date.value); });
    if (nt) nt.addEventListener('change', function () { time.disabled = nt.checked; if (!nt.checked) time.focus(); });
    if (saved) {
      date.value = fmtDate(saved.date);
      var set = function (n, val) { var x = form.elements[px + n]; if (x && val != null) x.value = val; };
      set('calendar', saved.calendar || '양력'); set('gender', saved.gender || ''); set('name', saved.name || saved.nick || '');
      if (nt) { nt.checked = !saved.time; time.disabled = !saved.time; set('time', saved.time || ''); }
    }
  }
  /* ---------- 로그인하고 이어 가기 (19차) ----------
     구매는 로그인한 사람만 할 수 있다. 로그인 버튼을 누르면 지금 입력한 사주 정보와 고른 상품을 이 탭에만(sessionStorage) 잠깐 적어 두고 로그인으로 보낸다.
     로그인하고 같은 화면으로 돌아오면 미리보기를 다시 만들고 구매 화면을 연다. 적어 둔 것은 한 번 쓰고 지운다(30분이 지나면 쓰지 않는다). */
  var RESUME = 'pinda_resume', HERE = location.pathname + location.search;
  function sget(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function sset(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var resume = sget(RESUME);
  if (resume && (resume.path !== HERE || Date.now() - resume.at > 1800e3)) { if (Date.now() - resume.at > 1800e3) sset(RESUME, null); resume = null; }
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[data-login]'); if (!a) return;
    ev.preventDefault();
    var sel = document.querySelector('form[data-report-order] input[name=plan]:checked, form[data-upsell-order] input[name=plan]:checked');
    sset(RESUME, { path: HERE, payload: payload, plan: sel ? sel.value : '', view: a.closest('[data-login-gate="view"]') ? 1 : 0, at: Date.now() });
    location.href = '/api/auth/' + a.dataset.login + '/start?returnTo=' + encodeURIComponent(HERE);
  });
  function fillPerson(form, px, p) {
    if (!p) return;
    var el = function (n) { return form.elements[px + n]; }, set = function (n, v) { var x = el(n); if (x && v != null) x.value = v; };
    set('name', p.name || ''); set('date', fmtDate(p.date)); set('calendar', p.calendar || '양력'); set('gender', p.gender || '');
    var nt = el('notime'), tm = el('time');
    if (nt && tm) { nt.checked = !p.time; tm.disabled = !p.time; tm.value = p.time || ''; } else if (tm) { tm.value = p.time || ''; if (tm.selectedIndex < 0) tm.selectedIndex = 0; }
  }
  function openBuyBox(btn) {
    var box = btn && document.getElementById(btn.getAttribute('aria-controls')); if (!box) return null;
    box.hidden = false; btn.setAttribute('aria-expanded', 'true'); btn.hidden = true;
    if (box.querySelector('form[data-mode=js]')) loadPayApp().catch(function () {});
    return box;
  }
  function remember(a) { var old = store(KEY) || {}; store(KEY, { date: a.date, calendar: a.calendar, time: a.time, gender: a.gender, nick: old.nick || '', name: a.name || old.name || '' }); }

  /* ---------- 로그인한 계정에 저장한 내 기본 정보 (2026-11-23) ----------
     로그인한 사람에게는 '내 계정에 저장' 체크 칸을 보여 주고, 고르면 미리보기에 쓴 내 정보(이름·생년월일·달력·시간·성별)를 계정에 저장한다(PUT /api/me/profile).
     다음에는 어느 기기에서든 칸을 채우고 '이 정보로 바로 보기'를 보여 준다. '다른 사람 입력'을 누르면 칸을 비우고 그 입력은 저장하지 않는다.
     자녀 상품·한 사람 추가 주문은 내 정보가 아니라 쓰지 않는다. '저장 정보 지우기'는 계정에서 지운다(DELETE /api/me/profile). */
  var meP = null;
  function mine() { return meP || (meP = api('GET', '/api/auth/me').then(function (j) { return j.user || null; }).catch(function () { return null; })); }
  function clearPerson(form, px) {
    ['name', 'date'].forEach(function (n) { var x = form.elements[px + n]; if (x) x.value = ''; });
    form.querySelectorAll('input[type=radio][name="' + px + 'gender"]').forEach(function (r) { r.checked = r.value === '' ; });
    fillPerson(form, px, { name: '', date: '', calendar: '양력', time: '', gender: null });
  }
  function offerMine(form, px) {
    mine().then(function (u) {
      if (!u || form.querySelector('[data-mine-save]')) return;
      var btn = form.querySelector('button[type=submit]');
      var ck = document.createElement('label'); ck.className = 'chk mine-ck';
      var p = u.profile;   // 처음에는 꺼 두고 회원이 직접 고른다(2026-11-23). 이미 저장해 둔 회원은 켜 둔 채로 보여 줘 바뀐 정보가 이어서 저장된다
      ck.innerHTML = '<input type="checkbox" data-mine-save' + (p && p.date ? ' checked' : '') + '> 내 계정에 저장하고 다음엔 바로 보기';
      if (btn) btn.parentNode.insertBefore(ck, btn);
      if (!p || !p.date) return;
      fillPerson(form, px, p);
      var box = document.createElement('div'); box.className = 'mine'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', '저장된 내 정보');
      box.innerHTML = '<p><b></b><span>계정에 저장된 정보로 채웠어요</span></p><div><button type="button" class="mine-go">이 정보로 바로 보기</button><button type="button" class="mine-x">다른 사람 입력</button><button type="button" class="mine-del">저장 정보 지우기</button></div>';
      box.querySelector('b').textContent = (p.name ? p.name + '님 · ' : '') + fmtDate(p.date) + ' (' + (p.calendar || '양력') + ')' + (p.gender ? ' · ' + p.gender : '');
      box.querySelector('.mine-go').addEventListener('click', function () { if (form.requestSubmit) form.requestSubmit(); else if (btn) btn.click(); });
      box.querySelector('.mine-x').addEventListener('click', function () { form.dataset.other = '1'; clearPerson(form, px); box.remove(); var d = form.elements[px + 'name'] || form.elements[px + 'date']; if (d) d.focus(); });
      box.querySelector('.mine-del').addEventListener('click', function () {
        api('DELETE', '/api/me/profile').then(function () { u.profile = null; store(KEY, null); clearPerson(form, px); box.remove(); toast('계정에 저장한 정보를 지웠어요'); }).catch(function (e) { toast(e.message); });
      });
      form.insertBefore(box, form.firstChild);
    });
  }
  function saveMine(form, a) {
    var ck = form.querySelector('[data-mine-save]'); if (!ck || !ck.checked || form.dataset.other === '1') return;
    mine().then(function (u) {
      if (!u) return; var p = u.profile || {};
      if (['name', 'date', 'calendar', 'time', 'gender'].every(function (k) { return String(a[k] || '') === String(p[k] || ''); })) return;
      api('PUT', '/api/me/profile', { profile: a }).then(function (j) { u.profile = j.user && j.user.profile; }).catch(function () {});
    });
  }

  /* ---------- 무료 미리보기 ---------- */
  document.querySelectorAll('form[data-report-form]').forEach(function (form) {
    var result = form.parentElement.querySelector('[data-report-result]') || form.nextElementSibling || document.querySelector('[data-report-result]'), btn = form.querySelector('button[type=submit]');
    var hasB = !!form.elements['b_date'], isAddon = !!form.dataset.parent, isKid = !!form.dataset.kid, optB = !!form.dataset.bOptional;   // 자녀 상품: 아이 이름 필수, 부모 정보는 선택. 내 정보로 기억하지 않는다
    wirePerson(form, 'a_', isAddon || isKid ? null : store(KEY)); if (hasB) wirePerson(form, 'b_', null);
    var back = resume && resume.payload && resume.payload.plan === form.dataset.plan ? resume : null;   // 로그인하고 돌아왔다
    if (!isAddon && !isKid && !back) offerMine(form, 'a_');
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); showErr(form, '');
      var a = person(form, 'a_'), b = hasB ? person(form, 'b_') : null;
      if (isKid && !a.name) { try { form.elements.a_name.focus(); } catch (e) {} return showErr(form, '아이 이름을 입력해 주세요.'); }
      if (optB && b && !b.date) b = b.name ? { name: b.name, date: '' } : null;
      var bad = checkDate(a.date, isKid ? '아이 ' : hasB ? '내 ' : '') || (b && (b.date || !optB) ? checkDate(b.date, isKid ? '부모 ' : '상대 ') : '');
      if (bad) return showErr(form, bad);
      var label = btn.textContent; btn.disabled = true; btn.textContent = '만세력 계산 중…';
      try {
        payload = { plan: form.dataset.plan, person: a, partner: b, parent: form.dataset.parent || undefined, pk: form.dataset.pk || undefined, test: form.dataset.test || undefined, year: form.dataset.year || undefined, poster: form.dataset.poster || undefined };
        var sig = JSON.stringify(payload);
        if (sig === lastPreview && String(result.innerHTML || '').trim()) {   // 같은 입력으로 이미 결과가 떠 있다 → 서버를 다시 부르지 않고 결과로 이동
          result.scrollIntoView({ behavior: 'smooth', block: 'start' }); btn.disabled = false; btn.textContent = label; return;
        }
        var j = await api('POST', '/api/report/preview', payload);
        lastPreview = sig;
        if (!isAddon && !isKid) { remember(a); saveMine(form, a); }
        result.innerHTML = j.html; result.hidden = false;
        if (!j.login) { var pvIt = planItems(form); if (pvIt) { pvIt.preview_scope = j.partial ? 'partial' : 'full'; track('report_preview', pvIt); } }   // 실제로 미리보기가 나온 때만
        document.dispatchEvent(new CustomEvent('pinda:preview', { detail: { poster: !!j.poster } }));   // 포스터 화면(pinda-poster.js)이 하단 바·결제 판을 준비한다
        if (window.PindaResume && !j.poster) { window.PindaResume = null; var bb = openBuyBox(result.querySelector('[data-buy-open]')); if (bb) { setTimeout(function () { bb.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 300); btn.disabled = false; btn.textContent = label; return; } }   // 묶음·추가 화면: 구매 칸을 바로 연다
        if (result.querySelector('form[data-report-order][data-mode=js]')) loadPayApp().catch(function () {});   // 결제 버튼을 누르기 전에 미리 불러 둠
        setTimeout(function () { result.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
      } catch (e) { showErr(form, e.message); }
      btn.disabled = false; btn.textContent = label;
    });
    if (back) {   // 적어 둔 입력으로 미리보기를 다시 만들고(pinda-poster.js 가 구매 화면을 연다) 적어 둔 것은 지운다
      fillPerson(form, 'a_', back.payload.person); if (hasB) fillPerson(form, 'b_', back.payload.partner);
      window.PindaResume = back.view ? null : { plan: back.plan || '' }; sset(RESUME, null); resume = null;   // 미리보기 로그인이었으면 구매 판은 열지 않는다
      setTimeout(function () { if (form.requestSubmit) form.requestSubmit(); else btn.click(); }, 350);
    }
  });

  (function () { var f = document.querySelector('form[data-report-form]'), it = f && planItems(f); if (it) track('view_item', it); })();   // 상품 페이지 진입 1회

  /* ---------- 결제 (미리보기 아래에 생기는 칸) ---------- */
  document.addEventListener('submit', async function (ev) {
    var form = ev.target.closest && ev.target.closest('form[data-report-order]'); if (!form) return;
    ev.preventDefault(); showErr(form, '');
    if (!payload) return showErr(form, '미리보기를 먼저 만들어 주세요.');
    // 결제 판: 고른 상품(단품·묶음), 묶음에 궁합이 들어 있으면 상대 정보. 휴대폰 번호는 받지 않는다
    var sel = form.elements.plan, planId = (sel && sel.value) || payload.plan;
    var pbox = form.querySelector('[data-ck-partner]'), partner = payload.partner;
    if (pbox && !pbox.hidden) { partner = person(form, 'b_'); var badB = checkDate(partner.date, '상대 '); if (badB) return showErr(form, badB); }
    if (!form.elements.agreeDigital.checked || !form.elements.agreeTerms.checked) return showErr(form, ERR.agree_required);
    var btn = form.querySelector('button[type=submit]'), label = btn.textContent; btn.disabled = true; btn.textContent = '주문을 만드는 중…';
    // 결제창은 버튼을 누른 그 순간에 열어야 팝업 차단에 걸리지 않는다. 빈 창을 먼저 열고, 주문이 만들어지면 그 창에 페이앱 결제창을 띄운다.
    var pre = null;
    if (form.dataset.mode === 'js') { try { pre = window.open('', PAY_WIN, 'width=480,height=760,resizable=1,scrollbars=yes'); if (pre && pre.document) pre.document.write('<meta name="viewport" content="width=device-width,initial-scale=1"><p style="font:16px sans-serif;padding:24px">결제창을 여는 중이에요…</p>'); } catch (e) {} }
    try {
      var body = Object.assign({}, payload, { plan: planId, partner: partner, agreeDigital: true, agreeTerms: true, trial: form.dataset.trial ? 1 : undefined });
      var j = await api('POST', '/api/report/order', body);
      lastPreview = '';   // 주문을 만들었으니 같은 입력이라도 다시 눌렀을 때는 서버가 새 주문을 받게 둔다
      { var coIt = planItems(form, planId); if (coIt) track('begin_checkout', coIt); }   // 주문이 실제로 만들어진 때만
      var list = store(ORDERS) || []; list.unshift({ id: j.id, k: j.k, plan: payload.plan, at: Date.now() }); store(ORDERS, list.slice(0, 10));
      if (j.pay) {   // 페이앱 결제창 → 이 창은 주문 화면으로 (결제 확인을 기다리고, 창이 안 떴으면 거기서 다시 열 수 있음)
        try { await loadPayApp(); openPay(j.pay); } catch (e) { if (pre) try { pre.close(); } catch (e2) {} }
        setTimeout(function () { location.href = j.url; }, 900); return;
      }
      location.href = j.url || j.payurl; return;
    } catch (e) { if (pre) try { pre.close(); } catch (e2) {} showErr(form, e.message); }
    btn.disabled = false; btn.textContent = label;
  });

  /* ---------- 결제 뒤 추가 구매 (주문 화면의 "함께 보면 좋은 풀이"). 값은 서버가 다시 계산한다 ---------- */
  document.querySelectorAll('form[data-upsell-order]').forEach(function (form) {
    var pbox = form.querySelector('[data-ck-partner]');
    if (form.elements['b_date']) wirePerson(form, 'b_', null);
    var sync = function () { var r = form.querySelector('input[name=plan]:checked'); if (!r) return; if (pbox) pbox.hidden = r.dataset.partner !== '1'; };
    form.addEventListener('change', function (ev) { if (ev.target.name === 'plan') { var r0 = form.querySelector('input[name=plan]:checked'); if (r0) { var lb = r0.closest('label'), nm = lb && lb.querySelector('.t') ? lb.querySelector('.t').textContent : r0.value; track('select_item', { items: [{ item_id: r0.value, item_name: String(nm).replace(/^BEST\s*/, '').trim(), price: Number(r0.dataset.price || 0) }], value: Number(r0.dataset.price || 0), currency: 'KRW' }); } sync(); } }); sync();
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); showErr(form, '');
      var r = form.querySelector('input[name=plan]:checked'); if (!r) return;
      var partner = null;
      if (pbox && !pbox.hidden) { partner = person(form, 'b_'); var bad = checkDate(partner.date, '상대 '); if (bad) return showErr(form, bad); }
      if (!form.elements.agreeDigital.checked || !form.elements.agreeTerms.checked) return showErr(form, ERR.agree_required);
      var btn = form.querySelector('button[type=submit]'), label = btn.innerHTML; btn.disabled = true; btn.textContent = '주문을 만드는 중…';
      var pre = null;
      if (form.dataset.mode === 'js') { try { pre = window.open('', PAY_WIN, 'width=480,height=760,resizable=1,scrollbars=yes'); if (pre && pre.document) pre.document.write('<meta name="viewport" content="width=device-width,initial-scale=1"><p style="font:16px sans-serif;padding:24px">결제창을 여는 중이에요…</p>'); } catch (e) {} }
      try {
        var j = await api('POST', '/api/report/order', { plan: r.value, from: form.dataset.from, fk: form.dataset.fk, partner: partner, agreeDigital: true, agreeTerms: true });
        track('begin_checkout', { items: [{ item_id: r.value, item_name: r.value, price: Number(r.dataset.price || 0) }], value: Number(r.dataset.price || 0), currency: 'KRW' });   // 추가 주문이 실제로 만들어진 때만
        if (j.pay) { try { await loadPayApp(); openPay(j.pay); } catch (e) { if (pre) try { pre.close(); } catch (e2) {} } setTimeout(function () { location.href = j.url; }, 900); return; }
        location.href = j.url || j.payurl; return;
      } catch (e) { if (pre) try { pre.close(); } catch (e2) {} showErr(form, e.message); }
      btn.disabled = false; btn.innerHTML = label;
    });
  });

  /* ---------- 햇살 도령: 오늘의 운세 (로그인 후) ---------- */
  document.querySelectorAll('form[data-today-form]').forEach(function (form) {
    var result = form.parentElement.querySelector('[data-report-result]'), btn = form.querySelector('button[type=submit]');
    wirePerson(form, 'a_', store(KEY)); offerMine(form, 'a_');
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); showErr(form, '');
      var a = person(form, 'a_'), bad = checkDate(a.date, '');
      if (bad) return showErr(form, bad);
      saveMine(form, a);
      var label = btn.textContent; btn.disabled = true; btn.textContent = '오늘의 운세를 보는 중…';
      try {
        var j = await api('POST', '/api/teacher/today', { person: a, hasChild: !!(form.elements.hasChild && form.elements.hasChild.checked) });
        remember(a); window.PindaToday = a; result.innerHTML = j.html; result.setAttribute('data-pinda-result', '');
        if (result.querySelector('form[data-tqa-order][data-mode=js]')) loadPayApp().catch(function () {});   // 질문권 결제창을 미리 불러 둠
        window.dispatchEvent(new CustomEvent('pinda:card', { detail: j }));   // 카드 버튼(이미지 저장·공유·궁합 초대)은 pinda-card.js 가 맡음
        setTimeout(function () { result.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
      } catch (e) { showErr(form, e.message); }
      btn.disabled = false; btn.textContent = label;
    });
    // 계정에 저장해 둔 생년월일이 있으면 로그인하자마자 바로 열어 준다("짜잔"). 다른 사람 입력을 고르면 하지 않는다
    mine().then(function (u) {
      if (!u || !u.profile || !u.profile.date || /[?&]other=1/.test(location.search)) return;
      setTimeout(function () { if (!form.dataset.other && !result.innerHTML.trim() && !btn.disabled) { if (form.requestSubmit) form.requestSubmit(); else btn.click(); } }, 450);
    });
  });

  /* ---------- 오늘의 운세 질문권 (3회 2,900원): 결과 아래에서 처음 구매, 질문 화면에서 3회씩 추가 구매 ---------- */
  document.addEventListener('submit', async function (ev) {
    var form = ev.target.closest && ev.target.closest('form[data-tqa-order]'); if (!form) return;
    ev.preventDefault(); showErr(form, '');
    if (!form.elements.agreeDigital.checked || !form.elements.agreeTerms.checked) return showErr(form, ERR.agree_required);
    var thread = form.dataset.thread || '';
    if (!thread && !window.PindaToday) return showErr(form, '생년월일을 넣어 오늘의 운세를 먼저 열어 주세요.');
    var btn = form.querySelector('button[type=submit]'), label = btn.textContent; btn.disabled = true; btn.textContent = '주문을 만드는 중…';
    var pre = null;
    if (form.dataset.mode === 'js') { try { pre = window.open('', PAY_WIN, 'width=480,height=760,resizable=1,scrollbars=yes'); if (pre && pre.document) pre.document.write('<meta name="viewport" content="width=device-width,initial-scale=1"><p style="font:16px sans-serif;padding:24px">결제창을 여는 중이에요…</p>'); } catch (e) {} }
    try {
      var body = { plan: 'tqa', agreeDigital: true, agreeTerms: true, test: form.dataset.test || undefined };
      if (thread) { body.thread = thread; body.tk = form.dataset.tk; } else body.person = window.PindaToday;
      var j = await api('POST', '/api/report/order', body);
      if (j.pay) { try { await loadPayApp(); openPay(j.pay); } catch (e) { if (pre) try { pre.close(); } catch (e2) {} } setTimeout(function () { location.href = j.url; }, 900); return; }
      location.href = j.url || j.payurl; return;
    } catch (e) { if (pre) try { pre.close(); } catch (e2) {} showErr(form, e.message); }
    btn.disabled = false; btn.textContent = label;
  });

  /* ---------- 선생님 영상: 소리 없이 자동 반복. 소리는 버튼으로 켜고, 연출(report-fx.js)의 효과음 설정과 함께 움직인다 ----------
     · 영상 소리를 켜면 꺼져 있던 효과음도 켠다  · 오른쪽 위 스피커 버튼으로 효과음을 끄면 영상 소리도 꺼진다 */
  function fxSoundOn() { try { return (JSON.parse(localStorage.getItem('pinda_fx') || '{}') || {}).s !== 0; } catch (e) { return true; } }
  function videoSound(box, on) {
    var v = box.querySelector('video'), b = box.querySelector('[data-video-sound]'); if (!v) return;
    v.muted = !on;
    if (on) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    if (b) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? '🔊 소리 끄기' : '🔇 소리 켜기'; }
  }
  document.querySelectorAll('[data-teacher-video]').forEach(function (box) {
    var v = box.querySelector('video'), src = v && v.querySelector('source'); if (!v) return;
    (src || v).addEventListener('error', function () {   // 영상을 못 불러오면 그림으로
      var im = document.createElement('img'); im.src = v.poster; im.alt = v.getAttribute('aria-label') || ''; im.width = v.width; im.height = v.height; box.replaceWith(im);
    });
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { v.removeAttribute('autoplay'); v.pause(); }   // 동작 줄이기 설정이면 멈춘 그림으로 두고, 소리 버튼을 누르면 재생
  });

  /* ---------- 질문 시트: 플로팅 버튼·장 끝 버튼으로 열고(닫기: ✕·바깥·Esc), 추천 질문 칩은 입력칸에 채운다 ---------- */
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest && ev.target.closest('[data-ask-fab],[data-ask-open],[data-ask-close],[data-ask-pick]'), sec = document.querySelector('[data-ask]');
    if (!el || !sec) return;
    var root = document.documentElement, ta = sec.querySelector('textarea[name=q]');
    if (el.hasAttribute('data-ask-close')) { root.classList.remove('ask-open'); return; }
    if (!el.hasAttribute('data-ask-pick')) root.classList.add('ask-open');
    var text = el.getAttribute('data-ask-pick') || el.getAttribute('data-ask-stem');
    if (text && ta && !ta.readOnly) { ta.value = text; ta.dispatchEvent(new Event('input')); ta.focus(); ta.setSelectionRange(text.length, text.length); }
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') document.documentElement.classList.remove('ask-open'); });

  /* ---------- 사주 풀이 화면: 선생님께 더 물어보기 (결제자 자유 질문) ---------- */
  document.querySelectorAll('[data-ask]').forEach(function (sec) {
    var form = sec.querySelector('form[data-ask-form]'); if (!form) return;
    var ta = form.elements.q, btn = form.querySelector('button[type=submit]'), cnt = sec.querySelector('[data-ask-count]'), list = sec.querySelector('[data-ask-list]'), busy = false;
    ta.addEventListener('input', function () { if (cnt) cnt.textContent = ta.value.length; });
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); if (busy) return; showErr(form, '');
      var q = ta.value.trim();
      if (q.length < 2) return showErr(form, ERR.empty);
      if (q.length > 300) return showErr(form, ERR.too_long);
      var label = btn.textContent; busy = true; btn.disabled = true; ta.readOnly = true; btn.textContent = '선생님이 답을 쓰는 중… (20~40초)';
      try {
        var j = await api('POST', '/api/report/ask', { id: sec.dataset.id, k: sec.dataset.k, no: Number(sec.dataset.no) || 1, q: q });
        list.insertAdjacentHTML('beforeend', j.html); sec.classList.remove('noprint');
        ta.value = ''; if (cnt) cnt.textContent = '0';
        var left = sec.querySelector('[data-ask-left]'); if (left) left.textContent = '남은 질문 ' + j.left + '개';
        var fabLeft = document.querySelector('[data-ask-fab-left]'); if (fabLeft) fabLeft.textContent = j.left ? '남은 ' + j.left + '개' : '문답 보기';
        if (!j.left) { form.hidden = true; var done = sec.querySelector('[data-ask-done]'); if (done) done.hidden = false; }
        var last = list.lastElementChild; if (last) setTimeout(function () { last.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
      } catch (e) {
        showErr(form, e.message);
        if (e.code === 'no_left') { form.hidden = true; var d2 = sec.querySelector('[data-ask-done]'); if (d2) d2.hidden = false; }
      }
      busy = false; btn.disabled = false; ta.readOnly = false; btn.textContent = label;
    });
  });

  /* ---------- 주문 화면: 열람하기, 결제 확인 대기, 링크 복사, 인쇄 ---------- */
  document.addEventListener('click', async function (ev) {
    var open = ev.target.closest('[data-report-open]'), copy = ev.target.closest('[data-copy]'), print = ev.target.closest('[data-print]'), pay = ev.target.closest('[data-pay-open]');
    var vs = ev.target.closest('[data-video-sound]');
    if (vs) {   // 선생님 영상 소리 켜기·끄기
      var vb = vs.closest('[data-teacher-video]'), vv = vb && vb.querySelector('video');
      if (vv) { if (vv.muted && !fxSoundOn() && window.PindaFX) window.PindaFX.set('s', 1); videoSound(vb, vv.muted); }
      return;
    }
    if (ev.target.closest('[data-fx-set="s"]')) setTimeout(function () { if (!fxSoundOn()) document.querySelectorAll('[data-teacher-video]').forEach(function (b) { videoSound(b, false); }); }, 30);   // 효과음을 끄면 영상 소리도 끈다
    var bo = ev.target.closest('[data-buy-open]');
    if (bo) { var bx = openBuyBox(bo); if (bx) setTimeout(function () { bx.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 60); return; }   // '구매하기'·'추가 구매하기': 금액이 든 구매 칸을 연다
    var claim = ev.target.closest('[data-report-claim]');
    if (claim) {   // 로그인 전에 산 주문을 내 풀이에 담는다
      var ce = claim.parentElement.parentElement.querySelector('.err'); claim.disabled = true;
      try { await api('POST', '/api/report/claim', { id: claim.dataset.id, k: claim.dataset.k }); toast('내 풀이에 담았어요'); var ln = document.createElement('a'); ln.className = 'btn ghost'; ln.href = '/my'; ln.textContent = '내 풀이에서 보기'; claim.replaceWith(ln); }
      catch (e) { if (ce) { ce.textContent = e.message; ce.hidden = false; } claim.disabled = false; }
      return;
    }
    if (ev.target.closest('[data-logout]')) { try { await fetch('/api/auth/logout', { method: 'POST' }); } catch (e) {} location.reload(); return; }
    if (print) return window.print();
    if (pay) {   // 주문 화면의 '결제창 열기' (페이앱 스크립트는 이 화면에서 미리 불러 둠 → 누르는 즉시 열림)
      var pp = null; try { pp = JSON.parse(pay.dataset.pay); } catch (e) {}
      if (!openPay(pp)) loadPayApp().then(function () { openPay(pp); }).catch(function () { toast(ERR.pay_failed); });
      return;
    }
    if (copy) { try { await navigator.clipboard.writeText(copy.dataset.copy); toast('링크를 복사했어요'); } catch (e) { prompt('아래 링크를 복사해 보관해 주세요', copy.dataset.copy); } return; }
    if (!open) return;
    var err = open.parentElement.querySelector('.err'); open.disabled = true;
    try { var req = api('POST', '/api/report/open', { id: open.dataset.id, k: open.dataset.k }); var j = window.PindaAnalyze ? await window.PindaAnalyze(req) : await req; location.href = j.url; }   // 분석 중 화면(pinda-poster.js): 실제 생성이 끝나고 최소 4초 뒤에 넘어간다
    catch (e) { if (err) { err.textContent = e.message; err.hidden = false; } open.disabled = false; }
  });
  // 주문 화면에서 로그인하고 돌아왔다: 추가 구매 칸을 열고 고른 상품을 되살린다
  if (resume && !document.querySelector('form[data-report-form]')) {
    var ub = document.querySelector('[data-buy-open]'), ubox = openBuyBox(ub);
    if (ubox) { var rr = resume.plan && ubox.querySelector('input[name=plan][value="' + resume.plan + '"]'); if (rr) { rr.checked = true; rr.dispatchEvent(new Event('change', { bubbles: true })); } setTimeout(function () { ubox.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 300); }
    sset(RESUME, null); resume = null;
  }
  /* ---------- GA4 purchase (2026-12-14) ----------
     결제 완료는 페이앱 통보를 서버가 검증해 state='paid' 로 바꾼 주문에서만, 서버가 이 화면에 값(transaction_id·value·currency·items)을 내려온다.
     테스트 주문·무료 풀이(0원)·가짜 결제는 서버가 값을 내려보내지 않는다. 화면은 이 표시가 있을 때만 한 번 보내고, 보낸 뒤 /api/report/purchased 로 확인을 남긴다. */
  var gp = document.querySelector('[data-ga-purchase]');
  if (gp) {
    var GA_KEY = 'pinda_buy:' + gp.dataset.id;
    var ackBuy = function () { if (gp.dataset.ack === '1') return; gp.dataset.ack = '1'; api('POST', '/api/report/purchased', { id: gp.dataset.id, k: gp.dataset.k }).catch(function () {}); };
    var sent = null; try { sent = localStorage.getItem(GA_KEY); } catch (e) {}
    var gd = null; try { gd = JSON.parse(gp.dataset.gaPurchase); } catch (e) {}
    if (sent) ackBuy();   // 이 브라우저에서는 이미 보냈다: 다시 세지 않고 서버에만 확인을 남긴다
    else if (gd && gd.transaction_id) {
      try {
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'purchase', { transaction_id: gd.transaction_id, value: gd.value, currency: gd.currency || 'KRW', items: gd.items || [] });
          try { localStorage.setItem(GA_KEY, '1'); } catch (e) {}
          ackBuy();
        }
      } catch (e) {}
    }
  }

  var wait = document.querySelector('[data-report-wait]');
  if (wait) {
    var tries = 0, timer = setInterval(async function () {
      if (++tries > 90) return clearInterval(timer);
      try { var j = await api('GET', '/api/report/status?id=' + wait.dataset.id + '&k=' + wait.dataset.k); if (j.state === 'paid' || j.state === 'canceled') { clearInterval(timer); location.reload(); } } catch (e) {}
    }, 4000);
  }
})();
