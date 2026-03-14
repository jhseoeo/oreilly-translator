import { test, expect } from './fixtures/extension';

test.describe('Popup UI', () => {
	test('can select LLM provider', async ({ context, extensionId }) => {
		const popup = await context.newPage();
		await popup.goto(`chrome-extension://${extensionId}/popup.html`);

		const providerSelect = popup.locator('#provider');
		await expect(providerSelect).toBeVisible();

		// OpenAI 기본 선택 확인
		await expect(providerSelect).toHaveValue('openai');

		// Claude로 변경
		await providerSelect.selectOption('claude');
		await expect(providerSelect).toHaveValue('claude');

		// API Key label이 변경되는지 확인
		await expect(popup.locator('label[for="apiKey"]')).toContainText('Claude API Key');

		// Gemini로 변경
		await providerSelect.selectOption('gemini');
		await expect(popup.locator('label[for="apiKey"]')).toContainText('Gemini API Key');
	});

	test('can select target language', async ({ context, extensionId }) => {
		const popup = await context.newPage();
		await popup.goto(`chrome-extension://${extensionId}/popup.html`);

		const langSelect = popup.locator('#language');
		await expect(langSelect).toHaveValue('Korean');

		await langSelect.selectOption('Japanese');
		await expect(langSelect).toHaveValue('Japanese');
	});

	test('can toggle auto translate', async ({ context, extensionId }) => {
		const popup = await context.newPage();
		await popup.goto(`chrome-extension://${extensionId}/popup.html`);

		const toggle = popup.getByRole('button', { name: 'Toggle auto translate' });
		await expect(toggle).toBeVisible();

		// 기본값 OFF — bg-slate-300 클래스 확인
		await expect(toggle).toHaveClass(/bg-slate-300/);

		// 클릭 후 ON
		await toggle.click();
		await expect(toggle).toHaveClass(/bg-orange-500/);
	});

	test('saves settings and shows confirmation', async ({ context, extensionId }) => {
		const popup = await context.newPage();
		await popup.goto(`chrome-extension://${extensionId}/popup.html`);

		// API 키 입력
		await popup.locator('#apiKey').fill('test-api-key-12345');

		// Save 클릭
		const saveBtn = popup.getByRole('button', { name: 'Save Settings' });
		await saveBtn.click();

		// "Saved!" 표시 확인 — 버튼 텍스트가 바뀌므로 locator를 텍스트로 찾음
		await expect(popup.getByRole('button', { name: 'Saved!' })).toBeVisible();

		// 2초 후 원래로 돌아오는지 확인
		await expect(popup.getByRole('button', { name: 'Save Settings' })).toBeVisible({ timeout: 3000 });
	});

	test('each provider has independent API key', async ({ context, extensionId }) => {
		const popup = await context.newPage();
		await popup.goto(`chrome-extension://${extensionId}/popup.html`);

		// OpenAI 키 입력
		await popup.locator('#apiKey').fill('openai-key');
		await popup.locator('#provider').selectOption('claude');

		// Claude로 전환하면 키가 비어있어야 함
		await expect(popup.locator('#apiKey')).toHaveValue('');

		// Claude 키 입력
		await popup.locator('#apiKey').fill('claude-key');

		// 다시 OpenAI로 돌아가면 이전 키 유지
		await popup.locator('#provider').selectOption('openai');
		await expect(popup.locator('#apiKey')).toHaveValue('openai-key');
	});

	test('shows cache stats and clear button', async ({ context, extensionId }) => {
		const popup = await context.newPage();
		await popup.goto(`chrome-extension://${extensionId}/popup.html`);

		// 캐시 정보 표시
		await expect(popup.getByText(/Cache:/)).toBeVisible();

		// Clear 버튼 존재
		await expect(popup.getByRole('button', { name: 'Clear' })).toBeVisible();
	});
});
