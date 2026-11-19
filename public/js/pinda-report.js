/* 핀다AI 사주 선생님·리포트 화면: 무료 미리보기 → 결제 → 열람 → 다시 보기.
   /t/<선생님>, /t/allinone, /t/today, /report/add, /report/<주문> 에서 쓴다. 생년월일은 결제 전에는 서버에 저장하지 않는다. */
(function () {
  'use strict';
  var KEY = 'pinda_birth', ORDERS = 'pinda_reports';
  var ERR = {
    invalid_birth: '생년월일을 다시 확인해 주세요. 음력 생일이라면 음력을 선택해 주세요.',
    invalid_partner_birth: '상대의 생년월일을 다시 확인해 주세요.',
    invalid_parent: '원래 주문을 확인할 수 없어요. 주문 화면에서 다시 시도해 주세요.',
    not_on_sale: '결제는 준비 중이에요. 지금은 무료 미리보기까지 볼 수 있어요.',
    agree_required: '필수 항목 두 가지에 모두 동의해 주세요.',
    phone_required: '휴대폰 번호를 확인해 주세요. (예: 010-1234-5678)',
    pay_failed: '결제창을 열지 못했어요. 잠시 뒤 다시 시도해 주세요.',
    not_paid: '아직 결제가 확인되지 않았어요.',
    build_failed: '리포트를 만들지 못했어요. 카카오톡 newtr 로 문의해 주세요.',
    login_required: '로그인이 필요해요. 페이지를 새로고침한 뒤 로그인해 주세요.',
    too_many: '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.'
  };
  var payload = null;   // 마지막 미리보기에 쓴 입력(결제할 때 그대로 보냄)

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
    var result = form.parentElement.querySelector('[data-report-result]') || form.nextElementSibling, btn = form.querySelector('button[type=submit]');
    var hasB = !!form.elements['b_date'], isAddon = !!form.dataset.parent;
    wirePerson(form, 'a_', isAddon ? null : store(KEY)); if (hasB) wirePerson(form, 'b_', null);
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); showErr(form, '');
      var a = person(form, 'a_'), b = hasB ? person(form, 'b_') : null;
      var bad = checkDate(a.date, hasB ? '내 ' : '') || (b ? checkDate(b.date, '상대 ') : '');
      if (bad) return showErr(form, bad);
      var label = btn.textContent; btn.disabled = true; btn.textContent = '만세력 계산 중…';
      try {
        payload = { plan: form.dataset.plan, person: a, partner: b, parent: form.dataset.parent || undefined, pk: form.dataset.pk || undefined, test: form.dataset.test || undefined };
        var j = await api('POST', '/api/report/preview', payload);
        if (!isAddon) remember(a);
        result.innerHTML = j.html; result.hidden = false;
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
    if (!form.elements.agreeDigital.checked || !form.elements.agreeTerms.checked) return showErr(form, ERR.agree_required);
    var btn = form.querySelector('button[type=submit]'), label = btn.textContent; btn.disabled = true; btn.textContent = '주문을 만드는 중…';
    try {
      var body = Object.assign({}, payload, { phone: form.elements.phone.value, agreeDigital: true, agreeTerms: true });
      var j = await api('POST', '/api/report/order', body);
      var list = store(ORDERS) || []; list.unshift({ id: j.id, k: j.k, plan: payload.plan, at: Date.now() }); store(ORDERS, list.slice(0, 10));
      location.href = j.url || j.payurl; return;
    } catch (e) { showErr(form, e.message); }
    btn.disabled = false; btn.textContent = label;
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
        var j = await api('POST', '/api/teacher/today', { person: a });
        remember(a); result.innerHTML = j.html; result.setAttribute('data-pinda-result', '');
        window.dispatchEvent(new CustomEvent('pinda:card', { detail: j }));   // 카드 버튼(이미지 저장·공유·궁합 초대)은 pinda-card.js 가 맡음
        setTimeout(function () { result.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
      } catch (e) { showErr(form, e.message); }
      btn.disabled = false; btn.textContent = label;
    });
  });

  /* ---------- 주문 화면: 열람하기, 결제 확인 대기, 링크 복사, 인쇄 ---------- */
  document.addEventListener('click', async function (ev) {
    var open = ev.target.closest('[data-report-open]'), copy = ev.target.closest('[data-copy]'), print = ev.target.closest('[data-print]');
    if (print) return window.print();
    if (copy) { try { await navigator.clipboard.writeText(copy.dataset.copy); toast('링크를 복사했어요'); } catch (e) { prompt('아래 링크를 복사해 보관해 주세요', copy.dataset.copy); } return; }
    if (!open) return;
    var err = open.parentElement.querySelector('.err'); open.disabled = true;
    try { var j = await api('POST', '/api/report/open', { id: open.dataset.id, k: open.dataset.k }); location.href = j.url; }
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
