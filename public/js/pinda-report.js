/* 사주핀다AI 사주 선생님·리포트 화면: 무료 미리보기 → 결제 → 열람 → 다시 보기.
   /t/<선생님>, /t/allinone, /t/today, /report/add, /report/<주문> 에서 쓴다. 생년월일은 결제 전에는 서버에 저장하지 않는다. */
(function () {
  'use strict';
  var KEY = 'pinda_birth', ORDERS = 'pinda_reports';
  var ERR = {
    invalid_birth: '생년월일을 다시 확인해 주세요. 음력 생일이라면 음력을 선택해 주세요.',
    invalid_partner_birth: '상대(부모)의 생년월일을 다시 확인해 주세요.', name_required: '아이 이름을 입력해 주세요.',
    invalid_parent: '원래 주문을 확인할 수 없어요. 주문 화면에서 다시 시도해 주세요.',
    not_on_sale: '결제는 준비 중이에요. 지금은 무료 미리보기까지 볼 수 있어요.',
    agree_required: '필수 항목 두 가지에 모두 동의해 주세요.',
    pay_failed: '결제창을 열지 못했어요. 잠시 뒤 다시 시도해 주세요.',
    not_paid: '아직 결제가 확인되지 않았어요.',
    build_failed: '리포트를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요. 계속 안 되면 화면 아래 판매자 정보의 연락처로 알려 주세요.',
    login_required: '로그인이 필요해요. 페이지를 새로고침한 뒤 로그인해 주세요.',
    too_many: '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.',
    not_ready: '이 괘의 전체 풀이는 준비 중이에요. 준비되면 바로 볼 수 있어요.',
    phone_required: '휴대폰 번호를 확인해 주세요. (예: 010-1234-5678)',
    invalid_partner_birth: '상대(부모)의 생년월일을 다시 확인해 주세요.', name_required: '아이 이름을 입력해 주세요.',
    empty: '질문을 적어 주세요.',
    too_long: '질문은 300자까지 쓸 수 있어요. 조금 줄여 주세요.',
    no_left: '이 주문의 질문을 모두 사용했어요.',
    busy: '앞선 질문의 답을 쓰는 중이에요. 잠시 뒤 화면을 새로고침해 주세요.',
    not_open: '리포트를 열람한 뒤에 질문할 수 있어요. 화면을 새로고침해 주세요.',
    ai_off: '지금은 질문을 받을 수 없어요. 잠시 뒤 다시 시도해 주세요. 질문 횟수는 줄지 않았어요.',
    ai_failed: '답을 만들지 못했어요. 잠시 뒤 다시 보내 주세요. 질문 횟수는 줄지 않았어요.',
    ai_refused: '이 질문에는 답하기 어려워요. 다른 질문을 보내 주세요. 질문 횟수는 줄지 않았어요.'
  };
  var payload = null;   // 마지막 미리보기에 쓴 입력(결제할 때 그대로 보냄)

  /* ---------- 페이앱 결제창 (JS 방식) ----------
     결제창에 넘기는 값(상품명·금액·주문번호·서명 등)은 전부 서버가 내려준 것을 그대로 쓴다. 휴대폰 번호(recvphone)는 결제 판에서 받은 번호를 서버가 넣어 준다. */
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
  function remember(a) { var old = store(KEY) || {}; store(KEY, { date: a.date, calendar: a.calendar, time: a.time, gender: a.gender, nick: old.nick || '', name: a.name || old.name || '' }); }

  /* ---------- 무료 미리보기 ---------- */
  document.querySelectorAll('form[data-report-form]').forEach(function (form) {
    var result = form.parentElement.querySelector('[data-report-result]') || form.nextElementSibling || document.querySelector('[data-report-result]'), btn = form.querySelector('button[type=submit]');
    var hasB = !!form.elements['b_date'], isAddon = !!form.dataset.parent, isKid = !!form.dataset.kid, optB = !!form.dataset.bOptional;   // 자녀 상품: 아이 이름 필수, 부모 정보는 선택. 내 정보로 기억하지 않는다
    wirePerson(form, 'a_', isAddon || isKid ? null : store(KEY)); if (hasB) wirePerson(form, 'b_', null);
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
        var j = await api('POST', '/api/report/preview', payload);
        if (!isAddon && !isKid) remember(a);
        result.innerHTML = j.html; result.hidden = false;
        document.dispatchEvent(new CustomEvent('pinda:preview', { detail: { poster: !!j.poster } }));   // 포스터 화면(pinda-poster.js)이 하단 바·결제 판을 준비한다
        if (result.querySelector('form[data-report-order][data-mode=js]')) loadPayApp().catch(function () {});   // 결제 버튼을 누르기 전에 미리 불러 둠
        setTimeout(function () { result.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
      } catch (e) { showErr(form, e.message); }
      btn.disabled = false; btn.textContent = label;
    });
  });

  /* ---------- 결제 (미리보기 아래에 생기는 칸) ---------- */
  document.addEventListener('submit', async function (ev) {
    var form = ev.target.closest && ev.target.closest('form[data-report-order]'); if (!form) return;
    ev.preventDefault(); showErr(form, '');
    if (!payload) return showErr(form, '미리보기를 먼저 만들어 주세요.');
    // 결제 판: 고른 상품(단품·묶음), 휴대폰 번호, 묶음에 궁합이 들어 있으면 상대 정보
    var sel = form.elements.plan, planId = (sel && sel.value) || payload.plan, phEl = form.elements.phone, phone = phEl ? phEl.value.trim() : '';
    var pbox = form.querySelector('[data-ck-partner]'), partner = payload.partner;
    if (pbox && !pbox.hidden) { partner = person(form, 'b_'); var badB = checkDate(partner.date, '상대 '); if (badB) return showErr(form, badB); }
    if (phEl && (phEl.required || phone) && !/^01[016789]-?\d{3,4}-?\d{4}$/.test(phone)) { phEl.focus(); return showErr(form, ERR.phone_required); }
    if (!form.elements.agreeDigital.checked || !form.elements.agreeTerms.checked) return showErr(form, ERR.agree_required);
    var btn = form.querySelector('button[type=submit]'), label = btn.textContent; btn.disabled = true; btn.textContent = '주문을 만드는 중…';
    // 결제창은 버튼을 누른 그 순간에 열어야 팝업 차단에 걸리지 않는다. 빈 창을 먼저 열고, 주문이 만들어지면 그 창에 페이앱 결제창을 띄운다.
    var pre = null;
    if (form.dataset.mode === 'js') { try { pre = window.open('', PAY_WIN, 'width=480,height=760,resizable=1,scrollbars=yes'); if (pre && pre.document) pre.document.write('<meta name="viewport" content="width=device-width,initial-scale=1"><p style="font:16px sans-serif;padding:24px">결제창을 여는 중이에요…</p>'); } catch (e) {} }
    try {
      var body = Object.assign({}, payload, { plan: planId, partner: partner, phone: phone, agreeDigital: true, agreeTerms: true });
      var j = await api('POST', '/api/report/order', body);
      var list = store(ORDERS) || []; list.unshift({ id: j.id, k: j.k, plan: payload.plan, at: Date.now() }); store(ORDERS, list.slice(0, 10));
      if (j.pay) {   // 페이앱 결제창 → 이 창은 주문 화면으로 (결제 확인을 기다리고, 창이 안 떴으면 거기서 다시 열 수 있음)
        try { await loadPayApp(); openPay(j.pay); } catch (e) { if (pre) try { pre.close(); } catch (e2) {} }
        setTimeout(function () { location.href = j.url; }, 900); return;
      }
      location.href = j.url || j.payurl; return;
    } catch (e) { if (pre) try { pre.close(); } catch (e2) {} showErr(form, e.message); }
    btn.disabled = false; btn.textContent = label;
  });

  /* ---------- 결제 뒤 추가 구매 (주문 화면의 "함께 보면 좋은 리포트"). 값은 서버가 다시 계산한다 ---------- */
  document.querySelectorAll('form[data-upsell-order]').forEach(function (form) {
    var pbox = form.querySelector('[data-ck-partner]'), price = form.querySelector('[data-ck-btn]');
    if (form.elements['b_date']) wirePerson(form, 'b_', null);
    var sync = function () { var r = form.querySelector('input[name=plan]:checked'); if (!r) return; if (price) price.textContent = Number(r.dataset.price).toLocaleString('ko-KR') + '원'; if (pbox) pbox.hidden = r.dataset.partner !== '1'; };
    form.addEventListener('change', function (ev) { if (ev.target.name === 'plan') sync(); }); sync();
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); showErr(form, '');
      var r = form.querySelector('input[name=plan]:checked'); if (!r) return;
      var partner = null;
      if (pbox && !pbox.hidden) { partner = person(form, 'b_'); var bad = checkDate(partner.date, '상대 '); if (bad) return showErr(form, bad); }
      var phEl = form.elements.phone, phone = phEl ? phEl.value.trim() : '';
      if (phEl && !/^01[016789]-?\d{3,4}-?\d{4}$/.test(phone)) { phEl.focus(); return showErr(form, ERR.phone_required); }
      if (!form.elements.agreeDigital.checked || !form.elements.agreeTerms.checked) return showErr(form, ERR.agree_required);
      var btn = form.querySelector('button[type=submit]'), label = btn.innerHTML; btn.disabled = true; btn.textContent = '주문을 만드는 중…';
      var pre = null;
      if (form.dataset.mode === 'js') { try { pre = window.open('', PAY_WIN, 'width=480,height=760,resizable=1,scrollbars=yes'); if (pre && pre.document) pre.document.write('<meta name="viewport" content="width=device-width,initial-scale=1"><p style="font:16px sans-serif;padding:24px">결제창을 여는 중이에요…</p>'); } catch (e) {} }
      try {
        var j = await api('POST', '/api/report/order', { plan: r.value, from: form.dataset.from, fk: form.dataset.fk, partner: partner, phone: phone, agreeDigital: true, agreeTerms: true });
        if (j.pay) { try { await loadPayApp(); openPay(j.pay); } catch (e) { if (pre) try { pre.close(); } catch (e2) {} } setTimeout(function () { location.href = j.url; }, 900); return; }
        location.href = j.url || j.payurl; return;
      } catch (e) { if (pre) try { pre.close(); } catch (e2) {} showErr(form, e.message); }
      btn.disabled = false; btn.innerHTML = label;
    });
  });

  /* ---------- 햇살 도령: 오늘의 운세 (로그인 후) ---------- */
  document.querySelectorAll('form[data-today-form]').forEach(function (form) {
    var result = form.parentElement.querySelector('[data-report-result]'), btn = form.querySelector('button[type=submit]');
    wirePerson(form, 'a_', store(KEY));
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); showErr(form, '');
      var a = person(form, 'a_'), bad = checkDate(a.date, '');
      if (bad) return showErr(form, bad);
      var label = btn.textContent; btn.disabled = true; btn.textContent = '오늘의 운세를 보는 중…';
      try {
        var j = await api('POST', '/api/teacher/today', { person: a, hasChild: !!(form.elements.hasChild && form.elements.hasChild.checked) });
        remember(a); result.innerHTML = j.html; result.setAttribute('data-pinda-result', '');
        window.dispatchEvent(new CustomEvent('pinda:card', { detail: j }));   // 카드 버튼(이미지 저장·공유·궁합 초대)은 pinda-card.js 가 맡음
        setTimeout(function () { result.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
      } catch (e) { showErr(form, e.message); }
      btn.disabled = false; btn.textContent = label;
    });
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

  /* ---------- 리포트 화면: 선생님께 더 물어보기 (결제자 자유 질문) ---------- */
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
  var wait = document.querySelector('[data-report-wait]');
  if (wait) {
    var tries = 0, timer = setInterval(async function () {
      if (++tries > 90) return clearInterval(timer);
      try { var j = await api('GET', '/api/report/status?id=' + wait.dataset.id + '&k=' + wait.dataset.k); if (j.state === 'paid' || j.state === 'canceled') { clearInterval(timer); location.reload(); } } catch (e) {}
    }, 4000);
  }
})();
