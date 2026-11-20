// 유료 리포트 엔진 진입점
//   const chart = buildChart({ name, date, calendar, time, gender });
//   const f = extractFeatures(chart, { today: todayKst(), y2027: context2027() });
//   const report = assembleLifetime(f, library);   // library = createLibrary({ files, characters, stems })
import { buildChart, context2027, todayKst } from './chart.js';
import { extractFeatures } from './features.js';
import { assembleLifetime, assemble2027, assembleGunghap, assembleDeep, PRODUCTS } from './assemble.js';

export { buildChart, context2027, todayKst, parseBirth } from './chart.js';
export { extractFeatures, LIMITS, POINTS } from './features.js';
export { pairFeatures } from './pair.js';
export { assembleLifetime, assemble2027, assembleGunghap, assembleDeep, createLibrary, requiredKeys, SPEC, PRODUCTS, fill, splitSentences, normSentence } from './assemble.js';

/** 입력 한 사람 → 특징. 잘못된 생일이면 null */
export function featuresOf(input, { now = new Date(), options = {} } = {}) {
  const chart = buildChart(input, options);
  return chart ? extractFeatures(chart, { today: todayKst(now), y2027: context2027() }) : null;
}

/**
 * 상품 하나의 리포트를 만든다.
 * @param {'lifetime'|'y2027'|'gunghap'} product
 * @param {object} input   { name, date, calendar, time, gender }
 * @param {object} library createLibrary 결과
 * @param {object} o       { partner(궁합 상대 입력), now, options(엔진 옵션) }
 */
export function makeReport(product, input, library, o = {}) {
  const f = featuresOf(input, o);
  if (!f) return { error: 'invalid_birth' };
  if (product === 'lifetime') return assembleLifetime(f, library);
  if (product === 'y2027') return assemble2027(f, library);
  if (product === 'gunghap') {
    const g = featuresOf(o.partner, o);
    if (!g) return { error: 'invalid_partner_birth' };
    return assembleGunghap(f, g, library);
  }
  if (product === 'deep') { const g = o.partner?.date ? featuresOf(o.partner, o) : null; return assembleDeep(f, library, g); }
  return { error: 'unknown_product', products: Object.keys(PRODUCTS) };
}
