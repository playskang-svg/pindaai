// 장별 의견(19차, docs/revamp/SITE-NOTES.md): 사주 풀이 각 장 끝의 "내 얘기 같아요 👍 / 아니에요 👎"
// 저장하는 것: 주문번호의 일방향 변환값(주문을 되찾을 수 없음), 상품, 장 번호, 그 장에 실제로 쓰인 블록 키, 계산값 요약(일주·강약·용신 등 조건 키만),
//             👍/👎, 고른 사유, 100자 이내 글(선택). 생년월일·이름·주문번호 원문·사주 풀이 본문은 저장하지 않는다.
// 표: report_feedback(장별 의견 1줄 = 주문·상품·장마다 하나, 다시 누르면 덮어씀) · report_block_stats(블록이 열람된 풀이에 몇 번 들어갔는지)
import crypto from 'node:crypto';

export const FB_REASONS = { generic: '너무 일반적', mismatch: '내 상황과 다름', hard: '어려운 말', long: '너무 길어요' };
export const FB_NOTE_MAX = 100, FB_MIN_SHOWN = 20, FB_NOTE_DAYS = 365;
/** 주문번호 → 의견 표에 넣는 값. 서버 비밀값으로 서명한 앞 24자라 거꾸로 주문을 찾을 수 없다 */
export const fbHash = (secret, id) => crypto.createHmac('sha256', String(secret || 'pinda-dev-only')).update('report-feedback:' + id).digest('base64url').slice(0, 24);
/** 계산값 요약: 조건 키만 남긴다(생년월일·시간·이름 없음) */
const CALC_KEYS = ['ilju', 'monthBranch', 'strength', 'yongGroup', 'yongElement', 'joohuElement', 'gyeok', 'dominant', 'second'];
export const calcSummary = keys => { const o = {}; for (const k of CALC_KEYS) if (keys && keys[k] != null && String(keys[k]).length <= 12) o[k] = String(keys[k]); return o; };
export const cleanReasons = v => [...new Set((Array.isArray(v) ? v : []).map(String).filter(x => x in FB_REASONS))].slice(0, 4);
export const cleanNote = v => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, FB_NOTE_MAX);
/** 사주 풀이 한 편에 쓰인 블록 키(겹치지 않게) */
export const blockKeysOf = rep => [...new Set((rep?.chapters || []).flatMap(c => (c.sections || []).map(s => s.k).filter(Boolean)))];

export function feedbackStore(d1) {
  const all = async (sql, ...a) => (await d1.prepare(sql).bind(...a).all()).results || [];
  return {
    /** 열람을 시작한 풀이에 들어간 블록마다 노출 수 +1 */
    async shown(keys, test = 0) {
      if (!keys.length) return; const now = new Date().toISOString();
      const st = d1.prepare('INSERT INTO report_block_stats (block, test, shown, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT(block, test) DO UPDATE SET shown = shown + 1, updated_at = excluded.updated_at');
      for (let i = 0; i < keys.length; i += 40) await d1.batch(keys.slice(i, i + 40).map(k => st.bind(k, test ? 1 : 0, now)));
    },
    /** 장별 의견 저장(같은 주문·상품·장은 한 줄: 다시 누르면 바뀐다) */
    async vote({ hash, product, chapter, src = '', blocks = [], calc = {}, vote, reasons = [], note = '', test = 0 }) {
      const now = new Date().toISOString();
      await d1.prepare(`INSERT INTO report_feedback (order_hash, product, chapter, src, blocks, calc, vote, reasons, note, test, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(order_hash, product, chapter) DO UPDATE SET vote = excluded.vote, reasons = excluded.reasons, note = excluded.note, blocks = excluded.blocks, calc = excluded.calc, src = excluded.src, updated_at = excluded.updated_at`)
        .bind(hash, product, chapter, src, JSON.stringify(blocks), JSON.stringify(calc), vote, JSON.stringify(vote === -1 ? reasons : []), vote === -1 ? note : '', test ? 1 : 0, now, now).run();
    },
    /** 손님이 직접 적은 한마디는 365일 뒤 지운다(집계 숫자는 남김) */
    async purge(nowIso) { const cut = new Date(new Date(nowIso).getTime() - FB_NOTE_DAYS * 86400e3).toISOString(); await d1.prepare("UPDATE report_feedback SET note = '' WHERE note <> '' AND updated_at < ?").bind(cut).run(); },
    /** 이 주문·상품에서 이미 누른 것: { 장 번호: { v, reasons } } (다시 열었을 때 눌린 모양으로 보여 주려고) */
    async mine(hash, product) {
      const out = {}; for (const r of await all('SELECT chapter, vote, reasons FROM report_feedback WHERE order_hash = ? AND product = ?', hash, product)) { let rs = []; try { rs = JSON.parse(r.reasons || '[]'); } catch {} out[r.chapter] = { v: r.vote, reasons: rs }; }
      return out;
    },
    /** 블록별 집계: 노출 수·👍·👎·👎 비율·사유. 👎 비율(👎 ÷ 노출) 높은 순. enough: 노출이 min 이상인지 */
    async blockStats({ test = 0, min = FB_MIN_SHOWN } = {}) {
      const t = test ? 1 : 0, map = new Map(), row = k => { if (!map.has(k)) map.set(k, { block: k, shown: 0, up: 0, down: 0, reasons: {} }); return map.get(k); };
      for (const r of await all('SELECT block, shown FROM report_block_stats WHERE test = ?', t)) row(r.block).shown = r.shown;
      for (const r of await all('SELECT j.value AS block, SUM(CASE WHEN fb.vote = 1 THEN 1 ELSE 0 END) AS up, SUM(CASE WHEN fb.vote = -1 THEN 1 ELSE 0 END) AS down FROM report_feedback fb, json_each(fb.blocks) j WHERE fb.test = ? GROUP BY j.value', t)) { const x = row(r.block); x.up = r.up || 0; x.down = r.down || 0; }
      for (const r of await all('SELECT j.value AS block, r.value AS reason, COUNT(*) AS n FROM report_feedback fb, json_each(fb.blocks) j, json_each(fb.reasons) r WHERE fb.test = ? AND fb.vote = -1 GROUP BY j.value, r.value', t)) row(r.block).reasons[r.reason] = r.n;
      const rows = [...map.values()].map(x => { const shown = Math.max(x.shown, x.up + x.down); return { ...x, shown, rate: shown ? +(x.down / shown).toFixed(4) : 0, enough: shown >= min }; });
      rows.sort((a, b) => (b.enough - a.enough) || (b.rate - a.rate) || (b.down - a.down) || (b.shown - a.shown) || a.block.localeCompare(b.block));
      const tot = (await all('SELECT COUNT(*) AS n, SUM(CASE WHEN vote = 1 THEN 1 ELSE 0 END) AS up, SUM(CASE WHEN vote = -1 THEN 1 ELSE 0 END) AS down FROM report_feedback WHERE test = ?', t))[0] || {};
      const notes = await all("SELECT product, chapter, src, reasons, note, updated_at FROM report_feedback WHERE test = ? AND vote = -1 AND note <> '' ORDER BY updated_at DESC LIMIT 30", t);
      return { min, test: t, total: { votes: tot.n || 0, up: tot.up || 0, down: tot.down || 0 }, rows, notes };
    },
  };
}
/** 집계 → CSV(엑셀에서 한글이 깨지지 않게 BOM 포함) */
export function feedbackCsv(stats) {
  const q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }, rk = Object.keys(FB_REASONS);
  const head = ['블록 키', '노출 수', '👍', '👎', '👎 비율(👎÷노출)', ...rk.map(k => FB_REASONS[k]), `노출 ${stats.min} 이상`];
  return '\ufeff' + [head, ...stats.rows.map(r => [r.block, r.shown, r.up, r.down, (r.rate * 100).toFixed(1) + '%', ...rk.map(k => r.reasons[k] || 0), r.enough ? 'Y' : 'N'])].map(a => a.map(q).join(',')).join('\r\n') + '\r\n';
}
