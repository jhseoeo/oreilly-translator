/**
 * HTML 구조 기반 청크 분할
 *
 * 전략:
 * 1. #sbo-rt-content 자식 노드를 순회
 * 2. h2를 만나면 새 청크 시작
 * 3. 청크가 너무 길면 (MAX_CHUNK_LENGTH) h3 기준으로 추가 분할
 */

const MAX_CHUNK_LENGTH = 4000; // 문자 수 기준

export interface Chunk {
	index: number;
	html: string;
	elements: Element[];
}

export function splitIntoChunks(container: Element): Chunk[] {
	const children = Array.from(container.children);
	if (children.length === 0) return [];

	const rawChunks: Element[][] = [];
	let current: Element[] = [];

	for (const child of children) {
		// h2를 만나면 새 청크 시작
		if (child.tagName === 'H2' && current.length > 0) {
			rawChunks.push(current);
			current = [];
		}
		current.push(child);
	}
	if (current.length > 0) {
		rawChunks.push(current);
	}

	// 너무 긴 청크는 h3 기준으로 추가 분할
	const finalChunks: Element[][] = [];
	for (const chunk of rawChunks) {
		const html = chunk.map((el) => el.outerHTML).join('');
		if (html.length > MAX_CHUNK_LENGTH) {
			finalChunks.push(...splitByH3(chunk));
		} else {
			finalChunks.push(chunk);
		}
	}

	return finalChunks.map((elements, index) => ({
		index,
		html: elements.map((el) => el.outerHTML).join('\n'),
		elements
	}));
}

function splitByH3(elements: Element[]): Element[][] {
	const subChunks: Element[][] = [];
	let current: Element[] = [];

	for (const el of elements) {
		if (el.tagName === 'H3' && current.length > 0) {
			subChunks.push(current);
			current = [];
		}
		current.push(el);
	}
	if (current.length > 0) {
		subChunks.push(current);
	}

	return subChunks;
}

/**
 * 코드 블록을 플레이스홀더로 치환
 * 번역 후 복원용 맵 반환
 */
export function replaceCodeBlocks(html: string): { cleaned: string; codeMap: Map<string, string> } {
	const codeMap = new Map<string, string>();
	let counter = 0;

	const cleaned = html.replace(/<(pre|code)[\s\S]*?<\/\1>/gi, (match) => {
		const placeholder = `__CODE_BLOCK_${counter++}__`;
		codeMap.set(placeholder, match);
		return placeholder;
	});

	return { cleaned, codeMap };
}

export function restoreCodeBlocks(html: string, codeMap: Map<string, string>): string {
	let restored = html;
	for (const [placeholder, code] of codeMap) {
		restored = restored.replace(placeholder, code);
	}
	return restored;
}
