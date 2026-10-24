// 무료 질문 쿠폰 발급 (운영 DB에 바로 등록)
//   node tools/coupon.mjs <무료질문수> [사용가능횟수=1] [메모] [만료일 YYYY-MM-DD]
//   예) node tools/coupon.mjs 100 1 "지인 증정"      → PINDA-XXXX-XXXX 한 개 발급
//   발급된 쿠폰 목록: node tools/coupon.mjs --list
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// SQL은 임시 파일로 전달 (Windows에서 --command 인자가 공백 단위로 쪼개지는 문제 회피)
function run(sql) {
  const f = path.join(os.tmpdir(), `pindaai-coupon-${process.pid}.sql`);
  fs.writeFileSync(f, sql);
  try { return execFileSync('npx', ['wrangler', 'd1', 'execute', 'pindaai', '--remote', '--json', '--yes', '--file', f], { cwd: new URL('..', import.meta.url), shell: true, encoding: 'utf8' }); }
  finally { fs.unlinkSync(f); }
}
const q = s => s == null ? 'NULL' : "'" + String(s).replace(/'/g, "''") + "'";

if (process.argv[2] === '--list') {
  const out = JSON.parse(run('SELECT code, free_questions, used, max_uses, expires_at, memo, created_at FROM coupons ORDER BY created_at DESC'));
  console.table(out[0].results);
  process.exit(0);
}

const [free, maxUses = 1, memo = '', expires] = process.argv.slice(2);
if (!Number(free)) { console.error('무료 질문 수를 숫자로 입력하세요. 예) node tools/coupon.mjs 100'); process.exit(1); }

// 헷갈리는 글자(0/O, 1/I) 제외
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const part = () => Array.from(crypto.randomBytes(4), b => ABC[b % ABC.length]).join('');
const code = `PINDA-${part()}-${part()}`;
run(`INSERT INTO coupons (code, free_questions, max_uses, used, expires_at, memo, created_at) VALUES (${q(code)}, ${Number(free)}, ${Number(maxUses)}, 0, ${q(expires || null)}, ${q(memo)}, ${q(new Date().toISOString())})`);
console.log(`발급 완료: ${code}  (무료 질문 ${free}회, ${maxUses}명 사용 가능${expires ? ', ' + expires + '까지' : ''})`);
