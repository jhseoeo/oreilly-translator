/**
 * 번역 캐시 시스템
 * chrome.storage.local에 영구 저장, 브라우저 종료 후에도 유지
 *
 * 캐시 키 형식: "cache:{bookSlug}/{isbn}/{chapter}"
 * 예: "cache:cloud-native-go/9781098156411/ch01.html"
 */

const CACHE_PREFIX = 'cache:';

export function buildCacheKey(url: string): string {
	// URL: https://learning.oreilly.com/library/view/cloud-native-go/9781098156411/ch01.html
	const match = url.match(/\/library\/view\/(.+)/);
	if (!match) throw new Error(`Invalid O'Reilly URL: ${url}`);
	return CACHE_PREFIX + match[1];
}

export async function getCachedTranslation(url: string): Promise<string | null> {
	const key = buildCacheKey(url);
	const result = await chrome.storage.local.get(key);
	return (result[key] as string) || null;
}

export async function setCachedTranslation(url: string, translatedHtml: string): Promise<void> {
	const key = buildCacheKey(url);
	await chrome.storage.local.set({ [key]: translatedHtml });
}

export async function deleteCachedTranslation(url: string): Promise<void> {
	const key = buildCacheKey(url);
	await chrome.storage.local.remove(key);
}

export async function clearAllCache(): Promise<void> {
	const all = await chrome.storage.local.get(null);
	const cacheKeys = Object.keys(all).filter((k) => k.startsWith(CACHE_PREFIX));
	if (cacheKeys.length > 0) {
		await chrome.storage.local.remove(cacheKeys);
	}
}

export async function getCacheStats(): Promise<{ count: number; sizeBytes: number }> {
	const all = await chrome.storage.local.get(null);
	const cacheEntries = Object.entries(all).filter(([k]) => k.startsWith(CACHE_PREFIX));
	const sizeBytes = cacheEntries.reduce((sum, [k, v]) => {
		return sum + k.length + JSON.stringify(v).length;
	}, 0);
	return { count: cacheEntries.length, sizeBytes };
}
