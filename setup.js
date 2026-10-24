// 터미널에서 키를 붙여넣어 .env에 저장하는 설정 도구
//   대화형:   node setup.js            (항목마다 붙여넣고 Enter, 건너뛰려면 그냥 Enter)
//   한 줄:    node setup.js ANTHROPIC_API_KEY=sk-ant-...   (여러 개 가능, 값에 - 를 주면 지움)
//   상태만:   node setup.js --status
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { spawn } = require('child_process');

const ENV = path.join(__dirname, '.env');
const EXAMPLE = path.join(__dirname, '.env.example');

const KEYS = [
  { k: 'ANTHROPIC_API_KEY', label: 'Claude API 키', hint: 'console.anthropic.com → API Keys', secret: true },
  { k: 'PAYAPP_USER_ID',    label: '페이앱 판매자 아이디', hint: 'payapp.kr 판매자 페이지 → 연동정보' },
  { k: 'PAYAPP_LINK_KEY',   label: '페이앱 연동 KEY', secret: true },
  { k: 'PAYAPP_LINK_VAL',   label: '페이앱 연동 VALUE', secret: true },
  { k: 'PAYAPP_API_KEY',    label: '페이앱 결제 KEY (선택)', secret: true },
  { k: 'KAKAO_REST_API_KEY', label: '카카오 REST API 키 (선택)', hint: 'developers.kakao.com', secret: true },
  { k: 'GOOGLE_CLIENT_ID',  label: '구글 클라이언트 ID (선택)', hint: 'console.cloud.google.com' },
  { k: 'GOOGLE_CLIENT_SECRET', label: '구글 클라이언트 시크릿 (선택)', secret: true },
  { k: 'APPLE_SERVICES_ID',  label: 'Apple Services ID (선택)', hint: 'developer.apple.com → Identifiers → Services IDs' },
  { k: 'APPLE_TEAM_ID',      label: 'Apple Team ID (선택)', hint: 'developer.apple.com 오른쪽 위 계정 → Membership' },
  { k: 'APPLE_KEY_ID',       label: 'Apple Key ID (선택)', hint: 'developer.apple.com → Keys (Sign in with Apple)' },
  { k: 'APPLE_PRIVATE_KEY',  label: 'Apple .p8 키 내용 (선택, 줄바꿈은 \\n)', secret: true },
  { k: 'BIZ_PHONE',         label: '판매자 전화번호 (회사 정보에 표시)' },
  { k: 'BIZ_EMAIL',         label: '판매자 이메일 (회사 정보에 표시)' },
  { k: 'BASE_URL',          label: '서버 공개 주소 (배포 후 변경, 지금은 그대로)' },
];

/* ---------- .env 읽기/쓰기 (주석과 순서 보존) ---------- */
function loadEnv() {
  if (!fs.existsSync(ENV)) fs.copyFileSync(EXAMPLE, ENV);
  return fs.readFileSync(ENV, 'utf8');
}
function getVal(text, k) {
  const m = text.match(new RegExp(`^${k}=(.*)$`, 'm'));
  return m ? m[1].trim().replace(/^(['"])(.*)\1$/, '$2') : '';
}
function setVal(text, k, v) {
  const line = `${k}=${v}`;
  const re = new RegExp(`^${k}=.*$`, 'm');
  return re.test(text) ? text.replace(re, line) : text.replace(/\s*$/, '\n') + line + '\n';
}
const mask = v => (v ? (v.length > 8 ? '****' + v.slice(-4) : '****') : '');
const status = (text, { k, secret }) => {
  const v = getVal(text, k);
  return v ? `설정됨 ${secret ? mask(v) : v}` : '비어 있음';
};

/* ---------- 모드 ---------- */
const args = process.argv.slice(2);
let text = loadEnv();

if (args.includes('--status') || args.includes('-s')) {
  console.log(`.env: ${ENV}\n`);
  for (const item of KEYS) console.log(`  ${item.label.padEnd(26, ' ')} ${status(text, item)}`);
  process.exit(0);
}

const assigns = args.filter(a => a.includes('='));
if (assigns.length) {
  for (const a of assigns) {
    const i = a.indexOf('=');
    const k = a.slice(0, i).trim(), v = a.slice(i + 1).trim();
    if (!/^[A-Z0-9_]+$/.test(k)) { console.error(`잘못된 이름: ${k}`); process.exit(1); }
    text = setVal(text, k, v === '-' ? '' : v);
    console.log(`${k} ${v === '-' ? '지움' : '저장됨'}`);
  }
  fs.writeFileSync(ENV, text);
  process.exit(0);
}

if (!process.stdin.isTTY) {
  console.log('사용법:\n  node setup.js                      대화형 입력\n  node setup.js ANTHROPIC_API_KEY=sk-ant-...   바로 저장\n  node setup.js --status             현재 상태');
  process.exit(0);
}

/* ---------- 대화형 ---------- */
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
let masking = false;
const origWrite = rl._writeToOutput.bind(rl);
rl._writeToOutput = s => { if (!masking) return origWrite(s); if (/\r?\n/.test(s)) return origWrite('\n'); origWrite(s.replace(/[^\r\n]/g, '*')); };
const ask = (q, secret) => new Promise(r => { masking = false; rl.question(q, a => { masking = false; r(a.trim()); }); masking = !!secret; });

(async () => {
  console.log('\nPindaAI 설정 — 값을 붙여넣고 Enter. 건너뛰려면 그냥 Enter, 지우려면 - 입력.\n(.env: ' + ENV + ')\n');
  let changed = 0;
  for (const item of KEYS) {
    console.log(`▶ ${item.label}${item.hint ? `  (${item.hint})` : ''}   현재: ${status(text, item)}`);
    const v = await ask('  > ', item.secret);
    if (v === '') continue;
    text = setVal(text, item.k, v === '-' ? '' : v); changed++;
    console.log(v === '-' ? '  지웠습니다.\n' : '  저장했습니다.\n');
  }
  fs.writeFileSync(ENV, text);
  console.log(`\n완료: ${changed}개 항목 저장.\n`);
  for (const item of KEYS.slice(0, 5)) console.log(`  ${item.label.padEnd(22, ' ')} ${status(text, item)}`);
  const go = await ask('\n지금 서버를 시작할까요? (Y/n) ');
  rl.close();
  if (/^n/i.test(go)) { console.log('나중에 start.cmd 또는 node server.js 로 시작하세요.'); return; }
  // 이미 떠 있는 서버가 있으면 포트 충돌 → 먼저 끄라고 안내
  const child = spawn(process.execPath, ['server.js'], { cwd: __dirname, stdio: 'inherit' });
  child.on('exit', code => { if (code) console.log('\n서버가 종료됐습니다. 포트 3000을 다른 서버가 쓰고 있다면 그 창을 먼저 닫아 주세요.'); });
})();
