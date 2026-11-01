# 소셜 로그인 설정 (카카오 · 구글 · Apple)

코드는 세 가지 모두 들어가 있습니다. 서버는 **키가 등록된 제공자만** 활성화하고, 키가 없으면 버튼을 눌렀을 때 "준비 중" 안내만 나옵니다.
배포(Cloudflare Workers)에서는 키를 `wrangler secret put` 으로 넣고, 로컬(`node server.js`)에서는 `.env`(`node setup.js`)에 넣습니다.

콜백 주소는 모두 `https://pindaai.bizhelp.kr/api/auth/{provider}/callback` 입니다 (로컬은 `http://localhost:3000/...`).

## 0. 가장 쉬운 방법: GitHub에 키 넣기 (휴대폰 가능)

https://github.com/playskang-svg/pindaai/settings/secrets/actions → **New repository secret** 로 아래 이름 그대로 넣고,
GitHub → Actions → Deploy → **Run workflow** 를 누르면 Cloudflare에 반영되고 배포까지 됩니다. (넣은 키만 반영, 앞뒤 공백 자동 제거)

`KAKAO_REST_API_KEY`, `KAKAO_CLIENT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APPLE_SERVICES_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`

아래 `npx wrangler secret put` 방법도 그대로 쓸 수 있습니다. 둘 다 쓰면 다음 배포 때 GitHub 값으로 덮어씁니다.

## 1. 구글

1. https://console.cloud.google.com → 프로젝트 선택(없으면 새로 만들기)
2. **API 및 서비스 → OAuth 동의 화면**: 외부(External), 앱 이름 "핀다AI", 지원 이메일·개발자 이메일 입력, 범위는 기본(email, profile, openid)만. 게시 상태를 **프로덕션**으로 올려야 아무 구글 계정이나 로그인할 수 있습니다(테스트 상태면 등록한 테스트 사용자만 가능).
3. **사용자 인증 정보 → 사용자 인증 정보 만들기 → OAuth 클라이언트 ID → 웹 애플리케이션**
   - 승인된 자바스크립트 원본: `https://pindaai.bizhelp.kr`
   - 승인된 리디렉션 URI: `https://pindaai.bizhelp.kr/api/auth/google/callback`
   - 로컬 테스트도 하려면 `http://localhost:3000` / `http://localhost:3000/api/auth/google/callback` 추가
4. 발급된 **클라이언트 ID**와 **클라이언트 보안 비밀**을 등록:

```bash
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
```

## 2. Apple

유료 Apple Developer Program 계정(연 99달러)이 필요하고, https 도메인에서만 동작합니다(localhost 불가).

1. https://developer.apple.com/account → **Certificates, Identifiers & Profiles**
2. **Identifiers → + → App IDs → App**: Bundle ID 예 `kr.bizhelp.pindaai`, Capabilities에서 **Sign in with Apple** 체크 → 등록
3. **Identifiers → + → Services IDs**: Identifier 예 `kr.bizhelp.pindaai.web` → 등록 후 열어서 **Sign in with Apple** 체크 → Configure
   - Primary App ID: 위에서 만든 App ID
   - Domains: `pindaai.bizhelp.kr`
   - Return URLs: `https://pindaai.bizhelp.kr/api/auth/apple/callback`
   - 이 Services ID 값이 `APPLE_SERVICES_ID`
4. **Keys → + → Sign in with Apple** 체크 → Configure에서 Primary App ID 선택 → 등록 → **.p8 파일 다운로드**(한 번만 받을 수 있으니 보관). 이때 보이는 Key ID가 `APPLE_KEY_ID`
5. 오른쪽 위 계정 → **Membership details**의 Team ID가 `APPLE_TEAM_ID`
6. 등록:

```bash
npx wrangler secret put APPLE_SERVICES_ID
npx wrangler secret put APPLE_TEAM_ID
npx wrangler secret put APPLE_KEY_ID
# .p8 파일은 내용을 그대로 넣습니다 (여러 줄 그대로 OK)
npx wrangler secret put APPLE_PRIVATE_KEY < AuthKey_XXXXXXXXXX.p8
```

로컬 `.env`에서는 한 줄만 가능하므로 줄바꿈을 `\n`으로 바꿔 넣습니다. 서버가 `\n`을 다시 줄바꿈으로 풀어 읽습니다.

Apple은 **첫 로그인 때만** 이름을 보내고, 이메일은 "이메일 가리기"를 선택하면 `xxx@privaterelay.appleid.com` 형태로 옵니다. 이 서비스는 계정 식별을 Apple `sub`로 하므로 둘 다 없어도 로그인은 됩니다.

## 3. 카카오

https://developers.kakao.com → 내 애플리케이션 → 핀다AI 앱
- **REST API 키** → `KAKAO_REST_API_KEY`
- 카카오 로그인 활성화, Redirect URI: `https://saju.pinda.kr/api/auth/kakao/callback`
- 동의항목: 닉네임(필수), 이메일(선택)
- **클라이언트 시크릿**(콘솔 버전에 따라 `앱 → 플랫폼 키 → REST API 키` 또는 `카카오 로그인 → 보안`에 있음): 활성화 상태가 **사용함**이면
  그 코드를 반드시 `KAKAO_CLIENT_SECRET`으로 등록해야 합니다. 등록하지 않거나 값이 다르면 로그인 후 돌아올 때
  카카오가 `KOE010 Bad client credentials`로 거절해 "카카오 로그인에 실패했어요"가 뜹니다.

## 4. 등록 확인

```bash
npx wrangler secret list          # 이름만 표시됨
npx wrangler deploy               # 코드 변경이 있을 때만 필요. secret만 바꿨다면 재배포 없이 바로 반영
curl -s https://pindaai.bizhelp.kr/api/auth/me | grep -o '"providers":{[^}]*}'
# → {"kakao":true,"google":true,"apple":true} 이면 완료
```

## 흔한 오류

| 증상 | 원인 |
|---|---|
| 구글 `redirect_uri_mismatch` | 콘솔의 리디렉션 URI가 `https://pindaai.bizhelp.kr/api/auth/google/callback` 과 한 글자라도 다름 |
| 구글 "앱이 확인되지 않음" | 동의 화면이 테스트 상태. 프로덕션으로 게시 |
| Apple `invalid_client` | Services ID / Team ID / Key ID / .p8 중 하나가 다른 것이거나, Services ID에 Sign in with Apple이 꺼져 있음 |
| Apple `invalid_request` Return URL | Services ID 설정의 Return URLs에 콜백 주소 누락 |
| "카카오 로그인에 실패했어요" | 카카오 클라이언트 시크릿 미등록·불일치 (KOE010). 위 3번 참고 |
| `/welcome?error=apple_failed` | Worker 로그(`npx wrangler tail`)에 `[apple] 로그인 실패:` 메시지로 상세 원인 표시 |
