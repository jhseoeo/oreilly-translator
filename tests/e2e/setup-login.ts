/**
 * O'Reilly 로그인 세션 저장 스크립트
 *
 * 사용법: npm run test:login
 *
 * .env의 OREILLY_EMAIL, OREILLY_PASSWORD로 자동 로그인 시도.
 * 실패 시 수동 로그인 폴백.
 */

import { chromium } from 'playwright-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import readline from 'readline';
import * as dotenv from 'dotenv';

dotenv.config({ path: path.resolve('.env') });

chromium.use(StealthPlugin());

const AUTH_DIR = path.resolve('tests/e2e/.auth');
const USER_DATA_DIR = path.join(AUTH_DIR, 'user-data');

async function waitForEnter(message: string) {
	const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
	await new Promise<void>((resolve) => {
		rl.question(message, () => {
			rl.close();
			resolve();
		});
	});
}

async function main() {
	const buildPath = path.resolve('build');
	const email = process.env.OREILLY_EMAIL;
	const password = process.env.OREILLY_PASSWORD;

	const context = await chromium.launchPersistentContext(USER_DATA_DIR, {
		headless: false,
		args: [
			`--disable-extensions-except=${buildPath}`,
			`--load-extension=${buildPath}`
		],
		viewport: { width: 1280, height: 720 }
	});

	const page = await context.newPage();

	if (email && password) {
		console.log(`Attempting auto-login with ${email}...`);

		try {
			await page.goto('https://www.oreilly.com/member/login/');

			// 이메일 입력
			await page.waitForSelector('input[name="email"]', { timeout: 10_000 });
			await page.fill('input[name="email"]', email);
			await page.getByRole('button', { name: 'Continue' }).click();

			// 비밀번호 입력
			await page.waitForSelector('input[name="password"]', { timeout: 10_000 });
			await page.fill('input[name="password"]', password);
			await page.getByRole('button', { name: 'Sign in' }).click();

			// 로그인 완료 대기 — learning.oreilly.com으로 리다이렉트될 때까지 대기
			await page.waitForURL(/learning\.oreilly\.com/, {
				timeout: 30_000
			});

			console.log('Auto-login successful! URL:', page.url());

			// learning.oreilly.com 세션 확인 — 책 페이지 접속
			console.log('Verifying session with book page...');
			await page.goto(
				'https://learning.oreilly.com/library/view/cloud-native-go/9781098156411/ch01.html'
			);
			await page.waitForSelector('#sbo-rt-content', { timeout: 30_000 });
			const finalUrl = page.url();
			if (finalUrl.includes('learning.oreilly.com')) {
				console.log('Session verified! Book content loaded.');
			} else {
				console.log(`Warning: redirected to ${finalUrl} — session may not be valid`);
			}
		} catch (err) {
			console.log(`Auto-login failed: ${err instanceof Error ? err.message : err}`);
			console.log('Falling back to manual login...');
			await page.goto('https://www.oreilly.com/member/login/');
			await waitForEnter('\nPlease log in manually, then press Enter...');
		}
	} else {
		console.log('No OREILLY_EMAIL/OREILLY_PASSWORD in .env, opening for manual login...');
		await page.goto('https://www.oreilly.com/member/login/');
		await waitForEnter('\nPlease log in manually, then press Enter...');
	}

	await context.close();
	console.log(`Session saved to ${USER_DATA_DIR}`);
}

main().catch(console.error);
