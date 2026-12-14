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

-- 결과 공유 카드(/s/<11자>)와 공유 버튼 누름 수 (migrations/20261122_share_cards.sql). 생년월일·이름 원문은 넣지 않는다
CREATE TABLE IF NOT EXISTS share_cards (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  teacher TEXT,
  data TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  cta INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_share_cards_created ON share_cards (created_at);
CREATE INDEX IF NOT EXISTS idx_share_cards_kind ON share_cards (kind, created_at);
CREATE TABLE IF NOT EXISTS share_stats (
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  channel TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, channel)
);

-- 유료 리포트 주문 (로그인 없이 구매, 재열람은 서명된 링크). 생년월일 등 입력 정보는 people 에만 두고 purge_at 이 지나면 지운다
--   state: requested(결제 요청) | pending(입금 대기) | paid(결제 완료) | canceled(취소·환불)
--   people: JSON [{name, date, calendar, time, gender}] 본인(+궁합 상대). 추가 주문은 추가한 사람만
--   data: JSON 결제 부가정보(상품명, 휴대폰 번호, 결제수단, 페이앱 상태, 동의 시각 등)
CREATE TABLE IF NOT EXISTS report_orders (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL,
  state TEXT NOT NULL,
  price INTEGER NOT NULL,
  mul_no TEXT,
  parent_id TEXT,
  test INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  paid_at TEXT,
  opened_at TEXT,
  purge_at TEXT,
  people TEXT,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS report_orders_mul ON report_orders (mul_no);
CREATE INDEX IF NOT EXISTS report_orders_parent ON report_orders (parent_id);
CREATE INDEX IF NOT EXISTS report_orders_purge ON report_orders (purge_at);
-- 내 리포트(19차): 주문을 회원 계정에 잇는 값은 data 의 uid. 그 값으로 찾는 색인(migrations/20261123_report_orders_uid.sql)
CREATE INDEX IF NOT EXISTS report_orders_uid ON report_orders (json_extract(data, '$.uid'));

-- 장별 의견(19차, migrations/20261123_report_feedback.sql): 리포트 장 끝의 👍/👎. 주문번호는 일방향 변환값만, 생년월일·이름·본문은 넣지 않는다
CREATE TABLE IF NOT EXISTS report_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_hash TEXT NOT NULL,          -- 주문번호를 서버 비밀값으로 변환한 값(주문을 되찾을 수 없음)
  product TEXT NOT NULL,             -- 상품(리포트 종류)
  chapter INTEGER NOT NULL,          -- 장 번호
  src TEXT NOT NULL DEFAULT '',      -- 장의 조립 토큰(ch3, dp.xxx 등)
  blocks TEXT NOT NULL DEFAULT '[]', -- 그 장에 실제로 쓰인 블록 키(JSON 배열)
  calc TEXT NOT NULL DEFAULT '{}',   -- 계산값 요약(일주·월지·강약·용신·격 등 조건 키만)
  vote INTEGER NOT NULL,             -- 1 = 내 얘기 같아요, -1 = 아니에요
  reasons TEXT NOT NULL DEFAULT '[]',-- 고른 사유(generic·mismatch·hard·long)
  note TEXT NOT NULL DEFAULT '',     -- 한마디(선택, 100자까지)
  test INTEGER NOT NULL DEFAULT 0,   -- 테스트 주문이면 1(집계에서 따로 봄)
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (order_hash, product, chapter)
);
CREATE INDEX IF NOT EXISTS report_feedback_vote ON report_feedback (test, vote, updated_at);
CREATE TABLE IF NOT EXISTS report_block_stats (
  block TEXT NOT NULL,               -- 블록 키
  test INTEGER NOT NULL DEFAULT 0,
  shown INTEGER NOT NULL DEFAULT 0,  -- 이 블록이 들어간 리포트가 열람된 횟수
  updated_at TEXT NOT NULL,
  PRIMARY KEY (block, test)
);
-- 생성한 리포트 결과(처음 열람할 때 만든 것을 그대로 다시 보여 줌). 주문의 purge_at 이 지나면 함께 지운다
CREATE TABLE IF NOT EXISTS report_cache (
  order_id TEXT NOT NULL,
  idx INTEGER NOT NULL,
  product TEXT NOT NULL,
  lib TEXT,
  created_at TEXT NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (order_id, idx)
);

-- 유료 결제자 자유 질문("선생님께 더 물어보기") 기록. 같은 내용: migrations/20261119_report_qa.sql
-- 주문 1건당 답변 성공(state = 'ok') 3개, 올인원 5개까지. 호출마다 한 줄씩 남겨 Claude API 토큰 수를 /admin 에서 합산한다.
CREATE TABLE IF NOT EXISTS report_qa (
  order_id TEXT NOT NULL,
  n INTEGER NOT NULL,
  idx INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'pending',
  question TEXT,
  answer TEXT,
  model TEXT,
  in_tokens INTEGER NOT NULL DEFAULT 0,
  out_tokens INTEGER NOT NULL DEFAULT 0,
  test INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  answered_at TEXT,
  PRIMARY KEY (order_id, n)
);
CREATE INDEX IF NOT EXISTS idx_report_qa_created ON report_qa (created_at);

-- 결제 알림 메일 발송 기록 (src/pages/notify.js). 손님 개인정보는 넣지 않는다(제목에는 상품·금액만)
CREATE TABLE IF NOT EXISTS notify_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '',
  order_id TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  ok INTEGER NOT NULL DEFAULT 0,
  error TEXT
);
CREATE INDEX IF NOT EXISTS idx_notify_log_at ON notify_log (at);

-- 유입 집계 (src/traffic.js): 날짜(한국)·출처·utm_medium·첫 페이지별 방문 수. IP·기기·쿠키는 남기지 않는다
CREATE TABLE IF NOT EXISTS traffic_daily (
  day TEXT NOT NULL,
  src TEXT NOT NULL,
  medium TEXT NOT NULL DEFAULT '',
  page TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, src, medium, page)
);
-- 비로그인 무료 미리보기 남용 방지(2026-12-14): IP를 일방향 해시로 10분 창에서 센다. 원문 IP는 저장하지 않는다
CREATE TABLE IF NOT EXISTS preview_hits (
  h TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS preview_hits_lookup ON preview_hits (h, at);
