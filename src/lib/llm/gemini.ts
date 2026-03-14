import type { LLMProvider, TranslateRequest, TranslateResponse } from './types';
import { buildSystemPrompt, buildUserPrompt } from './prompt';

export class GeminiProvider implements LLMProvider {
	async translate(apiKey: string, request: TranslateRequest): Promise<TranslateResponse> {
		const model = 'gemini-2.5-flash';
		const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

		const response = await fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				system_instruction: {
					parts: [{ text: buildSystemPrompt(request.targetLanguage) }]
				},
				contents: [
					{
						parts: [{ text: buildUserPrompt(request) }]
					}
				],
				generationConfig: {
					temperature: 0.3
				}
			})
		});

		const data = await response.json();

		if (!response.ok) {
			throw new Error(data.error?.message || 'Gemini API Error');
		}

		const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
		if (!text) {
			throw new Error('No text content in Gemini response');
		}

		return { translatedText: text };
	}
}
