import type { LLMProvider, ProviderType } from './types';
import { GeminiProvider } from './gemini';

const providers: Record<ProviderType, LLMProvider> = {
	gemini: new GeminiProvider()
};

export function getProvider(type: ProviderType): LLMProvider {
	return providers[type];
}

export type { ProviderType, LLMProvider, TranslateRequest, TranslateResponse } from './types';
