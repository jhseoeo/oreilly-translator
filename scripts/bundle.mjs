import * as esbuild from 'esbuild';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

console.log('[Bundle] Starting bundling process...');

try {
	// Bundle content script (TypeScript)
	await esbuild.build({
		entryPoints: [join(projectRoot, 'src/content/content-script.ts')],
		bundle: true,
		outfile: join(projectRoot, 'build/content/content-script.js'),
		format: 'iife',
		platform: 'browser',
		target: 'chrome100',
		minify: false,
		sourcemap: false,
		tsconfig: join(projectRoot, 'tsconfig.json')
	});
	console.log('[Bundle]  Content script bundled');

	// Bundle background service worker (TypeScript)
	await esbuild.build({
		entryPoints: [join(projectRoot, 'src/background/service-worker.ts')],
		bundle: true,
		outfile: join(projectRoot, 'build/background/service-worker.js'),
		format: 'iife',
		platform: 'browser',
		target: 'chrome100',
		minify: false,
		sourcemap: false,
		tsconfig: join(projectRoot, 'tsconfig.json')
	});
	console.log('[Bundle]  Background service worker bundled');

	console.log('[Bundle] All scripts bundled successfully!');
} catch (error) {
	console.error('[Bundle] Error:', error);
	process.exit(1);
}
