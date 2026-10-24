// 로그인한 회원 현황 조회 (운영 DB D1에서 바로 읽음)
//   node tools/users.mjs            → 최근 가입순 회원 목록 (최대 200명)
//   node tools/users.mjs --count    → 로그인 방식별 회원 수
//   node tools/users.mjs --today    → 오늘 가입·로그인한 회원
//   node tools/users.mjs --orders   → 결제 완료(이용권 구매) 회원
//   node tools/users.mjs <검색어>   → 이름·이메일·아이디에 검색어가 들어간 회원
// 사전 준비: npx wrangler login (한 번만)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function run(sql) {
  const f = path.join(os.tmpdir(), `pindaai-users-${process.pid}.sql`);
  fs.writeFileSync(f, sql);
  try { return JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'pindaai', '--remote', '--json', '--yes', '--file', f], { cwd: new URL('..', import.meta.url), shell: true, encoding: 'utf8' }))[0].results; }
  finally { fs.unlinkSync(f); }
}
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const kst = iso => iso ? new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false }).replace(/\. /g, '-').replace(/\.$/, '') : '';

// users.data(JSON)에서 보고 싶은 항목만 뽑아 표로
const COLS = `provider AS 로그인, COALESCE(json_extract(data,'$.name'), '') AS 이름, COALESCE(json_extract(data,'$.email'), login_id, '') AS 이메일_아이디,
  COALESCE(json_extract(data,'$.asked'), 0) AS 질문수, COALESCE(json_extract(data,'$.bonus'), 0) AS 보너스, COALESCE(json_extract(data,'$.passUntil'), '') AS 이용권만료,
  json_extract(data,'$.createdAt') AS 가입, json_extract(data,'$.lastLoginAt') AS 최근로그인`;
const show = rows => console.table(rows.map(r => ({ ...r, 가입: kst(r.가입), 최근로그인: kst(r.최근로그인) })));

const arg = process.argv[2];
if (arg === '--count') {
  const rows = run(`SELECT provider AS 로그인, COUNT(*) AS 회원수 FROM users GROUP BY provider UNION ALL SELECT '합계', COUNT(*) FROM users`);
  console.table(rows);
} else if (arg === '--today') {
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);   // KST 기준 날짜
  show(run(`SELECT ${COLS} FROM users WHERE substr(datetime(json_extract(data,'$.createdAt'), '+9 hours'),1,10) = ${q(today)}
    OR substr(datetime(json_extract(data,'$.lastLoginAt'), '+9 hours'),1,10) = ${q(today)} ORDER BY json_extract(data,'$.lastLoginAt') DESC`));
} else if (arg === '--orders') {
  show(run(`SELECT u.provider AS 로그인, COALESCE(json_extract(u.data,'$.name'),'') AS 이름, COALESCE(json_extract(u.data,'$.email'), u.login_id, '') AS 이메일_아이디,
    json_extract(o.data,'$.planName') AS 상품, json_extract(o.data,'$.price') AS 금액, json_extract(o.data,'$.paidAt') AS 가입, NULL AS 최근로그인
    FROM orders o JOIN users u ON u.id = o.user_id WHERE json_extract(o.data,'$.state') = 'paid' ORDER BY json_extract(o.data,'$.paidAt') DESC`));
} else if (arg) {
  const like = q(`%${arg}%`);
  show(run(`SELECT ${COLS} FROM users WHERE json_extract(data,'$.name') LIKE ${like} OR json_extract(data,'$.email') LIKE ${like} OR login_id LIKE ${like} ORDER BY json_extract(data,'$.createdAt') DESC`));
} else {
  show(run(`SELECT ${COLS} FROM users ORDER BY json_extract(data,'$.createdAt') DESC LIMIT 200`));
}
