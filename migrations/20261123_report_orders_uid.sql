-- 19차: 내 리포트(/my). 주문을 회원 계정에 잇는 값은 report_orders.data 의 uid(JSON)에 적는다. 표 구조는 바꾸지 않는다.
-- 이 파일은 그 값으로 찾는 색인만 만든다. 실행하지 않아도 동작은 같고(주문이 많아지면 목록 조회가 느려질 뿐), 여러 번 실행해도 된다.
-- 실행(운영): npx wrangler d1 execute pindaai --remote --file=migrations/20261123_report_orders_uid.sql
CREATE INDEX IF NOT EXISTS report_orders_uid ON report_orders (json_extract(data, '$.uid'));

-- (선택) 예전에 결제 판에서 받은 휴대폰 번호를 지금 바로 지우려면 아래 한 줄을 따로 실행한다.
-- 실행하지 않으면 주문마다 보관 기간(결제 365일·미결제 7일)이 끝날 때 함께 지워진다(report-lib.js 의 purge).
-- npx wrangler d1 execute pindaai --remote --command "UPDATE report_orders SET data = json_remove(data, '$.phone') WHERE json_extract(data, '$.phone') IS NOT NULL"
