<script lang="ts">
	import { onMount } from 'svelte';

	type ProviderType = 'openai' | 'claude' | 'gemini';

	const PROVIDERS: { value: ProviderType; label: string; placeholder: string }[] = [
		{ value: 'openai', label: 'OpenAI', placeholder: 'sk-...' },
		{ value: 'claude', label: 'Claude', placeholder: 'sk-ant-...' },
		{ value: 'gemini', label: 'Gemini', placeholder: 'AI...' }
	];

	const LANGUAGES = [
		'Korean',
		'Japanese',
		'Chinese (Simplified)',
		'Chinese (Traditional)',
		'Spanish',
		'French',
		'German',
		'Portuguese',
		'Italian',
		'Russian',
		'Vietnamese',
		'Thai',
		'Indonesian'
	];

	let selectedProvider: ProviderType = $state('openai');
	let apiKeys: Record<ProviderType, string> = $state({ openai: '', claude: '', gemini: '' });
	let targetLanguage = $state('Korean');
	let autoTranslate = $state(false);
	let isSaved = $state(false);
	let cacheCount = $state(0);
	let cacheSizeKB = $state(0);

	const currentProvider = $derived(PROVIDERS.find((p) => p.value === selectedProvider)!);

	onMount(() => {
		chrome.storage.local.get(
			[
				'selectedProvider',
				'openaiApiKey',
				'claudeApiKey',
				'geminiApiKey',
				'targetLanguage',
				'autoTranslate'
			],
			(result) => {
				if (result.selectedProvider) selectedProvider = result.selectedProvider as ProviderType;
				if (result.openaiApiKey) apiKeys.openai = result.openaiApiKey as string;
				if (result.claudeApiKey) apiKeys.claude = result.claudeApiKey as string;
				if (result.geminiApiKey) apiKeys.gemini = result.geminiApiKey as string;
				if (result.targetLanguage) targetLanguage = result.targetLanguage as string;
				if (result.autoTranslate !== undefined)
					autoTranslate = result.autoTranslate as boolean;
			}
		);
		loadCacheStats();
	});

	function saveSettings() {
		chrome.storage.local.set(
			{
				selectedProvider,
				openaiApiKey: apiKeys.openai,
				claudeApiKey: apiKeys.claude,
				geminiApiKey: apiKeys.gemini,
				targetLanguage,
				autoTranslate
			},
			() => {
				isSaved = true;
				setTimeout(() => {
					isSaved = false;
				}, 2000);
			}
		);
	}

	function loadCacheStats() {
		chrome.runtime.sendMessage({ type: 'GET_CACHE_STATS' }, (response) => {
			if (response && !response.error) {
				cacheCount = response.count;
				cacheSizeKB = Math.round(response.sizeBytes / 1024);
			}
		});
	}

	function clearCache() {
		chrome.runtime.sendMessage({ type: 'CLEAR_CACHE' }, () => {
			cacheCount = 0;
			cacheSizeKB = 0;
		});
	}
</script>

<div class="w-[320px] bg-slate-50 p-5 font-sans text-slate-800">
	<!-- Header -->
	<div class="mb-5 flex items-center gap-2 border-b border-slate-200 pb-3">
		<div class="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-white">
			<svg
				xmlns="http://www.w3.org/2000/svg"
				width="20"
				height="20"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				><path d="m5 8 6 6" /><path d="m4 14 6-6 2-3" /><path d="M2 5h12" /><path
					d="M7 2h1"
				/><path d="m22 22-5-10-5 10" /><path d="M14 18h6" /></svg
			>
		</div>
		<h1 class="text-lg font-bold">O'Reilly Translator</h1>
	</div>

	<div class="space-y-4">
		<!-- LLM Provider -->
		<div>
			<label for="provider" class="mb-1 block text-sm font-medium text-slate-700"
				>LLM Provider</label
			>
			<select
				id="provider"
				bind:value={selectedProvider}
				class="w-full rounded-md border border-slate-300 bg-white p-2 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500 focus:outline-none"
			>
				{#each PROVIDERS as provider}
					<option value={provider.value}>{provider.label}</option>
				{/each}
			</select>
		</div>

		<!-- API Key -->
		<div>
			<label for="apiKey" class="mb-1 block text-sm font-medium text-slate-700"
				>{currentProvider.label} API Key</label
			>
			<input
				type="password"
				id="apiKey"
				bind:value={apiKeys[selectedProvider]}
				placeholder={currentProvider.placeholder}
				class="w-full rounded-md border border-slate-300 p-2 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500 focus:outline-none"
			/>
			<p class="mt-1 text-xs text-slate-500">Stored locally in your browser.</p>
		</div>

		<!-- Target Language -->
		<div>
			<label for="language" class="mb-1 block text-sm font-medium text-slate-700"
				>Target Language</label
			>
			<select
				id="language"
				bind:value={targetLanguage}
				class="w-full rounded-md border border-slate-300 bg-white p-2 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500 focus:outline-none"
			>
				{#each LANGUAGES as lang}
					<option value={lang}>{lang}</option>
				{/each}
			</select>
		</div>

		<!-- Auto Translate Toggle -->
		<div class="flex items-center justify-between">
			<label for="autoTranslate" class="text-sm font-medium text-slate-700"
				>Auto Translate</label
			>
			<button
				id="autoTranslate"
				onclick={() => (autoTranslate = !autoTranslate)}
				aria-label="Toggle auto translate"
				class="relative h-6 w-11 rounded-full transition-colors {autoTranslate
					? 'bg-orange-500'
					: 'bg-slate-300'}"
			>
				<span
					class="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform {autoTranslate
						? 'translate-x-5'
						: ''}"
				></span>
			</button>
		</div>

		<!-- Save Button -->
		<button
			onclick={saveSettings}
			class="w-full rounded-md bg-orange-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-700 active:bg-orange-800"
		>
			{isSaved ? 'Saved!' : 'Save Settings'}
		</button>

		<!-- Cache Info -->
		<div class="border-t border-slate-200 pt-3">
			<div class="flex items-center justify-between">
				<span class="text-xs text-slate-500">
					Cache: {cacheCount} pages ({cacheSizeKB} KB)
				</span>
				<button
					onclick={clearCache}
					class="text-xs text-red-500 hover:text-red-700"
					disabled={cacheCount === 0}
				>
					Clear
				</button>
			</div>
		</div>
	</div>
</div>
