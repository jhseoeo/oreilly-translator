import type { TranslateRequest } from './types';

export function buildSystemPrompt(targetLanguage: string): string {
	return `You are an expert technical translator. Translate the following text into ${targetLanguage}. Preserve all technical terms, code snippets, formatting, and markdown if present. Do not add any extra conversational text, just return the raw translated text.`;
}

export function buildUserPrompt(request: TranslateRequest): string {
	let prompt = '';

	if (request.previousContext) {
		prompt += `[Previous translation for context]\n${request.previousContext}\n\n[Text to translate]\n`;
	}

	prompt += request.text;
	return prompt;
}
