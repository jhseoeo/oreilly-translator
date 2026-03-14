import { test, expect } from './fixtures/extension';
import { ensureLoggedIn } from './helpers/oreilly-login';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve('.env') });

ensureLoggedIn();

const TEST_URL =
	'https://learning.oreilly.com/library/view/cloud-native-go/9781098156411/ch01.html';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

async function setupGeminiSettings(
	context: Awaited<ReturnType<typeof import('@playwright/test').chromium.launchPersistentContext>>,
	extensionId: string
) {
	const popup = await context.newPage();
	await popup.goto(`chrome-extension://${extensionId}/popup.html`);

	await popup.locator('#provider').selectOption('gemini');
	await popup.locator('#apiKey').fill(GEMINI_API_KEY!);
	await popup.locator('#language').selectOption('Korean');

	await popup.getByRole('button', { name: 'Save Settings' }).click();
	await expect(popup.getByRole('button', { name: 'Saved!' })).toBeVisible();

	await popup.close();
}

/** O'Reilly 페이지로 이동 후 #sbo-rt-content + Translate 버튼이 뜰 때까지 대기 */
async function navigateAndWaitReady(page: import('@playwright/test').Page) {
	await page.goto(TEST_URL, { waitUntil: 'domcontentloaded' });

	// 디버깅: 현재 URL 확인
	console.log('[DEBUG] Current URL:', page.url());

	// 로그인 리다이렉트 감지
	await page.waitForTimeout(3000);
	console.log('[DEBUG] URL after wait:', page.url());

	if (page.url().includes('/member/login') || page.url().includes('accounts.')) {
		throw new Error(`Not logged in — redirected to: ${page.url()}`);
	}

	// SPA 콘텐츠 로드 대기
	await page.waitForSelector('#sbo-rt-content', { timeout: 30_000 });
	console.log('[DEBUG] #sbo-rt-content found');

	// Qualified Messenger iframe 제거 (클릭 가로채기 방지)
	await page.evaluate(() => {
		document.querySelector('#q-messenger-frame')?.remove();
		document.querySelectorAll('[id*="qualified"]').forEach((el) => el.remove());
	});

	// content script의 Translate 버튼 대기
	await page.waitForSelector('#oreilly-translate-btn', { timeout: 30_000 });
	console.log('[DEBUG] #oreilly-translate-btn found');
}

/** 번역 실행 후 완료까지 대기 — 토글 버튼 출현으로 확인 */
async function translateAndWait(page: import('@playwright/test').Page) {
	// 콘솔 에러 수집 (디버깅용)
	const errors: string[] = [];
	page.on('console', (msg) => {
		if (msg.type() === 'error') errors.push(msg.text());
	});

	const translateBtn = page.locator('#oreilly-translate-btn');
	await translateBtn.click();

	// 토글 버튼이 나타날 때까지 대기 (번역 완료 확인)
	const toggleBtn = page.locator('#oreilly-toggle-btn');
	await expect(toggleBtn).toBeVisible({ timeout: 120_000 });

	// 번역 실패 시 에러 로그 출력
	if (errors.length > 0) {
		console.log('Console errors during translation:', errors);
	}

	return { translateBtn, toggleBtn };
}

test.describe('Translation', () => {
	test.beforeEach(() => {
		if (!GEMINI_API_KEY) test.skip();
	});

	test('translates page with gemini', async ({ context, extensionId }) => {
		test.setTimeout(180_000);

		await setupGeminiSettings(context, extensionId);

		const page = await context.newPage();
		await navigateAndWaitReady(page);

		await translateAndWait(page);

		// 페이지에 한국어가 포함되어 있는지 확인
		const content = page.locator('#sbo-rt-content');
		const text = await content.innerText();
		expect(text).toMatch(/[\uAC00-\uD7AF]/);
	});

	test('toggle switches between original and translated', async ({ context, extensionId }) => {
		test.setTimeout(180_000);

		await setupGeminiSettings(context, extensionId);

		const page = await context.newPage();
		await navigateAndWaitReady(page);

		// Qualified Messenger iframe 제거 (클릭 가로채기 방지)
		await page.evaluate(() => {
			document.querySelector('#q-messenger-frame')?.remove();
			document.querySelector('[id*="qualified"]')?.remove();
		});

		// 원문 텍스트 저장
		const content = page.locator('#sbo-rt-content');
		const originalText = await content.innerText();

		const { toggleBtn } = await translateAndWait(page);

		// 번역 후 텍스트가 변경되었는지 확인
		const translatedText = await content.innerText();
		expect(translatedText).not.toBe(originalText);

		// iframe 재제거
		await page.evaluate(() => document.querySelector('#q-messenger-frame')?.remove());

		// Original 토글 → 원문 복원
		await toggleBtn.click();
		await expect(toggleBtn).toContainText('Translated');
		const restoredText = await content.innerText();
		expect(restoredText).toBe(originalText);

		// iframe 재제거
		await page.evaluate(() => document.querySelector('#q-messenger-frame')?.remove());

		// Translated 토글 → 번역문 복원
		await toggleBtn.click();
		await expect(toggleBtn).toContainText('Original');
		const reTranslatedText = await content.innerText();
		expect(reTranslatedText).toBe(translatedText);
	});

	test('cache works on revisit', async ({ context, extensionId }) => {
		test.setTimeout(180_000);

		await setupGeminiSettings(context, extensionId);

		const page = await context.newPage();
		await navigateAndWaitReady(page);

		// 첫 번역
		await translateAndWait(page);

		const content = page.locator('#sbo-rt-content');
		const firstTranslation = await content.innerText();

		// 다른 페이지 갔다가 돌아오기
		await page.goto('https://learning.oreilly.com/');
		await navigateAndWaitReady(page);

		// iframe 재제거 후 Translate 다시 클릭 — 캐시에서 즉시 로드되어야 함
		await page.evaluate(() => document.querySelector('#q-messenger-frame')?.remove());
		const translateBtn = page.locator('#oreilly-translate-btn');
		await translateBtn.click();

		const toggleBtn = page.locator('#oreilly-toggle-btn');
		await expect(toggleBtn).toBeVisible({ timeout: 10_000 });

		const cachedTranslation = await content.innerText();
		expect(cachedTranslation).toBe(firstTranslation);
	});
});
