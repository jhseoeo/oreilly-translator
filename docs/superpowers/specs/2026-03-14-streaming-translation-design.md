# Streaming Translation Design

## Overview

Replace the current batch translation flow with token-level streaming using Gemini's `streamGenerateContent` API. Tokens appear in real-time on the page as they're generated, giving users immediate feedback instead of waiting for entire chunks to complete.

## Architecture

### Communication: chrome.runtime.connect (Port)

Content script opens a single persistent Port for the entire translation session. Chunks are sent sequentially — each `TRANSLATE_CHUNK` is sent only after the previous chunk's `done` is received. The Port is disconnected after the final chunk completes.

```
Content Script                    Service Worker                   Gemini API
     |                                 |                               |
     |-- port.connect('translate') --> |                               |
     |-- port.postMessage(chunk) ----> |                               |
     |                                 |-- fetch(streamGenerateContent) -->|
     |                                 |<--- SSE token stream ----------|
     |<-- port.postMessage({delta}) -- |  (per token)                   |
     |<-- port.postMessage({done}) --- |  (chunk complete)              |
     |-- port.postMessage(nextChunk)-> |  (next chunk)                  |
     |   ...repeat...                  |                                |
     |-- port.disconnect() ---------->|  (all done)                     |
```

Non-streaming operations (cache get/set/clear/stats) remain on `chrome.runtime.sendMessage`.

### Message Types (Port)

**Content Script → Service Worker:**
```typescript
{ type: 'TRANSLATE_CHUNK', text: string, previousContext?: string }
```

**Service Worker → Content Script:**
```typescript
{ type: 'DELTA', text: string }       // incremental token
{ type: 'DONE', fullText: string }    // chunk translation complete
{ type: 'ERROR', message: string }    // error occurred
```

All message types use SCREAMING_SNAKE_CASE for consistency.

## Components

### 1. gemini.ts — `translateStream` method

- Endpoint: `streamGenerateContent?alt=sse`
- Uses `fetch` + `ReadableStream` reader to process SSE events
- Calls `onDelta(text)` callback per token
- Returns `TranslateResponse` with full accumulated text on completion

```typescript
interface LLMProvider {
  translate(apiKey: string, request: TranslateRequest): Promise<TranslateResponse>;
  translateStream(
    apiKey: string,
    request: TranslateRequest,
    onDelta: (text: string) => void
  ): Promise<TranslateResponse>;
}
```

Currently only Gemini exists as a provider. The `translateStream` method is added to the interface for consistency, but only `GeminiProvider` implements it.

**SSE parsing rules:**
- Only process lines starting with `data: ` — ignore blank lines and other SSE fields
- Extract `candidates[0].content.parts[0].text` from each JSON payload
- Stream ends when the reader signals `done: true`
- If the initial `fetch` returns non-2xx (e.g., 429, 403), parse the JSON error body and throw before entering the stream reader loop

**Error handling in `translateStream`:**
- HTTP error (non-2xx response): parse error JSON, throw `Error` with message — service worker catches and sends `ERROR`
- Mid-stream network failure: reader throws, caught the same way
- The caller (service worker) is responsible for forwarding errors to the Port

### 2. service-worker.ts — Port handler

- Add `chrome.runtime.onConnect` listener for port name `'translate'`
- On `TRANSLATE_CHUNK` message: read settings, call `provider.translateStream()`
- Forward each delta via `port.postMessage({ type: 'DELTA', text })`
- On completion: `port.postMessage({ type: 'DONE', fullText })`
- On error: `port.postMessage({ type: 'ERROR', message })`
- Remove `TRANSLATE_CHUNK` from existing `onMessage` handler
- On `port.onDisconnect`: cancel the stream reader if still active (e.g., user navigated away)

### 3. content-script.ts — Real-time DOM update

**Per-chunk streaming flow:**
1. Call `replaceCodeBlocks(chunk.html)` — store `codeMap` in a local variable scoped to the current chunk iteration (the for-loop body). Since chunks are processed sequentially (next chunk only starts after `done`), there is no concurrent access to `codeMap`.
2. Replace chunk's original elements with a placeholder `<div>`
3. On each `DELTA`: append to accumulated text string, update placeholder via `innerText` (plain text during streaming to avoid broken HTML tags mid-stream)
4. On `DONE`: run `restoreCodeBlocks(fullText, codeMap)`, replace placeholder content with final HTML via `innerHTML`
5. Update `previousContext = fullText.slice(-500)` for next chunk
6. Proceed to next chunk

**Known tradeoff:** During streaming, the chunk displays as flat plain text without headings, paragraphs, or code block formatting. This collapses visual structure temporarily but avoids broken/flickering HTML from incomplete tags. Structure is fully restored on `DONE`.

**Cache behavior:**
- Cache hit → instant DOM replacement, no streaming (existing logic unchanged)
- Cache save happens after ALL chunks have completed. The existing `onTranslateClick` flow captures `container.innerHTML` after `translatePage()` resolves, then saves to cache via `SET_CACHED_TRANSLATION`. This works because `translatePage()` is an async function that only resolves after the last chunk's `DONE` has been processed and the DOM is fully updated.

**Port lifecycle in `translatePage`:**
```typescript
async function translatePage(container: Element) {
  const port = chrome.runtime.connect({ name: 'translate' });
  const chunks = splitIntoChunks(container);

  for (const chunk of chunks) {
    const { cleaned, codeMap } = replaceCodeBlocks(chunk.html);
    // replace original elements with placeholder
    // send TRANSLATE_CHUNK via port
    // await DONE (collect deltas, update innerText)
    // restoreCodeBlocks with codeMap, apply innerHTML
  }

  port.disconnect();
}
```

## Error Handling

- **HTTP error (non-2xx)**: service worker parses error JSON and sends `{type: 'ERROR'}`. Content script restores original HTML for that chunk and continues to next chunk.
- **Mid-stream network failure**: reader throws in service worker, same error path.
- **Port disconnect (page navigation)**: service worker's `onDisconnect` handler cancels the active stream reader. Content script context is destroyed by navigation, so no cleanup needed on that side.
- **Partial failure**: failed chunks keep original content, successful chunks show translation. Overall translation still saves to cache with whatever succeeded.

## Testing

Existing E2E tests validate end results (Korean text present, toggle works, cache works). These don't depend on streaming internals and should pass without changes. The `translateAndWait` helper waits for the toggle button to appear, which happens after all streaming completes.
