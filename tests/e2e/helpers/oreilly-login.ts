import type { Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const USER_DATA_DIR = path.resolve('tests/e2e/.auth/user-data');

/**
 * O'Reilly 로그인 상태 확인
 * 저장된 세션이 없으면 에러를 던짐
 */
export function ensureLoggedIn() {
	if (!fs.existsSync(USER_DATA_DIR)) {
		throw new Error(
			'No saved session found. Run `npm run test:login` first to log in manually.'
		);
	}
}

/**
 * O'Reilly 로그인 상태 검증
 * 저장된 세션으로 접속했을 때 실제로 로그인이 유지되는지 확인
 */
export async function verifyLoggedIn(page: Page): Promise<boolean> {
	await page.goto('https://learning.oreilly.com/');
	// 로그인 상태면 learning 페이지가 뜨고, 아니면 로그인 페이지로 리다이렉트
	await page.waitForTimeout(3000);
	return !page.url().includes('/member/login');
}
