# 개편 데이터 스키마 (v1, 2026-11-19)

규칙: 개편 작업 중에는 git commit/push 금지 (main push = 자동 배포). 통합·배포는 오케스트레이터가 한다.

## content/ilju/stems.json  (천간 10 호칭 기본형)
[{ "stem":"갑", "hanja":"甲", "element":"목", "yinyang":"양", "title":"장승 도령", "voice":{"ending":"~하시오", "tone":"곧고 짧게", "do":["..."], "dont":["..."], "samples":["문장1","문장2","문장3"]}, "palette":{"main":"#hex","sub":"#hex","accent":"#hex"}, "motif":"큰 나무, 장승" }]

## content/ilju/characters.json  (일주 60)
[{
  "id":"gapja",            // 로마자 슬러그 (URL /ilju/gapja)
  "ganji":"甲子", "ko":"갑자", "stem":"갑", "branch":"자",
  "name":"자정의 장승 도령",  // 고유 이름 (60개 중복 금지)
  "nickname":"한 줄 별명",
  "animal":"쥐", "time":"자시(밤 11시~1시)", "scene":"배경 장면 묘사",
  "props":["소품1","소품2"],
  "palette":{"main":"#hex","sub":"#hex","accent":"#hex"},
  "voiceExtra":"천간 말투에 더해지는 이 일주만의 말버릇",
  "oneLiner":"카드에 들어갈 한 줄 처방(40자 이내)",
  "strengths":["3개"], "cautions":["3개"],
  "chemistry":{"best":["id","id"], "clash":["id","id"], "why":"명리 근거 한 줄(천간합·지지합·충 등)"},
  "keywords":["갑자일주","갑자일주 여자","갑자일주 남자", "..."],
  "imagePrompt":"영문 이미지 프롬프트 (밝은 한국 민화·설화 톤, 무속·신당 금지, 같은 화풍 고정 문구 포함)",
  "basis":"이 캐릭터 설정의 명리 근거 2~3줄 (일간·일지 오행, 지장간, 12운성 등)"
}]

## 문장 블록 (다음 단계, content/blocks/*.json)
{ "key":"ch2.joohu.갑.자", "chapter":2, "voice":"갑", "text":"...{{name}}님...{{monthBranch}}...", "basis":"근거 조건", "len":700 }
- 빈칸: {{name}} {{ilju}} {{dayStem}} {{monthBranch}} {{age}} {{daeunYear}} {{daeunAge}} {{partner}}
- 4단 구성: 근거 → 해석 → 생활 장면 → 처방
- 금지: 임신·질병·투자수익·합격 단정, 공포, 가짜 경력/적중 수치
