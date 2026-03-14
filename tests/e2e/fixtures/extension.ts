import { test as base, type BrowserContext } from '@playwright/test';
import { chromium } from 'playwright-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import fs from 'fs';

// Stealth 플러그인 적용
chromium.use(StealthPlugin());

const AUTH_DIR = path.resolve('tests/e2e/.auth');
const USER_DATA_DIR = path.join(AUTH_DIR, 'user-data');

async function getServiceWorker(context: BrowserContext) {
	// 이미 떠 있으면 바로 반환
	if (context.serviceWorkers().length > 0) {
		return context.serviceWorkers()[0];
	}
	// 폴링으로 최대 10초 대기
	for (let i = 0; i < 20; i++) {
		await new Promise((r) => setTimeout(r, 500));
		if (context.serviceWorkers().length > 0) {
			return context.serviceWorkers()[0];
		}
	}
	throw new Error('Service worker not found after 10s — extension may not be loaded');
}

export const test = base.extend<{ context: BrowserContext; extensionId: string }>({
	// eslint-disable-next-line no-empty-pattern
	context: async ({}, use) => {
		const buildPath = path.resolve('build');

		// SingletonLock 제거 (이전 실행이 비정상 종료된 경우)
		const lockFile = path.join(USER_DATA_DIR, 'SingletonLock');
		if (fs.existsSync(lockFile)) fs.unlinkSync(lockFile);

		// 원본 user-data 디렉토리를 직접 사용하여 로그인 세션 유지
		// workers: 1이므로 동시 접근 문제 없음
		const context = await chromium.launchPersistentContext(USER_DATA_DIR, {
			headless: false,
			args: [
				`--disable-extensions-except=${buildPath}`,
				`--load-extension=${buildPath}`
			],
			viewport: { width: 1280, height: 720 }
		});

		// 서비스 워커 대기 — MV3 lazy loading 대응
		let background = await getServiceWorker(context);

		// 이전 테스트에서 남은 확장 프로그램 설정 초기화
		// (로그인 세션 쿠키는 유지, chrome.storage.local만 초기화)
		await background.evaluate(() => chrome.storage.local.clear());

		await use(context);
		await context.close();
	},
	extensionId: async ({ context }, use) => {
		const background = await getServiceWorker(context);
		const extensionId = background.url().split('/')[2];
		await use(extensionId);
	}
});

export const expect = test.expect;
