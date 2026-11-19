-- 2026-11-19 유료 리포트: 주문 테이블과 생성 결과 캐시 추가 (기존 테이블은 건드리지 않음)
-- 적용: npx wrangler d1 execute pindaai --remote --yes --file migrations/20261119_report_orders.sql
-- 로컬: npx wrangler d1 execute pindaai --local --file migrations/20261119_report_orders.sql
-- 모두 IF NOT EXISTS 라서 여러 번 실행해도 안전하다. schema.sql 끝에도 같은 내용이 들어 있다(배포 워크플로가 매번 schema.sql 을 실행).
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
CREATE TABLE IF NOT EXISTS report_cache (
  order_id TEXT NOT NULL,
  idx INTEGER NOT NULL,
  product TEXT NOT NULL,
  lib TEXT,
  created_at TEXT NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (order_id, idx)
);
