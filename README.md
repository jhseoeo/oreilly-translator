# O'Reilly Translator

O'Reilly 전자책 페이지를 실시간 스트리밍으로 번역하는 Chrome 확장 프로그램.

Gemini API를 사용하여 `learning.oreilly.com` 책 페이지의 본문을 원하는 언어로 번역합니다. 번역 중 텍스트가 실시간으로 표시되며, 핵심 기술 용어는 원문을 괄호에 병기합니다.

## Features

- **실시간 스트리밍 번역** — Gemini SSE 스트리밍으로 번역 텍스트가 즉시 표시
- **핵심 용어 원문 병기** — 기술 키워드는 `의존성 주입(dependency injection)` 형태로 번역
- **번역 캐시** — 이미 번역한 페이지는 재방문 시 즉시 로드
- **자동 번역** — 챕터 이동 시 자동으로 번역 실행 (설정에서 활성화)
- **원문/번역 토글** — 버튼 클릭으로 원문과 번역문 전환
- **코드 블록 보존** — `<pre>`, `<code>` 등 코드 영역은 번역하지 않고 원본 유지

## Getting Started

### Prerequisites

- Node.js 18+
- [Gemini API Key](https://aistudio.google.com/apikey)

### Installation

```bash
npm install
npm run build
```

### Chrome에 로드

1. Chrome에서 `chrome://extensions` 접속
2. 우측 상단 **개발자 모드** 켜기
3. **압축해제된 확장 프로그램을 로드합니다** 클릭 → `build` 폴더 선택
4. 확장 프로그램 팝업에서 **Gemini API Key** 입력 후 Save

`learning.oreilly.com` 책 페이지에서 우하단 **Translate** 버튼이 나타납니다.

## Tech Stack

- **Framework**: SvelteKit 2 + Svelte 5
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS 4
- **Bundler**: Vite 7 + ESBuild
- **LLM**: Gemini 2.5 Flash (SSE Streaming)
- **Testing**: Playwright (E2E)
- **Extension**: Chrome Manifest V3

## Project Structure

```
src/
├── routes/popup.html/      # 확장 프로그램 팝업 UI (SvelteKit)
├── background/
│   └── service-worker.ts   # 번역 캐시 관리
├── content/
│   └── content-script.ts   # 페이지 번역 + 스트리밍 UI
└── lib/
    ├── llm/
    │   ├── gemini.ts       # Gemini API (batch + streaming)
    │   ├── prompt.ts       # 번역 프롬프트
    │   └── types.ts        # LLMProvider 인터페이스
    ├── chunker.ts          # HTML 청킹 + 코드 블록 보존
    └── cache.ts            # chrome.storage 기반 캐시
```

## E2E Tests

테스트에는 O'Reilly 로그인 세션이 필요합니다.

```bash
# 1. .env 설정
cp .env.example .env
# .env에 OREILLY_EMAIL, OREILLY_PASSWORD, GEMINI_API_KEY 입력

# 2. 로그인 세션 생성
npm run test:login

# 3. 테스트 실행
npm run test
```

## License

MIT
