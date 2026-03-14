export type ProviderType = 'gemini';

export interface TranslateRequest {
	text: string;
	targetLanguage: string;
	previousContext?: string;
}

export interface TranslateResponse {
	translatedText: string;
}

export interface LLMProvider {
	translate(apiKey: string, request: TranslateRequest): Promise<TranslateResponse>;
}
