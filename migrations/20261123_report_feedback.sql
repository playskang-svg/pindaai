-- 19차: 장별 의견(리포트 장 끝의 "내 얘기 같아요 👍 / 아니에요 👎")과 블록 노출 수.
-- 저장하는 것: 주문번호의 일방향 변환값, 상품, 장 번호, 그 장에 쓰인 블록 키, 계산값 요약(조건 키만), 👍/👎, 사유, 한마디(100자까지).
-- 생년월일·이름·주문번호 원문·리포트 본문은 저장하지 않는다. 여러 번 실행해도 된다.
-- 실행(운영): npx wrangler d1 execute pindaai --remote --file=migrations/20261123_report_feedback.sql
-- 이 표가 없으면: 리포트는 그대로 열리고, 장 끝 의견 버튼만 보이지 않는다(/admin 의 블록 피드백 표에는 "표가 아직 없어요" 안내).
CREATE TABLE IF NOT EXISTS report_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_hash TEXT NOT NULL,
  product TEXT NOT NULL,
  chapter INTEGER NOT NULL,
  src TEXT NOT NULL DEFAULT '',
  blocks TEXT NOT NULL DEFAULT '[]',
  calc TEXT NOT NULL DEFAULT '{}',
  vote INTEGER NOT NULL,
  reasons TEXT NOT NULL DEFAULT '[]',
  note TEXT NOT NULL DEFAULT '',
  test INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (order_hash, product, chapter)
);
CREATE INDEX IF NOT EXISTS report_feedback_vote ON report_feedback (test, vote, updated_at);
CREATE TABLE IF NOT EXISTS report_block_stats (
  block TEXT NOT NULL,
  test INTEGER NOT NULL DEFAULT 0,
  shown INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (block, test)
);
