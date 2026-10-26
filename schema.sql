-- PindaAI D1 스키마: 조회용 컬럼 + 전체 JSON(data)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_id TEXT,
  login_id TEXT,
  data TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS users_provider ON users (provider, provider_id) WHERE provider_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_login ON users (login_id) WHERE login_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  mul_no TEXT,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS orders_user ON orders (user_id);
CREATE INDEX IF NOT EXISTS orders_mul ON orders (mul_no);

-- 무료 질문 쿠폰: 발급은 tools/coupon.mjs, 등록은 /api/coupon/redeem (회원당 같은 쿠폰 1회)
CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  free_questions INTEGER NOT NULL,
  max_uses INTEGER NOT NULL DEFAULT 1,
  used INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  memo TEXT,
  created_at TEXT NOT NULL
);
-- 대화 공유: 링크(/s/<id>)로 로그인 없이 그 대화만 읽기 전용으로 봄
CREATE TABLE IF NOT EXISTS shares (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  msgs TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS coupon_uses (
  code TEXT NOT NULL,
  user_id TEXT NOT NULL,
  used_at TEXT NOT NULL,
  PRIMARY KEY (code, user_id)
);

-- 회원 대화 기록: 기기 간 동기화 (회원당 최근 30개, updated는 ms 타임스탬프)
CREATE TABLE IF NOT EXISTS chats (
  user_id TEXT NOT NULL,
  id TEXT NOT NULL,
  title TEXT,
  msgs TEXT NOT NULL,
  partner TEXT,
  updated INTEGER NOT NULL,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX IF NOT EXISTS chats_user_updated ON chats (user_id, updated);

-- 관리자(/admin)용 접속 기록: 현재 접속자(화면이 몇 분마다 신호), 로그인 기록
CREATE TABLE IF NOT EXISTS presence (
  vid TEXT PRIMARY KEY,
  user_id TEXT,
  name TEXT,
  page TEXT,
  ua TEXT,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS presence_seen ON presence (last_seen);
-- 접속 기기별 최근 IP·지역 (비회원 포함, 관리자 화면용). 90일 지난 기록은 자동 삭제 (개인정보처리방침 2항)
CREATE TABLE IF NOT EXISTS visitor_ip (
  vid TEXT PRIMARY KEY,
  ip TEXT,
  country TEXT,
  city TEXT,
  updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS visitor_ip_updated ON visitor_ip (updated);
CREATE TABLE IF NOT EXISTS login_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  provider TEXT,
  name TEXT,
  kind TEXT,
  at TEXT NOT NULL,
  country TEXT
);

-- 대화 공유 썸네일: 공유할 때 브라우저가 그린 카드 이미지(JPEG, base64). 서버는 저장·전달만 (무료 플랜 CPU 한도 때문)
CREATE TABLE IF NOT EXISTS share_images (
  id TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
