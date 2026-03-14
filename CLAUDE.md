# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

O'Reilly Translator is a Chrome Extension (Manifest V3) that translates book content on `learning.oreilly.com` using Gemini API with SSE streaming. Built with SvelteKit + TypeScript + Tailwind CSS v4, using `@sveltejs/adapter-static` for static output.

O'Reilly 챕터는 하나의 긴 HTML 문서 구조. `#sbo-rt-content` 안에 전체 챕터 콘텐츠가 들어있으며, h2 섹션 등 HTML 구조 단위로 청크를 분할하여 순차 번역한다. 이전 청크의 번역 결과를 다음 청크 프롬프트에 컨텍스트로 포함하여 맥락을 유지한다.

## Commands

- `npm run build` — Full extension build (SvelteKit build → remove inline scripts for CSP → generate manifest.json → bundle TS scripts with esbuild). Output goes to `build/`.
- `npm run dev` — Dev server for popup UI only (does not produce a loadable extension).
- `npm run check` — TypeScript type checking via svelte-check.
- `npm run lint` — Prettier + ESLint check.
- `npm run format` — Auto-format with Prettier.

To test the extension manually: `npm run build`, then load `build/` as unpacked extension in `chrome://extensions/`.

### Testing (Playwright E2E)

- `npm run test` — 빌드 후 전체 테스트 실행
- `npm run test:smoke` — 빌드 후 smoke 테스트만
- `npx playwright test smoke` — 빌드 없이 테스트만 (이미 빌드된 상태)
- `npx playwright test tests/e2e/translate.spec.ts` — 특정 파일만
- `npx playwright test --headed` — 브라우저 보면서 실행 (기본값이 headed)

테스트에 필요한 환경변수는 `.env`에 설정 (`.env.example` 참고).

## Architecture

### Three runtime contexts

1. **Popup UI** (`src/routes/popup.html/+page.svelte`) — SvelteKit route rendered as the extension popup. Manages user settings (LLM 선택, API 키, 대상 언어, 자동 번역 토글 등) stored in `chrome.storage.local`.

2. **Content Script** (`src/content/content-script.ts`) — Injected into `learning.oreilly.com/library/view/*` pages. O'Reilly는 전자책 구조로 페이지 단위 콘텐츠를 `#sbo-rt-content`에 렌더링함. 페이지 단위로 전체 번역하며, 원문/번역 토글 및 자동 번역 기능 제공.

3. **Background Service Worker** (`src/background/service-worker.ts`) — 번역 캐시 관리만 담당 (get/set/clear/stats). 번역 API 호출은 content script에서 직접 수행.

### Build pipeline (`npm run build`)

4-step pipeline chained in the `build` script:
1. `vite build` — Builds SvelteKit popup UI to `build/` via adapter-static
2. `scripts/remove-inline-scripts.mjs` — Extracts inline `<script>` from HTML to separate .js files (Chrome Extension CSP compliance)
3. `scripts/generate-manifest.ts` — Writes `build/manifest.json` with permissions, content_scripts config, etc.
4. `scripts/bundle.mjs` — Uses esbuild to bundle `content-script.ts` and `service-worker.ts` as IIFE to `build/`

### Translation flow

Content script calls Gemini streaming API directly (bypasses service worker to avoid MV3 lifecycle issues). Service worker handles cache operations only via `chrome.runtime.sendMessage`.

### SvelteKit configuration

- SSR disabled, prerender enabled (`src/routes/+layout.js`)
- Only `/popup.html` route is prerendered
- `appDir` set to `app` (not default `_app`)
- Svelte 5 with runes-mode reactivity

## Key conventions

- Extension manifest is generated programmatically in `scripts/generate-manifest.ts`, not hand-written
- Content script and service worker are bundled separately via esbuild (not Vite), targeting Chrome 100+
- Settings are stored in `chrome.storage.local`
- 번역 캐시는 `chrome.storage.local`에 영구 저장 (브라우저 종료 후에도 유지)
- HTML 구조 기반 청크 분할 (h2 섹션 단위) → 이전 청크 번역 결과를 컨텍스트로 포함
- 기본 번역 언어: 한국어
- E2E 테스트: Playwright로 실제 extension 로드 + 실제 LLM API 호출
  - 테스트 URL: `https://learning.oreilly.com/library/view/cloud-native-go/9781098156411/ch01.html`
  - O'Reilly 로그인 및 API 키는 `.env`에서 관리

## LLM

Gemini 2.5 Flash only. Content script calls `streamGenerateContent?alt=sse` directly. API key is set in the popup.

## E2E Testing Gotchas

- `tests/e2e/.auth/user-data` 디렉토리는 O'Reilly 로그인 세션 보존 — 삭제 시 재로그인 필요하며 Akamai 봇 탐지에 걸릴 수 있음
- `setup-login.ts`와 `fixtures/extension.ts`는 동일한 브라우저 설정을 사용해야 함 (기본 Playwright Chromium, `channel: 'chrome'` 사용 금지)
- `channel: 'chrome'`은 `context.serviceWorkers()` 감지를 깨뜨림
- `chrome.runtime.reload()`를 테스트 fixture에서 절대 호출하지 말 것 — persistent context가 영구 손상됨
