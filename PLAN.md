# PLAN.md — O'Reilly Translator 구현 계획

## 요구사항 요약

- LLM 3종 지원 (OpenAI, Claude, Gemini) + 팝업에서 선택/키 관리
- 챕터(긴 HTML) 단위 번역 — HTML 구조 기반으로 청크 분할하여 순차 번역
- 이전 청크의 번역 결과를 다음 청크 프롬프트에 컨텍스트로 포함 (맥락 유지)
- 번역 결과 캐싱 (로컬 저장, 브라우저 종료 후에도 유지)
- 기본 언어 한국어, 드롭다운 변경 가능
- 원문/번역 토글 모드
- 챕터 이동 시 자동 번역 ON/OFF 토글
- 전체 페이지 번역

## O'Reilly 페이지 구조

- URL 패턴: `learning.oreilly.com/library/view/{book-slug}/{isbn}/ch{NN}.html`
- 챕터 하나가 하나의 긴 HTML 문서 (전자책이 아닌 웹 문서 형태)
- 콘텐츠 컨테이너: `#sbo-rt-content`
- SPA 구조 — 챕터 이동 시 전체 페이지 리로드 없이 콘텐츠 교체

---

## Step 1: LLM Provider 추상화 레이어

**목표:** OpenAI, Claude, Gemini를 통합 인터페이스로 호출할 수 있는 구조 만들기

**파일:** `src/lib/llm/`

```
src/lib/llm/
├── types.ts          # 공통 타입 (LLMProvider, TranslateRequest, TranslateResponse)
├── openai.ts         # OpenAI 구현
├── claude.ts         # Claude 구현
├── gemini.ts         # Gemini 구현
└── index.ts          # provider 선택 팩토리
```

**핵심 인터페이스:**
```typescript
interface TranslateRequest {
  text: string;                // 현재 청크 HTML/텍스트
  targetLanguage: string;
  previousContext?: string;    // 이전 청크 번역 결과 (맥락 유지)
}

interface TranslateResponse {
  translatedText: string;
}

interface LLMProvider {
  translate(apiKey: string, request: TranslateRequest): Promise<TranslateResponse>;
}
```

**작업 내용:**
- 공통 타입 정의
- 각 provider별 API 호출 구현
- 번역 프롬프트에 이전 청크 번역 컨텍스트 포함 로직
- 기존 `service-worker.ts`의 OpenAI 직접 호출을 provider 레이어로 교체

---

## Step 2: 번역 캐시 시스템

**목표:** 번역 결과를 로컬에 영구 저장하여 재방문 시 재사용

**파일:** `src/lib/cache.ts`

**캐시 키:** 책 URL path + 챕터 식별자 (예: `cloud-native-go/9781098156411/ch01.html`)

**저장소:** `chrome.storage.local` (최대 ~10MB, 부족 시 IndexedDB 전환 고려)

**작업 내용:**
- 캐시 저장/조회/삭제 유틸 함수
- 캐시 키 생성 로직 (URL 기반)
- service worker에서 번역 전 캐시 확인 → 히트 시 API 호출 스킵

---

## Step 3: 청크 기반 페이지 번역

**목표:** 긴 HTML 문서를 구조 기반으로 청크 분할 → 순차 번역

**파일:** `src/content/content-script.ts`, `src/background/service-worker.ts`

**청크 분할 전략:**
- `#sbo-rt-content` 내부를 `h2` 섹션 단위로 1차 분할
- 섹션이 너무 길면 `h3` 또는 일정 단락 수로 2차 분할
- 코드 블록(`pre`, `code`)은 번역 제외하되 위치 보존 (플레이스홀더 치환 → 번역 → 복원)

**번역 흐름:**
1. `#sbo-rt-content` HTML 파싱 → 청크 배열 생성
2. 청크 1 번역 요청 → 결과 수신
3. 청크 1 번역 결과를 컨텍스트로 포함하여 청크 2 번역 요청 → ...
4. 각 청크 번역 완료 시 즉시 페이지에 반영 (점진적 표시)

**메시지 타입:** `TRANSLATE_CHUNK` (청크 단위 요청)

---

## Step 4: 원문/번역 토글

**목표:** 사용자가 원문과 번역문 사이를 전환할 수 있는 토글 UI

**파일:** `src/content/content-script.ts`

**작업 내용:**
- 원문 HTML을 저장해두고 번역문으로 교체
- 플로팅 토글 버튼 (기존 번역 버튼 옆에 배치)
- 토글 상태: 원문 보기 ↔ 번역 보기
- 번역이 아직 안 된 상태에서는 토글 비활성화

---

## Step 5: 자동 번역 (챕터 이동 감지)

**목표:** O'Reilly 챕터 이동 시 자동으로 번역 실행

**파일:** `src/content/content-script.ts`

**챕터 이동 감지:**
- SPA 구조이므로 `MutationObserver`로 `#sbo-rt-content` 변경 감지
- 또는 URL 변경 감지 (`popstate`, `pushState` 인터셉트)

**작업 내용:**
- 챕터 변경 감지 로직
- 자동 번역 ON/OFF 설정을 `chrome.storage.local`에 저장
- 설정 변경 시 content script에 반영 (`chrome.storage.onChanged` 리스너)
- 자동 번역 활성화 시: 챕터 이동 감지 → 캐시 확인 → 없으면 번역 요청

---

## Step 6: Popup UI 개편

**목표:** 새로운 설정 항목들을 반영한 팝업 UI

**파일:** `src/routes/popup.html/+page.svelte`

**UI 구성:**
1. **LLM Provider 선택** — 드롭다운 (OpenAI / Claude / Gemini)
2. **API Key 입력** — 선택된 provider에 맞는 키 입력 필드
3. **대상 언어 선택** — 드롭다운 (한국어 기본, 주요 언어 목록)
4. **자동 번역 토글** — ON/OFF 스위치
5. **캐시 관리** — 캐시 크기 표시, 캐시 초기화 버튼

**작업 내용:**
- 기존 단순 UI를 섹션별로 구조화
- 각 provider별 API 키 독립 저장
- 설정 변경 즉시 저장 (Save 버튼 없이 자동 저장도 고려)

---

## Step 7: manifest.json 업데이트

**파일:** `scripts/generate-manifest.ts`

**작업 내용:**
- `host_permissions`에 Claude API, Gemini API 도메인 추가
  - `*://api.anthropic.com/*`
  - `*://generativelanguage.googleapis.com/*`
- 필요시 `storage` unlimited 권한 확인

---

## Step 8: Playwright E2E 테스트

**목표:** 빌드된 extension을 실제 브라우저에 로드하여 전체 플로우 E2E 테스트

**파일:** `tests/e2e/`

```
tests/e2e/
├── fixtures/
│   └── extension.ts       # extension 로드된 browser context fixture
├── helpers/
│   └── oreilly-login.ts   # O'Reilly 로그인 헬퍼
├── popup.spec.ts           # 팝업 UI 테스트
├── translate.spec.ts       # 번역 기능 테스트
└── auto-translate.spec.ts  # 자동 번역 테스트
```

**환경 설정:**
- O'Reilly 로그인: 이메일/비밀번호 (`.env`에서 읽기)
- LLM API 키: `.env`에서 읽기 (실제 API 호출)
- 테스트 대상 URL: `https://learning.oreilly.com/library/view/cloud-native-go/9781098156411/ch01.html`

**테스트 시나리오:**

### 8-1. 팝업 UI (`popup.spec.ts`)
- LLM provider 드롭다운 선택 (OpenAI → Claude → Gemini)
- 각 provider별 API 키 입력 및 저장 확인
- 대상 언어 드롭다운 선택
- 자동 번역 토글 ON/OFF
- 캐시 초기화 버튼 동작

### 8-2. 번역 기능 (`translate.spec.ts`)
- OpenAI로 ch01 번역 실행 → 번역 결과 표시 확인
- Claude로 번역 실행 → 결과 확인
- Gemini로 번역 실행 → 결과 확인
- 원문/번역 토글 동작 확인
- 번역 중 로딩 상태 표시 확인
- 재방문 시 캐시에서 로드 확인 (API 호출 없이 즉시 표시)

### 8-3. 자동 번역 (`auto-translate.spec.ts`)
- 자동 번역 ON → ch01에서 ch02로 이동 → 자동 번역 실행 확인
- 자동 번역 OFF → 이동 → 번역 안 됨 확인

**실행 명령어:**
```bash
# extension 빌드 후 전체 테스트
npm run build && npx playwright test

# 특정 테스트만
npx playwright test tests/e2e/translate.spec.ts

# headed 모드 (브라우저 보면서)
npx playwright test --headed
```

---

## 구현 순서

```
Step 1 (LLM 추상화) + Step 7 (manifest) — 동시 진행
     ↓
Step 2 (캐시)
     ↓
Step 3 (청크 기반 번역)
     ↓
Step 4 (원문/번역 토글)
     ↓
Step 5 (자동 번역)
     ↓
Step 6 (Popup UI)
     ↓
Step 8 (E2E 테스트) — 각 Step 완료 시 해당 테스트도 함께 작성 가능
```
