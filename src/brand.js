// 사이트 이름(브랜드)은 여기 한 곳에서만 정한다.
// 화면 제목·머리말·꼬리말, 메일 제목, 결제창 상점명·상품명, AI 프롬프트, 블로그·약관 생성기(tools/build-blog.mjs)가 모두 이 값을 쓴다.
// 이름을 바꿀 때 코드가 읽지 못해 손으로 고쳐야 하는 곳(정적 HTML, 앱 설치 정보, 이미 만들어 둔 그림, 조사 "는/가/로" 등)은
// docs/revamp/SITE-NOTES.md 의 "12차: 사이트 이름" 목록을 본다.
export const BRAND = '사주핀다AI';   // 18차(2026-11-22): 핀다AI → 사주핀다AI
export const BRAND_EN = 'SajuPindaAI';   // 영문 표기: 검색용 구조화 데이터(WebSite name)·og:site_name
