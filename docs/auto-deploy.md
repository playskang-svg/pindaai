# 자동 배포 (GitHub Actions → Cloudflare Workers)

`main` 브랜치에 커밋이 올라가면(PR 머지 포함) `.github/workflows/deploy.yml` 이 자동으로
1) 코드 구문 검사 → 2) D1 스키마 반영(`schema.sql`, IF NOT EXISTS라 데이터 안전) → 3) `wrangler deploy` → 4) saju.pinda.kr 응답 확인
을 실행합니다. 진행 상황은 GitHub 저장소의 **Actions** 탭에서 봅니다.

PC에서 `npx wrangler deploy` 로 직접 배포하는 기존 방식도 그대로 쓸 수 있습니다.

## 처음 한 번만: 시크릿 2개 등록

### 1. Cloudflare API 토큰 만들기
1. https://dash.cloudflare.com/profile/api-tokens → **Create Token**
2. **Edit Cloudflare Workers** 템플릿 → Use template
3. Permissions에 한 줄 추가: **Account · D1 · Edit**
4. Account Resources: 본인 계정 / Zone Resources: **All zones** (saju.pinda.kr, bizhelp.kr 라우트를 배포하므로)
5. Continue → Create Token → 표시된 토큰 복사 (다시 볼 수 없음)

### 2. Account ID 확인
Cloudflare 대시보드 → **Workers & Pages** 화면 오른쪽 **Account ID** 복사

### 3. GitHub에 등록
https://github.com/playskang-svg/pindaai/settings/secrets/actions → **New repository secret**
- Name `CLOUDFLARE_API_TOKEN` / Secret: 1번 토큰
- Name `CLOUDFLARE_ACCOUNT_ID` / Secret: 2번 ID

### 4. 첫 배포
GitHub → **Actions** → **Deploy** → **Run workflow** (main) 를 누르면 지금 main 상태가 바로 배포됩니다.
이후로는 main에 머지할 때마다 자동입니다.

## 실패했을 때
| 로그 메시지 | 원인 / 조치 |
|---|---|
| `시크릿 ... 가 없어 배포하지 않았습니다` | 위 3번 등록 안 됨 |
| `Authentication error [code: 10000]` | 토큰 권한 부족. 템플릿 권한 + D1 Edit, Zone Resources All zones 확인 |
| D1 단계에서 권한 오류 | 토큰에 Account · D1 · Edit 누락 |
| 커스텀 도메인(saju.pinda.kr) 관련 오류 | 토큰에 Zone · DNS · Edit 추가 |
| `배포 후 ... 정상 응답하지 않습니다` | 배포는 됐지만 사이트 오류. Cloudflare 대시보드 → Workers → pindaai → Logs 확인, 필요시 Deployments에서 이전 버전으로 Rollback |

Worker 비밀값(ANTHROPIC_API_KEY, 카카오·구글·Apple 키 등)은 Cloudflare에 이미 저장돼 있어 배포 시 그대로 유지됩니다. GitHub에는 위 2개만 넣으면 됩니다.
