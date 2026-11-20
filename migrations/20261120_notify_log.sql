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
