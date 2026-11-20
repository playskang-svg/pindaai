-- 유료 결제자 자유 질문("선생님께 더 물어보기") 기록
-- 적용: npx wrangler d1 execute pindaai --remote --yes --file migrations/20261119_report_qa.sql
-- 주문 1건당 답변 성공(state = 'ok') 3개, 올인원 5개까지. 호출마다 한 줄씩 남겨 Claude API 토큰 수를 /admin 에서 합산한다.
-- 주문의 보관 기간(purge_at)이 지나면 question·answer 글만 지우고 호출 기록(모델·토큰 수)은 남긴다.
CREATE TABLE IF NOT EXISTS report_qa (
  order_id TEXT NOT NULL,                 -- report_orders.id
  n INTEGER NOT NULL,                     -- 이 주문의 몇 번째 호출인지 (1부터, 실패한 호출 포함)
  idx INTEGER NOT NULL DEFAULT 0,         -- 주문 안의 리포트 번호 (0부터. 올인원은 0~2)
  state TEXT NOT NULL DEFAULT 'pending',  -- pending(답변 작성 중) | ok(답변 완료, 사용 횟수에 포함) | failed(실패·거절, 횟수에 포함하지 않음)
  question TEXT,
  answer TEXT,
  model TEXT,                             -- 실제로 답한 모델
  in_tokens INTEGER NOT NULL DEFAULT 0,
  out_tokens INTEGER NOT NULL DEFAULT 0,
  test INTEGER NOT NULL DEFAULT 0,        -- 테스트 주문의 호출
  created_at TEXT NOT NULL,
  answered_at TEXT,
  PRIMARY KEY (order_id, n)
);
CREATE INDEX IF NOT EXISTS idx_report_qa_created ON report_qa (created_at);
