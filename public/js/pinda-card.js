/* 핀다AI 일주 캐릭터 카드: 생년월일 입력 → 카드 표시 → 이미지 저장(9:16)·공유 → 궁합 초대
   서버 렌더 페이지(/, /ilju, /ilju/<id>, /gunghap, /g/<token>)의 form[data-pinda-birth] 를 모두 연결한다.
   카드 이미지는 기존 공유 카드(/js/og-card.mjs)와 같은 방식으로 이 브라우저의 canvas 에서 그린다 (서버 CPU·저장 없음). */
(function () {
  'use strict';
  var KEY = 'pinda_birth';
  var FONT = 'Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
  var SERIF = '"Gowun Batang","Nanum Myeongjo","Noto Serif KR","Apple SD Gothic Neo","Batang",serif';
  var EL_COLOR = { 목: '#3f8f5f', 화: '#d9512c', 토: '#b98a3e', 금: '#7d8aa0', 수: '#1f5f8f' };
  var ERR = {
    invalid_birth: '생년월일을 다시 확인해 주세요. 음력 생일이라면 음력을 선택해 주세요.',
    calc_failed: '계산 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.',
    invalid_invite: '초대 링크를 확인할 수 없어요. 링크를 다시 받아 주세요.',
    too_many: '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.'
  };
  var last = null;   // 마지막으로 받은 결과 (이미지 저장·공유·초대에 씀)

  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2800);
  }
  function saved() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function remember(b) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) {} }
  function forget() { try { localStorage.removeItem(KEY); } catch (e) {} }
  function fmtDate(v) {
    var d = String(v || '').replace(/\D/g, '').slice(0, 8);
    return d.length > 6 ? d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6) : d.length > 4 ? d.slice(0, 4) + '-' + d.slice(4) : d;
  }
  function checkDate(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length !== 8) return '생년월일 8자리를 입력해 주세요. (예: 19900215)';
    var y = +d.slice(0, 4), m = +d.slice(4, 6), day = +d.slice(6);
    if (y < 1900 || y > new Date().getFullYear()) return '태어난 해를 확인해 주세요.';
    if (m < 1 || m > 12 || day < 1 || day > 31) return '태어난 월과 일을 확인해 주세요.';
    return '';
  }
  function post(url, body) {
    return fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(ERR[j.error] || '잠시 뒤 다시 시도해 주세요.'); return j; }); });
  }
  function readForm(form) {
    var v = function (n) { var el = form.elements[n]; return el ? String(el.value || '').trim() : ''; };
    var noTime = form.elements.notime && form.elements.notime.checked;
    return { date: fmtDate(v('date')), calendar: v('calendar') || '양력', time: noTime ? '' : v('time'), gender: v('gender'), nick: v('nick') };
  }
  function fillForm(form, b) {
    if (!b) return;
    var set = function (n, val) { var el = form.elements[n]; if (el && val != null) el.value = val; };
    set('date', fmtDate(b.date)); set('calendar', b.calendar || '양력'); set('gender', b.gender || ''); set('nick', b.nick || '');
    if (form.elements.notime) { form.elements.notime.checked = !b.time; form.elements.time.disabled = !b.time; set('time', b.time || ''); }
  }

  function inviteBox(inv) {
    return '<div class="panel" data-invite style="margin-top:14px"><h3 style="margin-bottom:6px">💌 궁합 초대 링크가 준비됐어요</h3>'
      + '<p class="note">링크에는 내 일주와 별명만 담겨요. 받은 사람이 생년월일을 넣으면 두 캐릭터의 케미 카드가 나와요.</p>'
      + '<label class="f"><input readonly value="' + inv.url + '" aria-label="궁합 초대 링크" onfocus="this.select()"></label>'
      + '<div class="row two" style="margin-top:8px"><button class="btn sm alt" data-act="invite-share">📤 초대 보내기</button><button class="btn sm ghost" data-act="invite-copy">🔗 링크 복사</button></div></div>';
  }
  function show(result, j, quiet) {
    last = j;
    var html = '';
    if (j.pair) html += j.pair.html + '<div class="actions" style="padding:10px 0 0"><div class="row two"><button class="btn sm" data-act="pair-save">🖼 케미 카드 저장</button>'
      + '<button class="btn sm alt" data-act="pair-share">📤 결과 보내기</button></div></div><h2 style="margin:24px 0 0">내 일주 캐릭터 카드</h2>';
    html += j.html;
    if (j.invite && !j.pair) html += inviteBox(j.invite);
    result.innerHTML = html; result.hidden = false;
    if (!quiet) setTimeout(function () { result.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);   // 다시 방문해 자동으로 보여 줄 때는 화면을 움직이지 않음
  }

  /* ---------- 카드 이미지 (인스타 스토리 9:16, 1080×1920) ---------- */
  function loadImg(src) { return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej; im.src = src; }); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function wrap(g, text, maxW, maxLines) {   // 띄어쓰기 기준 줄바꿈, 넘치면 "…"
    var words = String(text || '').split(/\s+/).filter(Boolean), lines = [''], i;
    for (i = 0; i < words.length; i++) {
      var cur = lines[lines.length - 1], next = cur ? cur + ' ' + words[i] : words[i];
      if (g.measureText(next).width <= maxW || !cur) lines[lines.length - 1] = next;
      else if (lines.length === maxLines) { lines[lines.length - 1] = cur.replace(/.$/, '') + '…'; break; }
      else lines.push(words[i]);
    }
    return lines;
  }
  function fit(g, text, weight, family, size, maxW) { do { g.font = weight + ' ' + size + 'px ' + family; size -= 2; } while (g.measureText(text).width > maxW && size > 30); }
  function paper(g, W, H, p) {
    var bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, p.sub); bg.addColorStop(0.55, '#fffaf0'); bg.addColorStop(1, '#f6efe1');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 1400; i++) { g.fillStyle = 'rgba(120,90,40,' + (Math.random() * 0.05 + 0.02) + ')'; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    g.strokeStyle = p.main; g.globalAlpha = 0.35; g.lineWidth = 4; rr(g, 30, 30, W - 60, H - 60, 44); g.stroke(); g.globalAlpha = 1;
  }
  function medal(g, x, y, r, c) {
    g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x, y, r + 12, 0, 7); g.fill();
    g.fillStyle = c.palette.main; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = c.palette.accent; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r - 10, 0, 7); g.stroke();
    g.fillStyle = '#fffaf0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + Math.round(r * 0.72) + 'px ' + SERIF; g.fillText(c.ganji, x, y + 4); g.textBaseline = 'alphabetic';
  }
  // 케미 카드의 동그란 캐릭터 그림 (못 불러오면 일주 한자 원형 패)
  async function face(g, x, y, r, c) {
    try {
      var im = await loadImg(c.img), s = Math.max(2 * r / im.width, 2 * r / im.height);
      g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x, y, r + 12, 0, 7); g.fill();
      g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.drawImage(im, x - im.width * s / 2, y - im.height * s / 2, im.width * s, im.height * s); g.restore();
      g.strokeStyle = c.palette.main; g.lineWidth = 6; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
    } catch (e) { medal(g, x, y, r, c); }
  }
  function footerText(g, W, H) {
    g.textAlign = 'center'; g.fillStyle = '#77695b'; g.font = '700 34px ' + FONT; g.fillText('saju.pinda.kr', W / 2, H - 112);
    g.font = '500 26px ' + FONT; g.fillText('AI로 생성한 가상 캐릭터 · 전통 명리 바탕의 재미와 참고용', W / 2, H - 70);
  }
  async function drawStory(d) {
    var c = d.char, p = c.palette, W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d'); paper(g, W, H, p);
    g.textAlign = 'center'; g.fillStyle = p.main; g.font = '700 40px ' + FONT; g.fillText('핀다 일주 도감 · 나의 일주 캐릭터', W / 2, 132);
    var ax = 90, ay = 180, aw = 900, ah = 900;   // 캐릭터 그림은 정사각(1024). 같은 사이트의 파일이라 canvas 저장이 막히지 않음
    g.save(); rr(g, ax, ay, aw, ah, 48); g.clip(); g.fillStyle = p.sub; g.fillRect(ax, ay, aw, ah);
    try { var im = await loadImg(c.img); var s = Math.max(aw / im.width, ah / im.height); g.drawImage(im, ax + (aw - im.width * s) / 2, ay + (ah - im.height * s) / 2, im.width * s, im.height * s); }
    catch (e) { g.restore(); g.save(); medal(g, W / 2, ay + ah / 2, 230, c); }
    g.restore(); g.strokeStyle = p.main; g.lineWidth = 6; rr(g, ax, ay, aw, ah, 48); g.stroke();
    g.fillStyle = p.main; g.font = '700 44px ' + FONT; g.fillText(c.ko + '일주 ' + c.ganji, W / 2, 1184);
    g.fillStyle = '#2b2420'; fit(g, c.name, '700', SERIF, 88, 940); g.fillText(c.name, W / 2, 1282);
    g.fillStyle = '#77695b'; g.font = '500 36px ' + FONT;
    var nl = wrap(g, c.nickname, 900, 2); nl.forEach(function (ln, i) { g.fillText(ln, W / 2, 1346 + i * 48); });
    var qy = 1346 + (nl.length - 1) * 48 + 62;
    g.font = '700 44px ' + SERIF; var ql = wrap(g, '“' + c.oneLiner + '”', 820, 2), qh = 70 + ql.length * 60;
    g.fillStyle = p.main; rr(g, 90, qy, 900, qh, 34); g.fill(); g.fillStyle = '#fffaf0';
    ql.forEach(function (ln, i) { g.fillText(ln, W / 2, qy + 78 + i * 60); });
    // 오행 분포
    var ey = qy + qh + 74, total = d.total || 6;
    d.elements.forEach(function (e, i) {
      var x = 118 + i * 195; g.fillStyle = EL_COLOR[e.el]; g.globalAlpha = e.n ? 1 : 0.25; g.beginPath(); g.arc(x, ey, 30, 0, 7); g.fill(); g.globalAlpha = 1;
      g.fillStyle = '#fff'; g.font = '700 30px ' + FONT; g.textBaseline = 'middle'; g.fillText(e.el, x, ey + 2); g.textBaseline = 'alphabetic';
      g.fillStyle = '#2b2420'; g.textAlign = 'left'; g.font = '700 34px ' + FONT; g.fillText(e.n + '/' + total, x + 42, ey + 12); g.textAlign = 'center';
    });
    footerText(g, W, H);
    return cv;
  }
  async function drawPair(pr) {
    var W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d'), a = pr.a, b = pr.b; paper(g, W, H, a.palette);
    g.textAlign = 'center'; g.fillStyle = a.palette.main; g.font = '700 40px ' + FONT; g.fillText('핀다 일주 도감 · 두 캐릭터의 케미', W / 2, 150);
    g.fillStyle = '#2b2420'; fit(g, pr.title, '700', SERIF, 116, 900); g.fillText(pr.title, W / 2, 330);
    await face(g, 300, 640, 180, a); await face(g, 780, 640, 180, b);
    g.fillStyle = a.palette.accent; g.font = '700 90px ' + SERIF; g.fillText('×', W / 2, 668);
    [[a, 300], [b, 780]].forEach(function (x) {
      g.fillStyle = '#2b2420'; fit(g, x[0].name, '700', SERIF, 46, 440); g.fillText(x[0].name, x[1], 900);
      g.fillStyle = '#77695b'; g.font = '500 34px ' + FONT; g.fillText((x[0].nick ? x[0].nick + ' · ' : '') + x[0].ko + '일주', x[1], 952);
    });
    g.fillStyle = '#2b2420'; g.font = '500 42px ' + FONT;
    wrap(g, pr.text, 880, 4).forEach(function (ln, i) { g.fillText(ln, W / 2, 1090 + i * 62); });
    g.font = '700 42px ' + SERIF; var tl = wrap(g, pr.tip, 800, 3), th = 70 + tl.length * 60;
    g.fillStyle = a.palette.main; rr(g, 90, 1370, 900, th, 34); g.fill(); g.fillStyle = '#fffaf0';
    tl.forEach(function (ln, i) { g.fillText(ln, W / 2, 1370 + 76 + i * 60); });
    g.fillStyle = '#77695b'; g.font = '500 30px ' + FONT;
    wrap(g, '근거: ' + pr.basis, 900, 3).forEach(function (ln, i) { g.fillText(ln, W / 2, 1370 + th + 64 + i * 44); });
    footerText(g, W, H);
    return cv;
  }
  function toBlob(cv) { return new Promise(function (res) { cv.toBlob(res, 'image/png'); }); }
  async function saveImage(cv, name) {
    var blob = await toBlob(cv), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('이미지를 저장했어요. 인스타 스토리에 올려 보세요');
  }
  async function shareLink(title, text, url, cv, name) {
    try {
      if (cv && navigator.canShare) {
        var file = new File([await toBlob(cv)], name, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: title, text: text + '\n' + url }); return; }
      }
      if (navigator.share) { await navigator.share({ title: title, text: text, url: url }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요. 카톡이나 인스타에 붙여넣어 보내세요'); }
    catch (e) { prompt('아래 링크를 복사해서 보내세요', url); }
  }

  /* ---------- 버튼 동작 ---------- */
  document.addEventListener('click', async function (ev) {
    var btn = ev.target.closest('[data-act]'); if (!btn || !last) return;
    var act = btn.dataset.act, d = last.card, c = d && d.char;
    try {
      if (act === 'save') { btn.disabled = true; await saveImage(await drawStory(d), 'pinda-' + c.id + '.png'); }
      else if (act === 'share') { btn.disabled = true; await shareLink('나의 일주 캐릭터: ' + c.name, '내 일주 캐릭터는 「' + c.name + '」! 너의 캐릭터도 확인해 봐', location.origin + c.url, await drawStory(d), 'pinda-' + c.id + '.png'); }
      else if (act === 'invite') {
        btn.disabled = true;
        if (!last.invite) { var b = saved() || {}; last.invite = (await post('/api/gunghap/invite', { ilju: c.id, gender: d.gender || b.gender || '', nick: b.nick || '' })).invite; }
        var holder = btn.closest('[data-pinda-result]'), old = holder.querySelector('[data-invite]'); if (old) old.remove();
        holder.insertAdjacentHTML('beforeend', inviteBox(last.invite));
        holder.querySelector('[data-invite]').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      else if (act === 'invite-share') await shareLink('궁합 초대', '내 일주 캐릭터는 「' + c.name + '」! 우리 케미가 어떤지 같이 볼래?', last.invite.url);
      else if (act === 'invite-copy') { await navigator.clipboard.writeText(last.invite.url); toast('초대 링크를 복사했어요'); }
      else if (act === 'pair-save') { btn.disabled = true; await saveImage(await drawPair(last.pair), 'pinda-chemi.png'); }
      else if (act === 'pair-share') await shareLink('두 캐릭터의 케미: ' + last.pair.title, '우리 케미는 「' + last.pair.title + '」! 결과 같이 보자', last.pair.url);
      else if (act === 'forget') { forget(); document.querySelectorAll('form[data-pinda-birth]').forEach(function (f) { f.reset(); if (f.elements.time) f.elements.time.disabled = true; }); btn.closest('[data-pinda-result]').innerHTML = ''; last = null; toast('이 브라우저에 기억해 둔 입력 정보를 지웠어요'); }
    } catch (e) { toast(e && e.message ? e.message : '잠시 뒤 다시 시도해 주세요'); }
    btn.disabled = false;
  });

  // 다른 화면(햇살 도령의 오늘의 운세)이 카드를 넣었을 때도 저장·공유·초대 버튼이 동작하게
  window.addEventListener('pinda:card', function (e) { last = e.detail; });

  /* ---------- 입력창 연결 ---------- */
  document.querySelectorAll('form[data-pinda-birth]').forEach(function (form) {
    var result = form.nextElementSibling, err = form.querySelector('.err'), date = form.elements.date, submit = form.querySelector('button[type=submit]');
    date.addEventListener('input', function () { date.value = fmtDate(date.value); });
    if (form.elements.notime) form.elements.notime.addEventListener('change', function () { form.elements.time.disabled = this.checked; if (!this.checked) form.elements.time.focus(); });
    fillForm(form, saved());
    async function run(silent) {
      var b = readForm(form), bad = checkDate(b.date);
      err.hidden = true;
      if (bad) { if (!silent) { err.textContent = bad; err.hidden = false; date.focus(); } return; }
      var label = submit.textContent; submit.disabled = true; submit.textContent = '만세력 계산 중…';
      try {
        var body = { date: b.date, calendar: b.calendar, time: b.time, gender: b.gender, nick: b.nick };
        if (form.dataset.token) body.token = form.dataset.token;
        var j = await post(form.dataset.endpoint || '/api/ilju/card', body);
        remember(b); show(result, j, silent);
      } catch (e) { if (!silent) { err.textContent = e.message; err.hidden = false; } }
      submit.disabled = false; submit.textContent = label;
    }
    form.addEventListener('submit', function (ev) { ev.preventDefault(); run(false); });
    if (form.hasAttribute('data-auto') && saved()) run(true);   // 다시 방문하면 내 카드를 바로 보여 줌
  });
})();
