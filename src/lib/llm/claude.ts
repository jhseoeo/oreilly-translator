import type { LLMProvider, TranslateRequest, TranslateResponse } from './types';
import { buildSystemPrompt, buildUserPrompt } from './prompt';

export class ClaudeProvider implements LLMProvider {
	async translate(apiKey: string, request: TranslateRequest): Promise<TranslateResponse> {
		const response = await fetch('https://api.anthropic.com/v1/messages', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'x-api-key': apiKey,
				'anthropic-version': '2023-06-01',
				'anthropic-dangerous-direct-browser-access': 'true'
			},
			body: JSON.stringify({
				model: 'claude-sonnet-4-20250514',
				max_tokens: 8192,
				system: buildSystemPrompt(request.targetLanguage),
				messages: [{ role: 'user', content: buildUserPrompt(request) }]
			})
		});

		const data = await response.json();

		if (!response.ok) {
			throw new Error(data.error?.message || 'Claude API Error');
		}

		const textBlock = data.content.find((block: { type: string }) => block.type === 'text');
		if (!textBlock) {
			throw new Error('No text content in Claude response');
		}

		return { translatedText: textBlock.text };
	}
}
