import glob from 'tiny-glob';
import path from 'node:path';
import fs from 'node:fs';
import process from 'node:process';

function hash(value) {
	let h = 5381;
	let i = value.length;
	if (typeof value === 'string') {
		while (i) h = (h * 33) ^ value.charCodeAt(--i);
	} else {
		while (i) h = (h * 33) ^ value[--i];
	}
	return (h >>> 0).toString(36);
}

async function removeInlineScript(directory) {
	console.log('Removing Inline Scripts');
	const scriptRegx = /<script>([\s\S]+)<\/script>/;
	const files = await glob('**/*.{html}', {
		cwd: directory,
		dot: true,
		aboslute: true,
		filesOnly: true
	});

	files
		.map((f) => path.join(directory, f))
		.forEach((file) => {
			console.log(`edit file: ${file}`);
			const f = fs.readFileSync(file, { encoding: 'utf-8' });

			const script = f.match(scriptRegx);
			if (script && script[1]) {
				const inlineContent = script[1]
					.replace('__sveltekit', 'const __sveltekit')
					.replace('document.currentScript.parentElement', 'document.body.firstElementChild');
				const fn = `/script-${hash(inlineContent)}.js`;
				const newHtml = f.replace(scriptRegx, `<script type="module" src="${fn}"></script>`);
				fs.writeFileSync(file, newHtml);
				fs.writeFileSync(`${directory}${fn}`, inlineContent);
				console.log(`Inline script extracted and saved at: ${directory}${fn}`);
			}
		});
}

removeInlineScript(path.resolve(process.cwd(), 'build')).catch((err) => {
	console.error(err);
	process.exit(1);
});
