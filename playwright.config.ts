import { defineConfig } from '@playwright/test';
import path from 'path';

export default defineConfig({
	testDir: './tests/e2e',
	timeout: 60_000,
	retries: 0,
	workers: 1,
	use: {
		headless: false,
		viewport: { width: 1280, height: 720 }
	},
	projects: [
		{
			name: 'chrome-extension',
			use: {
				// Chrome extension은 persistent context로 별도 launch하므로
				// 여기서는 project 설정만 정의
				launchOptions: {
					args: [
						`--disable-extensions-except=${path.resolve('build')}`,
						`--load-extension=${path.resolve('build')}`
					]
				}
			}
		}
	]
});
