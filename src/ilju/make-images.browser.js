// 파생 이미지 만들기 (브라우저용): 원본 그림(public/img/ilju, public/img/stem)은 건드리지 않고 작은 그림과 OG 합성 카드를 새로 만든다.
//   - 작은 그림  : /img/thumb/ilju/<id>.webp (384px), /img/thumb/stem/<id>.webp (192px)  → 목록·케미 카드·천간 얼굴
//   - OG 합성 카드: /og/ilju/<id>.jpg (1200×630)                                        → 캐릭터 페이지 공유 미리보기
// 만드는 법: 로컬 Worker(wrangler dev)에서 아무 페이지나 연 뒤, 이 파일을 그 페이지에서 실행하면 window.PindaImages 가 생긴다.
//   const url = await PindaImages.thumb('/img/ilju/gapja.webp', 384);          // → data:image/webp;base64,…
//   const url = await PindaImages.og({ id, ko, ganji, name, nickname, palette }); // → data:image/jpeg;base64,…
//   받은 data URL 을 파일로 저장해 public/img/thumb/…, public/og/ilju/ 에 둔다. (같은 사이트의 그림이라 canvas 저장이 막히지 않는다)
// 파일이 없어도 사이트는 동작한다: 작은 그림이 없으면 원본을, OG 카드가 없으면 글자 카드를 Worker 가 대신 내보낸다.
(function () {
  'use strict';
  var SANS = 'Pretendard,"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  var load = function (src) { return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('그림을 못 읽음: ' + src)); }; im.src = src; }); };
  var hex = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); };
  var mix = function (a, b, t) { var x = hex(a), y = hex(b); return '#' + x.map(function (v, i) { return Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0'); }).join(''); };
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function wrap(g, text, maxW, maxLines) {
    var words = String(text || '').split(/\s+/).filter(Boolean), lines = [''];
    for (var i = 0; i < words.length; i++) {
      var cur = lines[lines.length - 1], next = cur ? cur + ' ' + words[i] : words[i];
      if (g.measureText(next).width <= maxW || !cur) lines[lines.length - 1] = next;
      else if (lines.length === maxLines) { lines[lines.length - 1] = cur.replace(/.$/, '') + '…'; break; }
      else lines.push(words[i]);
    }
    return lines;
  }
  // 큰 그림을 한 번에 줄이면 거칠어져서 절반씩 줄여 나간다
  function shrink(im, size) {
    var src = im, w = im.naturalWidth || im.width;
    while (w / 2 > size) { w = Math.round(w / 2); var c = document.createElement('canvas'); c.width = c.height = w; var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, w); src = c; }
    var out = document.createElement('canvas'); out.width = out.height = size; var g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, size, size);
    return out;
  }
  async function thumb(src, size, quality) { return shrink(await load(src), size || 384).toDataURL('image/webp', quality || 0.8); }

  async function og(c, quality) {
    var W = 1200, H = 630, p = c.palette, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d'), bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, mix(p.sub, '#fffaf0', 0.2)); bg.addColorStop(0.6, '#fffaf0'); bg.addColorStop(1, mix(p.sub, '#f6efe1', 0.5));
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // 오른쪽: 캐릭터 그림 (정사각)
    var ax = 598, ay = 28, as = 574, im = await load(c.img || '/img/ilju/' + c.id + '.webp');
    g.save(); rr(g, ax, ay, as, as, 30); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(shrink(im, as), ax, ay, as, as); g.restore();
    g.strokeStyle = p.main; g.lineWidth = 5; rr(g, ax, ay, as, as, 30); g.stroke();
    // 왼쪽: 글자
    var x = 56, maxW = 500;
    g.fillStyle = '#b8402d'; g.beginPath(); g.arc(x + 15, 63, 15, 0, 7); g.fill();
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = p.main; g.font = '700 30px ' + SANS; g.fillText('사주핀다 일주 도감', x + 42, 74);
    var nameSize = c.name.length > 13 ? 56 : 66;
    g.font = '700 ' + nameSize + 'px ' + SANS; var nameLines = wrap(g, c.name, maxW, 3);
    g.font = '400 29px ' + SANS; var nickLines = wrap(g, c.nickname, maxW, 2);
    var nameLh = Math.round(nameSize * 1.2), block = 46 + 14 + nameLines.length * nameLh + 14 + nickLines.length * 40;
    var y = 96 + (414 - block) / 2;   // 머리글과 버튼 사이 가운데
    g.fillStyle = p.main; g.font = '700 40px ' + SANS; g.fillText(c.ko + '일주 ' + c.ganji, x, y + 38); y += 46 + 14;
    g.fillStyle = '#2b2420'; g.font = '700 ' + nameSize + 'px ' + SANS;
    nameLines.forEach(function (ln, i) { g.fillText(ln, x, y + nameSize * 0.9 + i * nameLh); }); y += nameLines.length * nameLh + 14;
    g.fillStyle = '#5b4d41'; g.font = '400 29px ' + SANS;
    nickLines.forEach(function (ln, i) { g.fillText(ln, x, y + 28 + i * 40); });
    var cta = '내 일주 캐릭터 확인 →'; g.font = '700 32px ' + SANS; var cw = g.measureText(cta).width + 64;
    g.fillStyle = p.main; rr(g, x, 522, cw, 62, 31); g.fill(); g.fillStyle = '#fffaf0'; g.fillText(cta, x + 32, 564);
    return cv.toDataURL('image/jpeg', quality || 0.86);
  }
  window.PindaImages = { thumb: thumb, og: og };
})();
