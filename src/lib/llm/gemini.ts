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

	async translateStream(
		apiKey: string,
		request: TranslateRequest,
		onDelta: (text: string) => void,
		signal?: AbortSignal
	): Promise<TranslateResponse> {
		const model = 'gemini-2.5-flash';
		const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;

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
			}),
			signal
		});

		if (!response.ok) {
			const data = await response.json();
			throw new Error(data.error?.message || 'Gemini API Error');
		}

		const reader = response.body!.getReader();
		const decoder = new TextDecoder();
		let fullText = '';
		let buffer = '';

		while (true) {
			const { done, value } = await reader.read();
			if (done) break;

			buffer += decoder.decode(value, { stream: true });
			const lines = buffer.split('\n');
			buffer = lines.pop() || '';

			for (const line of lines) {
				if (!line.startsWith('data: ')) continue;
				const jsonStr = line.slice(6);
				try {
					const data = JSON.parse(jsonStr);
					const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
					if (text) {
						fullText += text;
						onDelta(text);
					}
				} catch {
					// skip unparseable lines
				}
			}
		}

		if (!fullText) {
			throw new Error('No text content in Gemini streaming response');
		}

		return { translatedText: fullText };
	}
}
