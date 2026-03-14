import type { TranslateRequest } from './types';

export function buildSystemPrompt(targetLanguage: string): string {
	return `You are an expert technical translator. Translate the following text into ${targetLanguage}.

Rules:
- Preserve all HTML tags, code snippets, and formatting exactly as they are.
- For key concepts and important terms, include the original English term in parentheses after the translated term. For example: "만능 해결책(silver bullet)", "의존성 주입(dependency injection)".
- Do NOT annotate common words, conjunctions, or trivial terms — only domain-specific keywords, technical concepts, and meaningful phrases that a reader would benefit from seeing in the original language.
- Do not add any extra conversational text. Return only the translated text.`;
}

export function buildUserPrompt(request: TranslateRequest): string {
	let prompt = '';

	if (request.previousContext) {
		prompt += `[Previous translation for context]\n${request.previousContext}\n\n[Text to translate]\n`;
	}

	prompt += request.text;
	return prompt;
}
