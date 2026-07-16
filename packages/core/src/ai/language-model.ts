import { createAnthropic } from '@ai-sdk/anthropic'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { createOpenAI } from '@ai-sdk/openai'
import type { LanguageModel } from 'ai'
import type { AiProviderConfig } from '../settings/schema'
import { anthropicDirectBrowserAccessHeaders } from './anthropic-headers'
import { openRouterAttributionHeaders } from './openrouter'
import { providerInferenceBaseUrl } from './provider-endpoints'

/** AI credentials and content must never be replayed across an HTTP redirect. */
function fetchWithoutRedirects(fetchFn: typeof fetch): typeof fetch {
  return (input, init) => fetchFn(input, { ...init, redirect: 'error' })
}

/**
 * Build the AI SDK model instance for a configured BYOK entry — the one place
 * provider ids map to SDK factories. Shared by the chat engine
 * (`chat/stream-chat`) and one-shot calls like the link-capture page
 * description (`describe-page`).
 */
export function languageModel(
  config: AiProviderConfig,
  apiKey: string,
  fetchFn: typeof fetch,
): LanguageModel {
  const baseURL = providerInferenceBaseUrl(config.provider, config.baseUrl)
  const safeFetch = fetchWithoutRedirects(fetchFn)
  switch (config.provider) {
    case 'openai': {
      const provider = createOpenAI({ apiKey, fetch: safeFetch, baseURL })
      // The official endpoint uses Responses. A custom OpenAI-compatible
      // endpoint uses Chat Completions, which is the widely implemented
      // compatibility surface (including local Ollama and most gateways).
      return config.baseUrl === undefined
        ? provider(config.model)
        : provider.chat(config.model)
    }
    case 'anthropic':
      return createAnthropic({
        apiKey,
        fetch: safeFetch,
        baseURL,
        headers: anthropicDirectBrowserAccessHeaders(),
      })(config.model)
    case 'google':
      return createGoogleGenerativeAI({ apiKey, fetch: safeFetch, baseURL })(config.model)
    case 'openrouter':
      return createOpenAI({
        apiKey,
        fetch: safeFetch,
        baseURL,
        headers: openRouterAttributionHeaders(),
        name: 'openrouter',
      }).chat(config.model)
    case 'deepseek':
      return createOpenAI({ apiKey, fetch: safeFetch, baseURL, name: 'deepseek' }).chat(config.model)
    case 'ollama-cloud':
      return createOpenAI({ apiKey, fetch: safeFetch, baseURL, name: 'ollama-cloud' }).chat(
        config.model,
      )
  }
}
