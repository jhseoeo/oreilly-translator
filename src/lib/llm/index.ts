import type { LLMProvider, ProviderType } from './types';
import { OpenAIProvider } from './openai';
import { ClaudeProvider } from './claude';
import { GeminiProvider } from './gemini';

const providers: Record<ProviderType, LLMProvider> = {
	openai: new OpenAIProvider(),
	claude: new ClaudeProvider(),
	gemini: new GeminiProvider()
};

export function getProvider(type: ProviderType): LLMProvider {
	return providers[type];
}

export type { ProviderType, LLMProvider, TranslateRequest, TranslateResponse } from './types';
