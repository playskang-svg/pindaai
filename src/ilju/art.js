// 캐릭터 그림 자리표시: 캐릭터 팔레트로 그리는 민화풍(일월오봉도 느낌) SVG
// 실제 그림(/img/ilju/<id>.webp)이 public/img/ilju/ 에 올라오면 Worker 가 그 파일을 먼저 내보내고, 없을 때만 이 SVG 를 내보낸다.
const hash = s => [...String(s)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
function rng(seed) { let x = hash(seed) || 1; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function mix(a, b, t) {   // 두 색 섞기 (t=0 → a, 1 → b)
  const [x, y] = [hex(a), hex(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const SKY = {   // 지지 시간대별 하늘빛 (밝은 한지 톤 유지)
  night: ['#dfe6f0', '#f4efe3'], dawn: ['#f8e3d6', '#f6f0e2'], day: ['#fbf4e2', '#f7f1e4'], dusk: ['#f6dcc6', '#f5eee0'],
};

export function iljuArtSvg(c, { w = 600, h = 600 } = {}) {   // 실제 그림과 같은 정사각
  const r = rng(c.id), p = c.palette, sky = SKY[c.branchInfo?.sky || 'day'];
  const top = mix(sky[0], p.sub, 0.45), bottom = mix(sky[1], p.sub, 0.25);
  const night = c.branchInfo?.sky === 'night';
  const disc = night ? '#fff8dc' : mix(p.accent, '#f2b233', 0.35);
  const dx = 0.68 + r() * 0.14, dy = 0.17 + r() * 0.06;
  // 다섯 봉우리: 가운데가 가장 높고 좌우로 낮아짐 (캐릭터마다 높이·폭이 조금씩 다름)
  const base = h * 0.74, peaks = [0.1, 0.3, 0.5, 0.7, 0.9].map((cx, i) => ({ cx: cx * w, ph: h * ([0.2, 0.3, 0.4, 0.3, 0.2][i] + (r() - 0.5) * 0.07), pw: w * (0.17 + r() * 0.05) }));
  const peak = (k, fill, op) => `<path d="M${(k.cx - k.pw).toFixed(0)} ${base} Q${(k.cx - k.pw * 0.35).toFixed(0)} ${(base - k.ph * 0.55).toFixed(0)} ${k.cx.toFixed(0)} ${(base - k.ph).toFixed(0)} Q${(k.cx + k.pw * 0.35).toFixed(0)} ${(base - k.ph * 0.55).toFixed(0)} ${(k.cx + k.pw).toFixed(0)} ${base}Z" fill="${fill}" opacity="${op}"/>`;
  const order = [0, 4, 1, 3, 2];
  const mountains = order.map((i, n) => peak(peaks[i], mix(p.main, '#ffffff', 0.38 - n * 0.07), 0.92)).join('')
    + order.map(i => { const k = peaks[i]; return `<path d="M${(k.cx - k.pw * 0.3).toFixed(0)} ${(base - k.ph * 0.5).toFixed(0)} Q${k.cx.toFixed(0)} ${(base - k.ph * 1.02).toFixed(0)} ${(k.cx + k.pw * 0.3).toFixed(0)} ${(base - k.ph * 0.5).toFixed(0)}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3"/>`; }).join('');
  // 물결 (아래쪽)
  const waves = [0, 1, 2, 3].map(row => {
    const y = base + 18 + row * 34, n = 9, step = w / n, off = row % 2 ? step / 2 : 0;
    let d = '';
    for (let i = -1; i <= n; i++) { const x = i * step + off; d += `M${x.toFixed(0)} ${y + 22} q${(step / 2).toFixed(0)} -30 ${step.toFixed(0)} 0 `; }
    return `<path d="${d}" fill="none" stroke="${mix(p.main, '#ffffff', 0.25 + row * 0.12)}" stroke-width="5" stroke-linecap="round" opacity=".7"/>`;
  }).join('');
  const stars = night ? Array.from({ length: 14 }, () => `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h * 0.4).toFixed(0)}" r="${(1.5 + r() * 2).toFixed(1)}" fill="${p.accent}" opacity="${(0.35 + r() * 0.4).toFixed(2)}"/>`).join('') : '';
  const clouds = Array.from({ length: 3 }, (_, i) => { const x = r() * w * 0.7 + 30, y = h * (0.1 + r() * 0.25), s = 0.8 + r() * 0.5;
    return `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${s.toFixed(2)})" fill="#fff" opacity=".75"><ellipse cx="0" cy="0" rx="46" ry="15"/><ellipse cx="34" cy="-11" rx="30" ry="13"/><ellipse cx="-30" cy="-8" rx="24" ry="11"/></g>`; }).join('');
  // 가운데 원형 패: 일주 한자 + 동물
  const mx = w / 2, my = h * 0.5, mr = w * 0.215;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${c.name} (${c.ko}일주) 그림 자리">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
<radialGradient id="g"><stop offset="0" stop-color="${disc}" stop-opacity=".55"/><stop offset="1" stop-color="${disc}" stop-opacity="0"/></radialGradient></defs>
<rect width="${w}" height="${h}" fill="url(#s)"/>
${stars}<circle cx="${(dx * w).toFixed(0)}" cy="${(dy * h).toFixed(0)}" r="${(w * 0.2).toFixed(0)}" fill="url(#g)"/><circle cx="${(dx * w).toFixed(0)}" cy="${(dy * h).toFixed(0)}" r="${(w * 0.1).toFixed(0)}" fill="${disc}"/>
${clouds}${mountains}
<rect y="${base}" width="${w}" height="${h - base}" fill="${mix(p.sub, p.main, 0.12)}"/>${waves}
<circle cx="${mx}" cy="${my}" r="${mr + 12}" fill="#fffaf0" opacity=".92"/><circle cx="${mx}" cy="${my}" r="${mr}" fill="${p.main}"/><circle cx="${mx}" cy="${my}" r="${mr - 9}" fill="none" stroke="${p.accent}" stroke-width="3"/>
<text x="${mx}" y="${my + mr * 0.2}" text-anchor="middle" font-family="'Nanum Myeongjo','Noto Serif KR','Batang',serif" font-weight="700" font-size="${(mr * 0.78).toFixed(0)}" fill="#fffaf0">${c.ganji}</text>
<text x="${mx}" y="${my + mr * 0.62}" text-anchor="middle" font-family="'Pretendard','Noto Sans KR','Malgun Gothic',sans-serif" font-weight="700" font-size="${(mr * 0.2).toFixed(0)}" fill="#fffaf0" opacity=".9">${c.ko}일주 · ${c.animal}</text>
<rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="18" fill="none" stroke="${p.main}" stroke-opacity=".35" stroke-width="3"/>
</svg>`;
}
export const iljuArtDataUri = (c, o) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iljuArtSvg(c, o));
