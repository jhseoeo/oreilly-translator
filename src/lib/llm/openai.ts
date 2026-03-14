import type { LLMProvider, TranslateRequest, TranslateResponse } from './types';
import { buildSystemPrompt, buildUserPrompt } from './prompt';

export class OpenAIProvider implements LLMProvider {
	async translate(apiKey: string, request: TranslateRequest): Promise<TranslateResponse> {
		const response = await fetch('https://api.openai.com/v1/chat/completions', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${apiKey}`
			},
			body: JSON.stringify({
				model: 'gpt-4o-mini',
				messages: [
					{ role: 'system', content: buildSystemPrompt(request.targetLanguage) },
					{ role: 'user', content: buildUserPrompt(request) }
				],
				temperature: 0.3
			})
		});

		const data = await response.json();

		if (!response.ok) {
			throw new Error(data.error?.message || 'OpenAI API Error');
		}

		return { translatedText: data.choices[0].message.content };
	}
}
