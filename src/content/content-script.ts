import { splitIntoChunks, replaceCodeBlocks, restoreCodeBlocks } from '../lib/chunker';
import { GeminiProvider } from '../lib/llm/gemini';

let originalHtml: string | null = null;
let translatedHtml: string | null = null;
let isShowingTranslation = false;
let isTranslating = false;
let autoTranslateEnabled = false;
let currentUrl = location.href;
let observer: MutationObserver | null = null;

function getContainer(): Element | null {
	return document.querySelector('#sbo-rt-content');
}

/**
 * innerHTML 사용에 대한 보안 참고:
 * - 번역 결과는 LLM API에서 반환된 텍스트이며, 원본 O'Reilly 페이지 HTML을 기반으로 합니다.
 * - Content script는 O'Reilly 도메인에서만 실행되므로 (manifest content_scripts.matches),
 *   외부 사용자 입력이 아닌 제한된 컨텍스트에서 사용됩니다.
 * - 추후 DOMPurify 도입을 고려할 수 있습니다.
 */

function createFloatingUI() {
	// 이미 있으면 제거
	document.getElementById('oreilly-translator-ui')?.remove();

	const wrapper = document.createElement('div');
	wrapper.id = 'oreilly-translator-ui';
	wrapper.style.cssText =
		'position:fixed;bottom:20px;right:20px;z-index:9999;display:flex;gap:8px;';

	// 번역 버튼
	const translateBtn = document.createElement('button');
	translateBtn.id = 'oreilly-translate-btn';
	translateBtn.innerText = 'Translate';
	translateBtn.style.cssText =
		'padding:12px 20px;background:#ea580c;color:#fff;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:14px;box-shadow:0 4px 6px rgba(0,0,0,0.1);transition:all 0.2s;';
	translateBtn.addEventListener('mouseenter', () => (translateBtn.style.background = '#c2410c'));
	translateBtn.addEventListener('mouseleave', () => (translateBtn.style.background = '#ea580c'));
	translateBtn.addEventListener('click', onTranslateClick);

	// 토글 버튼 (번역 후에만 표시)
	const toggleBtn = document.createElement('button');
	toggleBtn.id = 'oreilly-toggle-btn';
	toggleBtn.innerText = 'Original';
	toggleBtn.style.cssText =
		'padding:12px 20px;background:#0369a1;color:#fff;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:14px;box-shadow:0 4px 6px rgba(0,0,0,0.1);transition:all 0.2s;display:none;';
	toggleBtn.addEventListener('mouseenter', () => (toggleBtn.style.background = '#075985'));
	toggleBtn.addEventListener('mouseleave', () => (toggleBtn.style.background = '#0369a1'));
	toggleBtn.addEventListener('click', onToggleClick);

	wrapper.appendChild(translateBtn);
	wrapper.appendChild(toggleBtn);
	document.body.appendChild(wrapper);
}

async function onTranslateClick() {
	if (isTranslating) return;

	const container = getContainer();
	if (!container) {
		console.error("[O'Reilly Translator] #sbo-rt-content not found");
		return;
	}

	const translateBtn = document.getElementById('oreilly-translate-btn') as HTMLButtonElement;
	const toggleBtn = document.getElementById('oreilly-toggle-btn') as HTMLButtonElement;

	// 캐시 확인
	const cached = await chrome.runtime.sendMessage({
		type: 'GET_CACHED_TRANSLATION',
		url: location.href
	});

	if (cached?.html) {
		originalHtml = container.innerHTML;
		translatedHtml = cached.html as string;
		applyHtmlToContainer(container, translatedHtml);
		isShowingTranslation = true;
		translateBtn.innerText = 'Translate';
		toggleBtn.style.display = 'block';
		toggleBtn.innerText = 'Original';
		console.log("[O'Reilly Translator] Loaded from cache");
		return;
	}

	isTranslating = true;
	translateBtn.innerText = 'Translating...';
	translateBtn.style.cursor = 'wait';

	originalHtml = container.innerHTML;

	try {
		const errors = await translatePage(container);

		if (errors.length > 0) {
			console.error("[O'Reilly Translator] Chunk errors:", errors);
		}

		// 번역 결과가 원문과 다를 때만 캐시 및 토글 활성화
		const currentHtml = container.innerHTML;
		if (currentHtml !== originalHtml) {
			translatedHtml = currentHtml;
			isShowingTranslation = true;

			await chrome.runtime.sendMessage({
				type: 'SET_CACHED_TRANSLATION',
				url: location.href,
				html: translatedHtml
			});

			toggleBtn.style.display = 'block';
			toggleBtn.innerText = 'Original';
		}
	} catch (err) {
		console.error("[O'Reilly Translator] Translation failed:", err);
	} finally {
		isTranslating = false;
		translateBtn.innerText = 'Translate';
		translateBtn.style.cursor = 'pointer';
	}
}

function onToggleClick() {
	const container = getContainer();
	if (!container || !originalHtml || !translatedHtml) return;

	const toggleBtn = document.getElementById('oreilly-toggle-btn') as HTMLButtonElement;

	if (isShowingTranslation) {
		applyHtmlToContainer(container, originalHtml);
		isShowingTranslation = false;
		toggleBtn.innerText = 'Translated';
	} else {
		applyHtmlToContainer(container, translatedHtml);
		isShowingTranslation = true;
		toggleBtn.innerText = 'Original';
	}
}

/**
 * 컨테이너에 HTML을 안전하게 적용합니다.
 * 원본 O'Reilly 페이지 HTML 또는 LLM 번역 결과만 사용되며,
 * 외부 사용자 입력은 포함되지 않습니다.
 */
function applyHtmlToContainer(container: Element, html: string) {
	container.innerHTML = html;
}

async function translatePage(container: Element): Promise<string[]> {
	const chunks = splitIntoChunks(container);
	console.log(`[O'Reilly Translator] Split into ${chunks.length} chunks`);

	const settings = await chrome.storage.local.get(['geminiApiKey', 'targetLanguage']);
	const apiKey = settings.geminiApiKey as string | undefined;

	if (!apiKey) {
		return ['Gemini API Key is missing. Please set it in the extension popup.'];
	}

	const targetLanguage = (settings.targetLanguage as string) || 'Korean';
	const provider = new GeminiProvider();
	let previousContext = '';
	const errors: string[] = [];

	for (const chunk of chunks) {
		const { cleaned, codeMap } = replaceCodeBlocks(chunk.html);

		// Create placeholder and store original elements
		const placeholder = document.createElement('div');
		placeholder.className = 'oreilly-translator-streaming';
		const firstElement = chunk.elements[0];
		const parent = firstElement.parentElement;

		if (!parent) continue;

		parent.insertBefore(placeholder, firstElement);
		const fragment = document.createDocumentFragment();
		for (const el of chunk.elements) {
			fragment.appendChild(el);
		}

		try {
			let streamedText = '';
			const result = await provider.translateStream(
				apiKey,
				{
					text: cleaned,
					targetLanguage,
					previousContext: previousContext || undefined
				},
				(text) => {
					streamedText += text;
					placeholder.innerHTML = streamedText;
				}
			);

			// Apply final HTML with code blocks restored
			const restored = restoreCodeBlocks(result.translatedText, codeMap);
			const tempDiv = document.createElement('div');
			tempDiv.innerHTML = restored;

			while (tempDiv.firstChild) {
				parent.insertBefore(tempDiv.firstChild, placeholder);
			}
			placeholder.remove();

			previousContext = result.translatedText.slice(-500);
		} catch (err) {
			const errMsg = err instanceof Error ? err.message : String(err);
			console.error(`[O'Reilly Translator] Chunk ${chunk.index} error:`, errMsg);
			errors.push(`Chunk ${chunk.index}: ${errMsg}`);
			parent.insertBefore(fragment, placeholder);
			placeholder.remove();
		}
	}

	return errors;
}

// 챕터 이동 감지 — URL 변경 + #sbo-rt-content 변경을 모두 감시
function startPageChangeDetection() {
	// URL 변경 감지 (pushState/replaceState 인터셉트)
	const originalPushState = history.pushState.bind(history);
	const originalReplaceState = history.replaceState.bind(history);

	history.pushState = (...args) => {
		originalPushState(...args);
		onUrlChange();
	};
	history.replaceState = (...args) => {
		originalReplaceState(...args);
		onUrlChange();
	};
	window.addEventListener('popstate', onUrlChange);

	// MutationObserver로 #sbo-rt-content 내용 변경 감지
	observeContentChanges();
}

function observeContentChanges() {
	observer?.disconnect();

	const container = getContainer();
	if (!container) {
		// 컨테이너가 아직 없으면 body를 관찰하다가 나타나면 전환
		const bodyObserver = new MutationObserver(() => {
			if (getContainer()) {
				bodyObserver.disconnect();
				observeContentChanges();
				onPageReady();
			}
		});
		bodyObserver.observe(document.body, { childList: true, subtree: true });
		return;
	}

	let debounceTimer: ReturnType<typeof setTimeout> | null = null;

	observer = new MutationObserver(() => {
		// 번역 중에는 자기 자신의 변경을 무시
		if (isTranslating) return;

		// debounce: O'Reilly가 여러 mutation을 연속으로 발생시킬 수 있음
		if (debounceTimer) clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => {
			onContentChanged();
		}, 500);
	});

	observer.observe(container, { childList: true, subtree: true });
}

function onUrlChange() {
	if (location.href === currentUrl) return;
	currentUrl = location.href;
	resetTranslationState();
	console.log("[O'Reilly Translator] URL changed:", currentUrl);
}

function onContentChanged() {
	resetTranslationState();
	console.log("[O'Reilly Translator] Content changed, checking auto-translate...");

	if (autoTranslateEnabled) {
		onTranslateClick();
	}
}

function resetTranslationState() {
	originalHtml = null;
	translatedHtml = null;
	isShowingTranslation = false;

	const toggleBtn = document.getElementById('oreilly-toggle-btn');
	if (toggleBtn) toggleBtn.style.display = 'none';
}

function onPageReady() {
	createFloatingUI();
	if (autoTranslateEnabled) {
		onTranslateClick();
	}
}

// 자동 번역 설정 동기화
function syncAutoTranslateSetting(): Promise<void> {
	return new Promise((resolve) => {
		chrome.storage.local.get('autoTranslate', (result) => {
			autoTranslateEnabled = (result.autoTranslate as boolean) ?? false;
			resolve();
		});
	});
}

function listenAutoTranslateChanges() {
	chrome.storage.onChanged.addListener((changes) => {
		if (changes.autoTranslate) {
			autoTranslateEnabled = (changes.autoTranslate.newValue as boolean) ?? false;
			console.log("[O'Reilly Translator] Auto-translate:", autoTranslateEnabled);
		}
	});
}

// 초기화
async function init() {
	await syncAutoTranslateSetting();
	listenAutoTranslateChanges();
	startPageChangeDetection();

	if (getContainer()) {
		onPageReady();
	}
}

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', init);
} else {
	init();
}
