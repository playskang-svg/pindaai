-- 18차: 결과 공유 카드(/s/<11자>)와 공유 버튼 누름 수 집계
-- 실행(운영): npx wrangler d1 execute pindaai --remote --file=migrations/20261122_share_cards.sql
-- 실행(로컬): npx wrangler d1 execute pindaai --local --file=migrations/20261122_share_cards.sql
-- 공유 카드에는 생년월일·이름 원문·리포트 본문·재열람 링크를 넣지 않는다. data 는 일주 id, 오행 비율, 선생님 id, 가린 이름(첫 글자+○○ 또는 '친구'), 괘 번호뿐이다.
CREATE TABLE IF NOT EXISTS share_cards (
  id TEXT PRIMARY KEY,            -- 11자 (같은 요약이면 같은 id)
  kind TEXT NOT NULL,             -- preview · card · pair · tojeong · today · report
  teacher TEXT,                   -- 선생님(상품) id
  data TEXT NOT NULL,             -- 요약(JSON)
  views INTEGER NOT NULL DEFAULT 0,   -- 공유 화면이 열린 횟수(검색·미리보기 로봇 제외)
  cta INTEGER NOT NULL DEFAULT 0,     -- '나도 무료로 보기'를 누른 횟수
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_share_cards_created ON share_cards (created_at);
CREATE INDEX IF NOT EXISTS idx_share_cards_kind ON share_cards (kind, created_at);

-- 날짜(한국 시간)·종류·경로별 누름 수. channel: kakao · native · copy · story · square (공유 버튼) / view (공유 화면 열림) / cta (나도 무료로 보기)
CREATE TABLE IF NOT EXISTS share_stats (
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  channel TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, channel)
);
