import { test, expect } from './fixtures/extension';
import { ensureLoggedIn } from './helpers/oreilly-login';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve('.env') });

ensureLoggedIn();

const CH01_URL =
	'https://learning.oreilly.com/library/view/cloud-native-go/9781098156411/ch01.html';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

test.describe('Auto Translate', () => {
	test.beforeEach(() => {
		if (!GEMINI_API_KEY) test.skip();
	});

	test('auto-translates on chapter navigation when enabled', async ({
		context,
		extensionId
	}) => {
		test.setTimeout(180_000);

		// 팝업에서 설정
		const popup = await context.newPage();
		await popup.goto(`chrome-extension://${extensionId}/popup.html`);
		await popup.locator('#provider').selectOption('gemini');
		await popup.locator('#apiKey').fill(GEMINI_API_KEY!);
		await popup.locator('#language').selectOption('Korean');

		// 자동 번역 ON
		await popup.getByRole('button', { name: 'Toggle auto translate' }).click();

		await popup.getByRole('button', { name: 'Save Settings' }).click();
		await expect(popup.getByRole('button', { name: 'Saved!' })).toBeVisible();
		await popup.close();

		// ch01 페이지로 이동
		const page = await context.newPage();
		await page.goto(CH01_URL, { waitUntil: 'domcontentloaded' });

		// 로그인 리다이렉트 감지
		await page.waitForTimeout(3000);
		if (page.url().includes('start-trial') || page.url().includes('/member/login')) {
			throw new Error(`Not logged in — redirected to: ${page.url()}`);
		}

		// SPA 콘텐츠 대기
		await page.waitForSelector('#sbo-rt-content', { timeout: 30_000 });

		// iframe 제거
		await page.evaluate(() => {
			document.querySelector('#q-messenger-frame')?.remove();
			document.querySelectorAll('[id*="qualified"]').forEach((el) => el.remove());
		});

		// 자동 번역 시작 및 완료 대기 — 토글 버튼 출현으로 확인
		const toggleBtn = page.locator('#oreilly-toggle-btn');
		await expect(toggleBtn).toBeVisible({ timeout: 120_000 });

		// 한국어 존재 확인
		const content = page.locator('#sbo-rt-content');
		const text = await content.innerText();
		expect(text).toMatch(/[\uAC00-\uD7AF]/);
	});

	test('does NOT auto-translate when disabled', async ({ context, extensionId }) => {
		if (!GEMINI_API_KEY) {
			test.skip();
			return;
		}

		// 팝업에서 설정 (자동 번역 OFF — 기본값)
		const popup = await context.newPage();
		await popup.goto(`chrome-extension://${extensionId}/popup.html`);
		await popup.locator('#provider').selectOption('gemini');
		await popup.locator('#apiKey').fill(GEMINI_API_KEY!);
		await popup.getByRole('button', { name: 'Save Settings' }).click();
		await expect(popup.getByRole('button', { name: 'Saved!' })).toBeVisible();
		await popup.close();

		// 페이지로 이동
		const page = await context.newPage();
		await page.goto(CH01_URL, { waitUntil: 'domcontentloaded' });

		// Translate 버튼이 보이지만 "Translating..."이 아닌 상태여야 함
		const translateBtn = page.locator('#oreilly-translate-btn');
		await expect(translateBtn).toBeVisible({ timeout: 30_000 });

		// 3초 대기 후에도 번역이 시작되지 않았는지 확인
		await page.waitForTimeout(3000);
		await expect(translateBtn).toContainText('Translate');

		// 토글 버튼이 안 보여야 함 (번역 안 됨)
		await expect(page.locator('#oreilly-toggle-btn')).not.toBeVisible();
	});
});
