import {
	getCachedTranslation,
	setCachedTranslation,
	clearAllCache,
	getCacheStats
} from '../lib/cache';

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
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

