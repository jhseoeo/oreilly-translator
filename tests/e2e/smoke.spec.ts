import { test, expect } from './fixtures/extension';

/**
 * Smoke test: extension이 제대로 로드되는지 확인
 */
test('extension loads and popup opens', async ({ context, extensionId }) => {
	const popup = await context.newPage();
	await popup.goto(`chrome-extension://${extensionId}/popup.html`);

	// 팝업 타이틀 확인
	await expect(popup.locator('h1')).toContainText("O'Reilly Translator");
});

test('popup has API key input and save button', async ({ context, extensionId }) => {
	const popup = await context.newPage();
	await popup.goto(`chrome-extension://${extensionId}/popup.html`);

	await expect(popup.locator('#apiKey')).toBeVisible();
	await expect(popup.getByRole('button', { name: 'Save Settings' })).toBeVisible();
});
