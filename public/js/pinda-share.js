/* 결과 공유 버튼 동작 (마크업·서버: src/pages/share.js)
   · 카카오톡(카카오 JavaScript 키가 있을 때만 버튼이 나온다) · 공유하기(휴대폰 기본 공유창, 없으면 링크 복사) · 링크 복사 · 이미지 저장(스토리 9:16, 정사각 1:1)
   · 공유 링크는 서버가 서명해 둔 요약(data-share-token)으로 만든 /s/<id> 뿐이다. 지금 보고 있는 주소(사주 풀이 다시 보기 링크 등)는 절대 넘기지 않는다
   · 요약 카드 그림은 이 브라우저의 canvas 로 그린다(짙은 남색 바탕, 금색 테두리). 링크를 만들 때 1200×630 그림을 함께 올려 미리보기 그림으로 쓴다 */
(function () {
  'use strict';
  var D = document, W = window;
  var FONT = 'Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif', SERIF = '"Gowun Batang","Nanum Myeongjo","Noto Serif KR","Apple SD Gothic Neo","Batang",serif';
  var GOLD = '#e3c57c', GOLD2 = '#f6e7bd', INK = '#eef3ff', SUB = '#b9c7e4';
  function toast(msg) { var t = D.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; D.body.appendChild(t); setTimeout(function () { t.remove(); }, 2800); }
  function say(box, msg) { var s = box.querySelector('.shr-s'); if (s) s.textContent = msg || ''; }
  // 복사도 공유창도 안 되는 브라우저(일부 인앱 브라우저): 주소 칸을 보여 주고 골라 둔다
  function showLink(box, url) { var u = box.querySelector('.shr-u'); if (!u) { u = D.createElement('input'); u.className = 'shr-u'; u.readOnly = true; u.setAttribute('aria-label', '공유 링크'); box.appendChild(u); } u.value = url; try { u.focus(); u.select(); u.setSelectionRange(0, url.length); } catch (e) {} say(box, '아래 주소를 길게 눌러 복사해 주세요.'); }
  function cardOf(box) { if (!box._card) { try { box._card = JSON.parse(box.getAttribute('data-share-card')); } catch (e) { box._card = {}; } } return box._card; }
  function post(url, body) { return fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error === 'too_many' ? '잠시 뒤 다시 시도해 주세요.' : '공유 링크를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return j; }); }); }
  function hit(box, ch) { try { post('/api/share/hit', { token: box.getAttribute('data-share-token'), channel: ch }).catch(function () {}); } catch (e) {} }

  /* ---------- 요약 카드 그림 ---------- */
  function loadImg(src) { return new Promise(function (res, rej) { if (!src) return rej(new Error('no image')); var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej; im.src = src; }); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function wrap(g, text, maxW, maxLines) {
    var words = String(text || '').split(/\s+/).filter(Boolean), lines = [''], i;
    for (i = 0; i < words.length; i++) { var cur = lines[lines.length - 1], next = cur ? cur + ' ' + words[i] : words[i]; if (g.measureText(next).width <= maxW || !cur) lines[lines.length - 1] = next; else if (lines.length === maxLines) { lines[lines.length - 1] = cur.replace(/.$/, '') + '…'; break; } else lines.push(words[i]); }
    return lines;
  }
  function fit(g, text, weight, family, size, maxW, min) { do { g.font = weight + ' ' + size + 'px ' + family; size -= 2; } while (g.measureText(text).width > maxW && size > (min || 26)); }
  function bg(g, w, h) {
    var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#16275a'); gr.addColorStop(0.55, '#0e1a40'); gr.addColorStop(1, '#0a132e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    var rd = g.createRadialGradient(w / 2, h * 0.3, 10, w / 2, h * 0.3, Math.max(w, h) * 0.6); rd.addColorStop(0, 'rgba(90,120,220,.28)'); rd.addColorStop(1, 'rgba(90,120,220,0)'); g.fillStyle = rd; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 90; i++) { var x = (i * 197 + 61) % (w - 40) + 20, y = (i * 113 + 37) % (h - 40) + 20; g.fillStyle = 'rgba(223,232,255,' + (0.18 + (i % 5) * 0.09) + ')'; g.beginPath(); g.arc(x, y, 1 + (i % 3) * 0.7, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(217,182,106,.55)'; g.lineWidth = 3; rr(g, 24, 24, w - 48, h - 48, 34); g.stroke();
  }
  async function circleImg(g, src, x, y, r, ring, fallback) {
    g.fillStyle = '#16254a'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    try { var im = await loadImg(src), s = Math.max(2 * r / im.width, 2 * r / im.height), top = im.height > im.width ? 0.12 : 0.5; g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.drawImage(im, x - im.width * s / 2, y - r - (im.height * s - 2 * r) * top, im.width * s, im.height * s); g.restore(); }
    catch (e) { g.fillStyle = GOLD2; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + Math.round(r * 0.5) + 'px ' + SERIF; g.fillText(fallback || '', x, y); g.textBaseline = 'alphabetic'; }
    g.strokeStyle = ring || GOLD; g.lineWidth = Math.max(4, r * 0.035); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  }
  function bars(g, els, x, y, w, rowH, fs) {
    els.forEach(function (e, i) {
      var yy = y + i * rowH; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillStyle = e.color; g.beginPath(); g.arc(x + fs * 0.3, yy, fs * 0.3, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.stroke();   // 색 점 + 밝은 글자(색 위 흰 글자는 흐려서 쓰지 않는다)
      g.fillStyle = INK; g.font = '700 ' + fs + 'px ' + FONT; g.fillText(e.el, x + fs * 0.9, yy + 1);
      var bx = x + fs * 2.1, bw = w - fs * 2.1 - fs * 3.2; g.fillStyle = 'rgba(255,255,255,.12)'; rr(g, bx, yy - fs * 0.32, bw, fs * 0.64, fs * 0.32); g.fill();
      g.fillStyle = e.color; rr(g, bx, yy - fs * 0.32, Math.max(fs * 0.64, bw * Math.min(100, e.pct) / 100), fs * 0.64, fs * 0.32); g.fill();
      g.fillStyle = INK; g.textAlign = 'right'; g.font = '700 ' + fs + 'px ' + FONT; g.fillText(e.pct + '%', x + w, yy + 1);
    });
    g.textBaseline = 'alphabetic';
  }
  function quote(g, text, x, y, w, fs, maxLines) {
    if (!text) return 0; g.font = '700 ' + fs + 'px ' + SERIF; var ls = wrap(g, '“' + text + '”', w - fs * 2, maxLines), h = fs * 1.3 + ls.length * fs * 1.42;
    g.fillStyle = 'rgba(217,182,106,.14)'; rr(g, x, y, w, h, fs * 0.7); g.fill(); g.strokeStyle = 'rgba(217,182,106,.6)'; g.lineWidth = 2; rr(g, x, y, w, h, fs * 0.7); g.stroke();
    g.fillStyle = GOLD2; g.textAlign = 'center'; ls.forEach(function (ln, i) { g.fillText(ln, x + w / 2, y + fs * 1.55 + i * fs * 1.42); });
    return h;
  }
  /** kind: story(1080×1920) · square(1080×1080) · og(1200×630) */
  async function draw(c, kind) {
    var Wd = kind === 'og' ? 1200 : 1080, H = kind === 'story' ? 1920 : kind === 'square' ? 1080 : 630, cv = D.createElement('canvas'); cv.width = Wd; cv.height = H;
    var g = cv.getContext('2d'); bg(g, Wd, H); g.textBaseline = 'alphabetic';
    var label = c.tName ? c.tName + ' · AI 사주 선생님' : c.kind, pair = !!c.c2Img;
    if (kind === 'og') {
      g.textAlign = 'left'; g.fillStyle = GOLD; g.font = '700 30px ' + FONT; g.fillText(c.brand + ' · ' + c.kind, 70, 100);
      g.fillStyle = SUB; g.font = '500 28px ' + FONT; g.fillText(label, 70, 148);
      g.fillStyle = INK; fit(g, c.head, '700', FONT, 46, 640, 30); g.fillText(c.head, 70, 222);
      g.fillStyle = GOLD2; g.font = '700 58px ' + SERIF; var tl = wrap(g, c.title, 640, 2); tl.forEach(function (ln, i) { g.fillText(ln, 68, 304 + i * 72); });
      var yy = 304 + (tl.length - 1) * 72 + 52; if (c.sub) { g.fillStyle = SUB; g.font = '500 30px ' + FONT; g.fillText(c.sub, 70, yy); yy += 30; }
      if (c.line) { g.fillStyle = INK; g.font = '500 30px ' + FONT; wrap(g, c.line, 640, 2).forEach(function (ln, i) { g.fillText(ln, 70, yy + 30 + i * 42); }); }
      g.fillStyle = GOLD; g.font = '700 30px ' + FONT; g.fillText(c.cta + ' → ' + c.site, 70, H - 62);
      if (pair) { await circleImg(g, c.cImg, 880, 250, 130, c.cPal && c.cPal.main, ''); await circleImg(g, c.c2Img, 1040, 400, 130, GOLD, ''); }
      else await circleImg(g, c.cImg || c.tPhoto, 950, 315, 205, GOLD, c.kind);
      return cv;
    }
    var story = kind === 'story', cx = Wd / 2, y = story ? 150 : 96;
    g.textAlign = 'center'; g.fillStyle = GOLD; g.font = '700 ' + (story ? 40 : 34) + 'px ' + FONT; g.fillText(c.brand + ' · ' + c.kind, cx, y);
    if (c.tPhoto && story) { await circleImg(g, c.tPhoto, cx - 250, y + 110, 62, GOLD, ''); g.textAlign = 'left'; g.fillStyle = INK; g.font = '700 36px ' + FONT; g.fillText(c.tName, cx - 168, y + 106); g.fillStyle = SUB; g.font = '500 28px ' + FONT; g.fillText('AI 사주 선생님', cx - 168, y + 146); g.textAlign = 'center'; y += 210; }
    else y += story ? 70 : 12;
    g.fillStyle = INK; fit(g, c.head, '700', FONT, story ? 58 : 46, Wd - 160, 30); y += story ? 40 : 56; g.fillText(c.head, cx, y);
    var r = story ? 235 : 130; y += story ? 70 : 34;
    if (pair) { await circleImg(g, c.cImg, cx - r * 0.82, y + r, r * 0.86, c.cPal && c.cPal.main, ''); await circleImg(g, c.c2Img, cx + r * 0.82, y + r, r * 0.86, GOLD, ''); g.fillStyle = GOLD2; g.font = '700 ' + Math.round(r * 0.3) + 'px ' + SERIF; g.fillText('×', cx, y + r + r * 0.1); }
    else if (c.cImg || c.tPhoto) await circleImg(g, c.cImg || c.tPhoto, cx, y + r, r, GOLD, c.kind);
    y += 2 * r + (story ? 96 : 62);
    g.fillStyle = GOLD2; fit(g, c.title, '700', SERIF, story ? 76 : 54, Wd - 150, 32); g.fillText(c.title, cx, y);
    if (c.sub) { y += story ? 62 : 46; g.fillStyle = SUB; g.font = '500 ' + (story ? 38 : 30) + 'px ' + FONT; g.fillText(c.sub, cx, y); }
    y += story ? 60 : 34;
    if (c.els && c.els.length) { bars(g, c.els, story ? 150 : 190, y + (story ? 26 : 16), Wd - (story ? 300 : 380), story ? 62 : 40, story ? 34 : 24); y += c.els.length * (story ? 62 : 40) + (story ? 34 : 14); }
    if (c.line) y += quote(g, c.line, story ? 100 : 130, y, Wd - (story ? 200 : 260), story ? 38 : 30, story ? 3 : 2) + (story ? 40 : 20);
    g.textAlign = 'center'; g.fillStyle = GOLD; g.font = '700 ' + (story ? 40 : 32) + 'px ' + FONT; g.fillText(c.cta + ' · ' + c.site, cx, H - (story ? 128 : 84));
    g.fillStyle = SUB; g.font = '500 ' + (story ? 26 : 22) + 'px ' + FONT; g.fillText('전통 명리학 바탕의 운세 풀이', cx, H - (story ? 80 : 48));
    return cv;
  }
  /* ---------- 12띠 오늘의 운세 한 장(/today, 1080×1920) ---------- */
  function drawDdi(c) {
    var Wd = 1080, H = 1920, cv = D.createElement('canvas'); cv.width = Wd; cv.height = H; var g = cv.getContext('2d'), cx = Wd / 2;
    bg(g, Wd, H); g.strokeStyle = 'rgba(217,182,106,.55)'; g.lineWidth = 3; rr(g, 28, 28, Wd - 56, H - 56, 34); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = GOLD; g.font = '700 34px ' + FONT; g.fillText('사주핀다AI · 띠별 오늘의 운세', cx, 118);
    g.fillStyle = INK; fit(g, c.title, '700', SERIF, 76, Wd - 160, 48); g.fillText(c.title, cx, 212);
    g.fillStyle = GOLD2; g.font = '600 36px ' + FONT; g.fillText('오늘 일진 ' + c.day + (c.best && c.best.length ? ' · 기운 좋은 띠 ' + c.best.slice(0, 2).join('·') : ''), cx, 276);
    var top = 318, rh = 118, x0 = 76, w = Wd - 152, hi = Math.max.apply(null, c.items.map(function (x) { return x.s; }));
    c.items.forEach(function (x, i) {
      var y = top + i * rh;
      g.fillStyle = x.s === hi ? 'rgba(255,217,120,.13)' : 'rgba(255,255,255,.045)'; rr(g, x0, y, w, rh - 12, 22); g.fill();
      if (x.s === hi) { g.strokeStyle = 'rgba(255,217,120,.7)'; g.lineWidth = 2; rr(g, x0, y, w, rh - 12, 22); g.stroke(); }
      g.textAlign = 'left'; g.font = '52px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",' + FONT; g.fillStyle = '#fff'; g.fillText(x.e, x0 + 22, y + 72);
      g.fillStyle = INK; g.font = '700 40px ' + FONT; g.fillText(x.n, x0 + 104, y + 50);
      g.fillStyle = GOLD; g.font = '400 34px ' + FONT; g.fillText('★★★★★'.slice(0, x.s) + '☆☆☆☆☆'.slice(0, 5 - x.s), x0 + 290, y + 50);
      g.fillStyle = x.s >= 4 ? '#ffd978' : x.s <= 2 ? '#ffb9a6' : SUB; g.font = '700 30px ' + FONT; g.textAlign = 'right'; g.fillText(x.l, x0 + w - 26, y + 50);
      g.textAlign = 'left'; g.fillStyle = SUB; fit(g, x.h, '500', FONT, 30, w - 130, 22); g.fillText(x.h, x0 + 104, y + 92);
    });
    g.textAlign = 'center'; g.fillStyle = GOLD; g.font = '700 38px ' + FONT; g.fillText('내 띠 자세히 · ' + String(c.url || '').replace(/^https?:\/\//, ''), cx, H - 112);
    g.fillStyle = SUB; g.font = '500 26px ' + FONT; g.fillText('매일 0시에 바뀌어요 · 전통 명리학 바탕의 운세 풀이', cx, H - 66);
    return cv;
  }
  D.addEventListener('click', async function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-ddi-act]') : null; if (!btn) return;
    var box = btn.closest('[data-ddi-img]'); if (!box || btn.disabled) return;
    var c; try { c = JSON.parse(box.getAttribute('data-ddi')); } catch (e) { return; }
    var act = btn.getAttribute('data-ddi-act');
    btn.disabled = true; say(box, act === 'link' ? '' : '이미지를 만들고 있어요…');
    try {
      if (act === 'link') {   // 링크 공유: 휴대폰 공유창(카카오톡 등), 없으면 링크 복사. 미리보기 그림은 그날 날짜·제목 카드(/og/today/…)
        var title = c.share || '띠별 오늘의 운세';
        if (navigator.share) { try { await navigator.share({ title: title, text: title, url: c.url }); } catch (e) { if (!e || e.name !== 'AbortError') throw e; } }
        else if (await copy(c.url)) { say(box, '링크를 복사했어요. 카카오톡에 붙여넣어 보내세요.'); toast('링크를 복사했어요'); }
        else showLink(box, c.url);
      } else {
        if (D.fonts && D.fonts.ready) await D.fonts.ready;
        if (act === 'split') {   // 두 띠씩 6장(1080×1350). 여러 파일을 받을 때 브라우저가 한 번 허용을 물을 수 있다
          for (var k = 0; k < 6; k++) { await save(drawDdiPart(c, k), c.file.replace(/\.png$/, '-' + (k + 1) + 'of6.png')); await new Promise(function (r) { setTimeout(r, 450); }); }
          say(box, '6장을 저장했어요. 여러 파일 받기를 물으면 허용해 주세요.'); toast('6장을 저장했어요');
        } else { await save(drawDdi(c), c.file); say(box, '이미지를 저장했어요.'); toast('이미지를 저장했어요'); }
      }
    } catch (e) { say(box, act === 'link' ? '공유하지 못했어요. 잠시 뒤 다시 시도해 주세요.' : '이미지를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
    btn.disabled = false;
  });
  /* 12띠를 두 띠씩 나눈 k번째 장(0~5), 1080×1350 */
  function drawDdiPart(c, k) {
    var Wd = 1080, H = 1350, cv = D.createElement('canvas'); cv.width = Wd; cv.height = H; var g = cv.getContext('2d'), cx = Wd / 2;
    bg(g, Wd, H); g.strokeStyle = 'rgba(217,182,106,.55)'; g.lineWidth = 3; rr(g, 28, 28, Wd - 56, H - 56, 34); g.stroke();
    g.textAlign = 'center'; g.fillStyle = GOLD; g.font = '700 32px ' + FONT; g.fillText('사주핀다AI · 띠별 오늘의 운세 ' + (k + 1) + '/6', cx, 104);
    g.fillStyle = INK; fit(g, c.title, '700', SERIF, 64, Wd - 160, 44); g.fillText(c.title, cx, 186);
    g.fillStyle = GOLD2; g.font = '600 32px ' + FONT; g.fillText('오늘 일진 ' + c.day, cx, 238);
    c.items.slice(k * 2, k * 2 + 2).forEach(function (x, j) {
      var y = 290 + j * 470, x0 = 76, w = Wd - 152;
      g.fillStyle = 'rgba(255,255,255,.05)'; rr(g, x0, y, w, 440, 28); g.fill();
      g.textAlign = 'left'; g.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",' + FONT; g.fillStyle = '#fff'; g.fillText(x.e, x0 + 36, y + 120);
      g.fillStyle = INK; g.font = '700 64px ' + FONT; g.fillText(x.n, x0 + 170, y + 92);
      g.fillStyle = GOLD; g.font = '400 44px ' + FONT; g.fillText('★★★★★'.slice(0, x.s) + '☆☆☆☆☆'.slice(0, 5 - x.s), x0 + 170, y + 150);
      g.fillStyle = x.s >= 4 ? '#ffd978' : x.s <= 2 ? '#ffb9a6' : SUB; g.font = '700 40px ' + FONT; g.textAlign = 'right'; g.fillText(x.l, x0 + w - 36, y + 92);
      g.textAlign = 'left'; g.fillStyle = INK; g.font = '600 38px ' + FONT;
      wrap(g, x.h, w - 80, 2).forEach(function (l, i) { g.fillText(l, x0 + 40, y + 240 + i * 52); });
      if (x.t) { g.fillStyle = SUB; g.font = '500 32px ' + FONT; wrap(g, '✨ ' + x.t, w - 80, 2).forEach(function (l, i) { g.fillText(l, x0 + 40, y + 360 + i * 44); }); }
    });
    g.textAlign = 'center'; g.fillStyle = GOLD; g.font = '700 34px ' + FONT; g.fillText('내 띠 자세히 · ' + String(c.url || '').replace(/^https?:\/\//, ''), cx, H - 84);
    return cv;
  }
  W.PindaShare = { draw: draw, drawDdi: drawDdi, drawDdiPart: drawDdiPart };
  function toBlob(cv, type, q) { return new Promise(function (res) { cv.toBlob(res, type || 'image/png', q); }); }
  async function save(cv, name) { var blob = await toBlob(cv), url = URL.createObjectURL(blob), a = D.createElement('a'); a.href = url; a.download = name; D.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000); }

  /* ---------- 공유 링크 만들기(한 번만) ---------- */
  function ensure(box, ch) {
    if (!box._link) box._link = (async function () {
      var img = ''; try { img = (await draw(cardOf(box), 'og')).toDataURL('image/jpeg', 0.84); if (img.length > 7.8e5) img = (await draw(cardOf(box), 'og')).toDataURL('image/jpeg', 0.6); } catch (e) { img = ''; }
      return post('/api/share/card', { token: box.getAttribute('data-share-token'), image: img, channel: ch });
    })().catch(function (e) { box._link = null; throw e; });
    else hit(box, ch);
    return box._link;
  }
  async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch (e) { try { var t = D.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px'; D.body.appendChild(t); t.select(); var ok = D.execCommand('copy'); t.remove(); return ok; } catch (e2) { return false; } } }
  function kakaoSdk(key) {
    if (W.Kakao && W.Kakao.isInitialized && W.Kakao.isInitialized()) return Promise.resolve(W.Kakao);
    return new Promise(function (res, rej) { var s = D.createElement('script'); s.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js'; s.crossOrigin = 'anonymous'; s.onload = function () { try { if (!W.Kakao.isInitialized()) W.Kakao.init(key); res(W.Kakao); } catch (e) { rej(e); } }; s.onerror = rej; D.head.appendChild(s); });
  }
  D.addEventListener('click', async function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-shr]') : null; if (!btn) return;
    var box = btn.closest('[data-share]'); if (!box || btn.disabled) return;
    var act = btn.getAttribute('data-shr'), c = cardOf(box), text = c.head + ' ' + c.title + (c.line ? ' · ' + c.line : '');
    btn.disabled = true; say(box, '');
    try {
      if (act === 'story' || act === 'square') { hit(box, act); await save(await draw(c, act), 'saju-pinda-' + (act === 'story' ? 'story' : 'square') + '.png'); say(box, '이미지를 저장했어요.'); toast('이미지를 저장했어요'); }
      else {
        say(box, '공유 링크를 만들고 있어요…'); var link = await ensure(box, act), url = link.url; say(box, '');
        if (act === 'kakao') {
          try { var K = await kakaoSdk(box.getAttribute('data-kakao')); K.Share.sendDefault({ objectType: 'feed', content: { title: c.head, description: (c.title + ' ' + (c.line || '')).trim(), imageUrl: location.origin + '/og/s/' + link.id + '.jpg', link: { mobileWebUrl: url, webUrl: url } }, buttons: [{ title: c.cta, link: { mobileWebUrl: url, webUrl: url } }] }); }
          catch (e) { if (navigator.share) await navigator.share({ title: c.head, text: text, url: url }); else if (await copy(url)) { say(box, '링크를 복사했어요. 카카오톡에 붙여넣어 보내세요.'); toast('링크를 복사했어요'); } else showLink(box, url); }
        } else if (act === 'native') {
          if (navigator.share) { try { await navigator.share({ title: c.head, text: text, url: url }); } catch (e) { if (!e || e.name !== 'AbortError') throw e; } }
          else if (await copy(url)) { say(box, '이 기기에는 공유창이 없어 링크를 복사했어요.'); toast('링크를 복사했어요'); } else showLink(box, url);
        } else if (act === 'copy') { if (await copy(url)) { say(box, '링크를 복사했어요: ' + url.replace(/^https?:\/\//, '')); toast('링크를 복사했어요'); } else showLink(box, url); }
      }
    } catch (e) { say(box, e && e.message ? e.message : '잠시 뒤 다시 시도해 주세요.'); }
    btn.disabled = false;
  });
})();
