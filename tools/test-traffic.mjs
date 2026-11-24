// src/traffic.js 출처·페이지 분류 점검:  node tools/test-traffic.mjs
import assert from 'node:assert';
import { sourceOf, pageOf } from '../src/traffic.js';
const H = 'saju.pinda.kr';
assert.equal(sourceOf({ r: 'https://m.search.naver.com/search.naver?query=x', host: H }), 'naver');
assert.equal(sourceOf({ r: 'https://www.google.co.kr/', host: H }), 'google');
assert.equal(sourceOf({ r: 'https://l.threads.com/?u=x', host: H }), 'threads');
assert.equal(sourceOf({ r: 'https://l.instagram.com/', host: H }), 'instagram');
assert.equal(sourceOf({ r: '', host: H }), 'direct');
assert.equal(sourceOf({ r: 'https://saju.pinda.kr/t', host: H }), 'internal');
assert.equal(sourceOf({ r: 'https://pinda.kr/', host: H }), 'pinda');
assert.equal(sourceOf({ r: 'https://www.example.com/a', host: H }), 'ref:example.com');
assert.equal(sourceOf({ r: 'https://www.google.com/', s: 'Share', host: H }), 'share');   // utm 이 우선
assert.equal(sourceOf({ s: '<script>', host: H }), 'script');
assert.equal(pageOf('/s/AbCdEf12345'), '/s/*');
assert.equal(pageOf('/report/R123?k=1'), '/report/*');
assert.equal(pageOf('/t/money/'), '/t/money');
assert.equal(pageOf(''), '/');
console.log('traffic ok');
