import { mkdir, copyFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function copy(srcRel, destRel) {
	const src = resolve(__dirname, srcRel);
	const dest = resolve(__dirname, destRel);
	const destDir = dirname(dest);
	await mkdir(destDir, { recursive: true });
	await copyFile(src, dest);
	console.log(`Copied: ${srcRel} -> ${destRel}`);
}

async function main() {
	await copy('../src/manifest.json', '../build/manifest.json');

	// background service worker
	await copy('../src/background/service-worker.js', '../build/background/service-worker.js');

	// content script
	await copy('../src/content/content-script.js', '../build/content/content-script.js');
}

main().catch((err) => {
	console.error('Failed to copy extension scripts:', err);
	process.exit(1);
});
