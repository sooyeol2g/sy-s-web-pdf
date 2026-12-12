# sy-s-web-pdf 배포 계획서

> Claude Code에서 이 문서를 위에서부터 순서대로 실행한다.
> 각 Phase가 끝날 때마다 결과를 SY에게 짧게 보고하고, **[확인 필요]** 표시가 있는 단계는 SY의 답을 받은 뒤 진행한다.

---

## 0. 개요

| 항목      | 내용                                                                              |
| --------- | --------------------------------------------------------------------------------- |
| 목표      | iLovePDF 같은 PDF 도구를 직접 개발하지 않고 오픈소스 **BentoPDF**를 가져와 배포   |
| 원본      | https://github.com/alam00000/bentopdf (Vite + TypeScript, 정적 사이트)            |
| 도메인    | `pdf.sooyeol2g.com`                                                               |
| 호스팅    | Vercel (Framework Preset: **Vite**)                                               |
| DNS       | Cloudflare, **회색 구름(DNS only)**                                               |
| 처리 방식 | 100% 브라우저 처리. 파일이 서버로 올라가지 않으므로 Supabase나 백엔드는 쓰지 않음 |

### 1차로 꼭 동작해야 하는 기능

- 합치기, 나누기, 페이지 정리(삭제, 순서 변경, 회전)
- 압축, 워터마크, 페이지 번호
- 보안: 비밀번호 걸기, 비밀번호 풀기

### 기본 원칙

- **원본 소스 코드는 고치지 않는다.** 사용자화는 환경 변수, `public/` 자산, `vercel.json` 같은 설정으로만 한다. 이렇게 해야 원본 업데이트를 충돌 없이 받을 수 있다.
- **예외 (디자인):** SY Lee Design System 을 입히려고 아래만 추가·수정했다. 나머지 원본 파일은 그대로다.
  - `src/css/styles.css`: `@import './sy-theme.css';` 한 줄 추가 (원본 수정은 이것뿐)
  - `src/css/sy-theme.css`, `src/css/sy-fonts.css`: 색·서체·모서리·버튼·인풋·홈 카드 등 덮어쓰기
  - `scripts/sy-recolor.mjs`: 빌드 결과물(`dist/`)의 CSS와 화면 테마용 JS에 박힌 원본 색을 SY 색으로 치환하고, 내장 PDF 뷰어를 다크로 고정
  - `vercel.json` buildCommand: `npm run build && node scripts/sy-recolor.mjs && node scripts/sy-html.mjs && SY_SCAN_CARD=on node scripts/sy-scan-card.mjs`
  - `public/fonts/`: Manrope, Instrument Serif, IBM Plex Mono, Noto Serif KR (모두 OFL)
  - `scripts/sy-html.mjs`: 빌드 후 HTML 손질
    - 원본 버그 수정: "도구 목록으로 돌아가기" 버튼이 언어와 상관없이 `/`(영어)로 보내던 것을, `/ko/...` 페이지에서는 `/ko`로 보낸다 (`public/sy/locale-back.js`를 버튼이 있는 페이지에 붙임)
    - `<head>` 브랜드 정리: 제목·공유 미리보기(og/twitter)의 "BentoPDF" → "SY PDF", 미리보기 이미지 → `public/images/sy-og.png`, 아이패드 홈 화면 이름(apple-mobile-web-app-title) → "SY PDF", theme-color `#0a0a0d`
  - `public/site.webmanifest`: 앱 이름 "SY PDF", 색 `#0a0a0d` (홈 화면에 추가했을 때)
  - `scripts/sy-scan-card.mjs`: 빌드 결과물 홈 화면(`#tool-grid` 바로 앞)에 "📷 스캔하기" 카드를 넣는다 → `scan.sooyeol2g.com` (별도 레포 `sy-s-web-scan`). 환경변수 `SY_SCAN_CARD` = `soon`(스크립트 기본값, "준비 중" 표시·링크 없음) / `on`(링크) / `off`(숨김). 지금은 `vercel.json` buildCommand 안에 `SY_SCAN_CARD=on` 으로 적어 둠 (Vercel 대시보드 환경변수 아님). 카드 스타일은 `sy-theme.css` 맨 아래쪽
  - 로컬에서 실제 모습을 보려면 `npm run build && node scripts/sy-recolor.mjs && node scripts/sy-html.mjs && SY_SCAN_CARD=on node scripts/sy-scan-card.mjs` 후 `npm run preview`
- `vercel.json` redirects 맨 위: 원본의 개인정보처리방침·이용약관 페이지(`/privacy`, `/terms`, 언어별 `/:locale/privacy` 등과 `.html` 주소)를 SY 약관(`https://sooyeol2g.com/privacy`, `/terms`)으로 보낸다(307). 원본 `privacy.html`, `terms.html` 파일은 그대로 둔다
- SY 전용 문서는 루트의 `SY_PLAN.md`(이 파일)에만 둔다. 원본에 있는 README, CLAUDE.md, AGENTS.md 등은 덮어쓰지 않는다.
- 비밀값은 필요하지 않다. 혹시 필요해지면 `read -s` 방식으로 입력받고, 채팅에 붙여 넣지 말라고 안내한다.

---

## 1. ⚠️ 라이선스: [확인 필요]

BentoPDF는 **AGPL-3.0**(또는 $79 상용 라이선스)이다. 수정한 버전을 웹으로 서비스하면, 사용자에게 그 소스를 공개해야 한다.

- 현재 이 레포는 **private**이다.
- 권장안: 배포 전에 레포를 **public**으로 바꾼다.
  - 명령: `gh repo edit sooyeol2g/sy-s-web-pdf --visibility public --accept-visibility-change-consequences`
- 대안: private를 유지하려면 상용 라이선스를 구매해야 한다.
- **레포 공개 범위 변경은 SY가 승인한 뒤에만 실행한다.**

---

## Phase 1: 사전 확인

```bash
node -v          # v18 이상
npm -v
gh auth status
vercel whoami    # 없으면: npm i -g vercel && vercel login
git -C . remote -v
```

- 하나라도 실패하면 SY에게 알리고 멈춘다.

---

## Phase 2: 원본(upstream) 가져오기

현재 레포에는 `Initial commit`(README.md 하나)만 있다. 원본을 **merge**해서 가져온다. force push는 하지 않는다.

```bash
git checkout main
git pull origin main
git remote add upstream https://github.com/alam00000/bentopdf.git
git fetch upstream --depth=1   # 실패하면 depth 없이 다시 시도
git merge upstream/main --allow-unrelated-histories -X theirs \
  -m "chore: import BentoPDF upstream"
```

- `README.md`가 add/add 충돌이 나면 **원본 README**를 남긴다(`-X theirs`).
- `SY_PLAN.md`가 남아 있는지 확인한다.
- 확인 명령: `ls vercel.json package.json .env.production` → 세 파일 모두 있어야 한다.
- 원본의 기본 브랜치 이름이 `main`이 아니면 `git remote show upstream`으로 확인한 뒤 그 이름을 쓴다.

---

## Phase 3: 로컬 빌드 확인

```bash
npm ci || npm install
SIMPLE_MODE=true npm run build
npm run preview   # http://localhost:4173
```

- 빌드 에러가 나면 원본 소스를 고치지 말고, 에러 내용을 SY에게 보고한다.
- 언어 확인: 원본 locale 폴더에 한국어(`ko`)가 있는지 확인한다.
  - 예: `find . -path ./node_modules -prune -o -iname '*ko*' -print | grep -i locale`
  - 있으면 Phase 4에서 `VITE_DEFAULT_LANGUAGE=ko`를 추가한다.
  - 없으면 추가하지 않고, SY에게 "한국어 미지원"이라고 보고한다.

---

## Phase 4: Vercel 프로젝트 설정

```bash
vercel link --yes --project sy-s-web-pdf
printf 'true' | vercel env add SIMPLE_MODE production
printf 'https://pdf.sooyeol2g.com' | vercel env add SITE_URL production
# Phase 3에서 ko가 확인된 경우에만:
# printf 'ko' | vercel env add VITE_DEFAULT_LANGUAGE production
vercel git connect
```

- 검색 노출이 필요 없는 개인 도구이므로 `ALLOW_INDEXING`은 설정하지 않는다.
- Framework Preset이 Vite로 잡혔는지 확인한다. 대시보드나 `vercel project inspect sy-s-web-pdf`에서 볼 수 있다.

### 선택 사항: [확인 필요]

- 브랜딩: `VITE_BRAND_NAME`(예: `SY PDF`), `VITE_BRAND_LOGO`, `VITE_FOOTER_TEXT`
- 홈 화면/PWA 아이콘: SY 아이콘 스타일로 교체 (어두운 단색 배경 `#0a0a0d` 가운데에 플랫 이모지 그래픽 하나, 예: 📄). `public/` 안의 아이콘 파일만 교체하고 파일 이름은 그대로 둔다.
- 하고 싶은지 SY에게 물어본 뒤 진행한다. 1차 배포에는 필요 없다.

---

## Phase 5: 배포 + 도메인

```bash
git push origin main      # git connect가 돼 있으면 자동 배포됨
vercel --prod             # 자동 배포가 안 되면 수동으로 실행
vercel domains add pdf.sooyeol2g.com sy-s-web-pdf
```

- `vercel domains add` 출력이나 대시보드에 나오는 **CNAME 값**을 SY에게 알려준다.
- **SY가 직접 할 일 (Cloudflare):** `pdf` CNAME 레코드를 추가하고, 값은 Vercel이 알려준 것으로 넣는다. 프록시는 **DNS only(회색 구름)** 으로 한다.

---

## Phase 6: 검증 체크리스트

### 헤더

```bash
curl -sI https://pdf.sooyeol2g.com | grep -iE 'cross-origin|content-security'
```

- `vercel.json`에 정의된 COOP/COEP/CSP 헤더가 실제 응답에 나오는지 확인한다.
- 일부 WASM 기능은 cross-origin isolation이 필요하다.

### 기능 (실제 PDF로 하나씩 테스트)

- [ ] 합치기 (2개 이상 PDF)
- [ ] 나누기
- [ ] 페이지 삭제, 순서 변경, 회전
- [ ] 압축 (WASM을 jsDelivr CDN에서 처음 받아오므로 첫 실행이 느릴 수 있음)
- [ ] 워터마크
- [ ] 페이지 번호
- [ ] 비밀번호 걸기, 풀기
- [ ] 한글 텍스트가 들어간 PDF에서 워터마크나 페이지 번호가 깨지지 않는지 확인

- 실패한 항목은 브라우저 콘솔 에러와 함께 SY에게 보고한다.
- CSP나 CDN 차단이 원인이면 `vercel.json` 헤더만 조정한다.

---

## Phase 7: 유지보수 (원본 업데이트 받기)

```bash
git fetch upstream
git merge upstream/main -m "chore: sync upstream"
npm ci && SIMPLE_MODE=true npm run build && node scripts/sy-recolor.mjs && node scripts/sy-html.mjs   # 로컬 확인
git push origin main
```

- 원본 소스를 고치지 않았으므로 보통 충돌이 나지 않는다.
- 충돌이 나면 원본 쪽을 우선하고, SY 설정 파일만 다시 적용한다.
- `src/css/styles.css`가 충돌하면 원본 버전을 받은 뒤 `@import 'tailwindcss';` 바로 아래에 `@import './sy-theme.css';` 한 줄을 다시 넣는다.
- 원본이 CSS 색 구조(Tailwind gray/indigo 변수, `landing.css`의 `--lp-*` 변수)를 바꾸면 `sy-theme.css`가 일부 안 먹을 수 있다. 업데이트 후 홈과 도구 페이지를 눈으로 확인한다.

---

## 나중에 고려할 것 (1차 범위 밖)

- 다른 SY 사이트(archive 등)에 있는 PDF를 버튼 하나로 이 사이트에서 바로 열기 (hwpx 사이트와 같은 방식)
- WASM 파일을 jsDelivr 대신 같은 도메인에서 직접 호스팅하기. 원본 README의 self-hosting 섹션과 `VITE_WASM_*_URL`, 같은 출처(same-origin) 요구사항을 참고한다.
- Word/PPT 변환 (LibreOffice WASM, 용량이 큼)
