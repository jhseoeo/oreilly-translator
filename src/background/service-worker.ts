import { getProvider } from '../lib/llm';
import type { ProviderType } from '../lib/llm';
import {
	getCachedTranslation,
	setCachedTranslation,
	clearAllCache,
	getCacheStats
} from '../lib/cache';

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
	if (request.type === 'TRANSLATE_CHUNK') {
		const { text, previousContext } = request;

		handleTranslation(text, previousContext)
			.then(sendResponse)
			.catch((error) => {
				console.error('Translation error:', error);
				sendResponse({ error: error.message });
			});

		return true;
	}

	if (request.type === 'GET_CACHED_TRANSLATION') {
		getCachedTranslation(request.url)
			.then((html) => sendResponse({ html }))
			.catch((error) => sendResponse({ error: error.message }));
		return true;
	}

	if (request.type === 'SET_CACHED_TRANSLATION') {
		setCachedTranslation(request.url, request.html)
			.then(() => sendResponse({ success: true }))
			.catch((error) => sendResponse({ error: error.message }));
		return true;
	}

	if (request.type === 'CLEAR_CACHE') {
		clearAllCache()
			.then(() => sendResponse({ success: true }))
			.catch((error) => sendResponse({ error: error.message }));
		return true;
	}

	if (request.type === 'GET_CACHE_STATS') {
		getCacheStats()
			.then((stats) => sendResponse(stats))
			.catch((error) => sendResponse({ error: error.message }));
		return true;
	}
});

async function handleTranslation(
	text: string,
	previousContext?: string
): Promise<{ translatedText?: string; error?: string }> {
	const settings = await chrome.storage.local.get([
		'selectedProvider',
		'openaiApiKey',
		'claudeApiKey',
		'geminiApiKey',
		'targetLanguage'
	]);

	const providerType = (settings.selectedProvider as ProviderType) || 'openai';
	const apiKeyMap: Record<ProviderType, string | undefined> = {
		openai: settings.openaiApiKey as string | undefined,
		claude: settings.claudeApiKey as string | undefined,
		gemini: settings.geminiApiKey as string | undefined
	};
	const apiKey = apiKeyMap[providerType];

	if (!apiKey) {
		return { error: `API Key for ${providerType} is missing. Please set it in the extension popup.` };
	}

	const targetLanguage = (settings.targetLanguage as string) || 'Korean';

	try {
		const provider = getProvider(providerType);
		return await provider.translate(apiKey, { text, targetLanguage, previousContext });
	} catch (error: unknown) {
		return { error: error instanceof Error ? error.message : String(error) };
	}
}
