#!/usr/bin/env tsx

/**
 * Generate manifest.json with content_scripts matches from checker registry
 */

import { writeFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

// Generate manifest content
function generateManifestContent() {
	return {
		manifest_version: 3,
		name: "O'Reilly Translator",
		version: '1.0.0',
		description: "Translate O'Reilly e-book pages into your preferred language.",
		permissions: ['storage', 'activeTab'],
		host_permissions: [
			'*://learning.oreilly.com/library/view/*',
			'*://www.oreilly.com/library/view/*',
			'*://api.openai.com/*',
			'*://api.anthropic.com/*',
			'*://generativelanguage.googleapis.com/*'
		],
		background: {
			service_worker: 'background/service-worker.js',
			type: 'module'
		},
		action: {
			default_popup: 'popup.html'
		},
		content_scripts: [
			{
				matches: [
					'*://learning.oreilly.com/library/view/*',
					'*://www.oreilly.com/library/view/*'
				],
				js: ['content/content-script.js']
			}
		]
	};
}

// Write manifest to a path
function writeManifest(path: string, manifest: object) {
	const dir = dirname(path);
	if (!existsSync(dir)) {
		mkdirSync(dir, { recursive: true });
	}
	writeFileSync(path, JSON.stringify(manifest, null, '\t') + '\n', 'utf-8');
}

// Generate manifest
function generateManifest() {
	const manifest = generateManifestContent();

	// Write to build directory
	const buildPath = join(rootDir, 'build/manifest.json');
	writeManifest(buildPath, manifest);
	console.log('✅ Generated build/manifest.json');
}

generateManifest();
