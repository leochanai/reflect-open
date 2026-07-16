import type { AiProviderId } from '../settings/schema'
import { anthropicDirectBrowserAccessHeaders } from './anthropic-headers'
import { APP_REVIEW_STUB_KEY } from './audio-memo-review-stub'
import { aiProvider } from './provider-catalog'

/**
 * BYOK key validation (Plan 10): one cheap authenticated probe against the
 * provider, so a typo'd or wrong-provider key is caught at entry instead of
 * failing later inside an AI call. Only the response status is read — no body
 * parsing, no data retained.
 */

/**
 * `'unreachable'` means the probe couldn't make an auth decision (offline,
 * provider outage, rate limit) — callers should let the user save anyway
 * rather than hard-blocking on connectivity.
 */
export type ApiKeyValidation = 'valid' | 'invalid' | 'unreachable'

interface KeyProbe {
  path: string
  headers: (key: string) => Record<string, string>
  /** Statuses that mean "the provider rejected this key" (vs. can't tell). */
  invalidStatuses: number[]
}

interface ValidateApiKeyOptions {
  /** Preserve the App Review canned path when adding a key; saved-entry tests disable it. */
  acceptAppReviewStub?: boolean
}

/** Connection probes must always settle so add/test UI cannot spin forever. */
export const API_KEY_VALIDATION_TIMEOUT_MS = 15_000

const PROBES: Record<AiProviderId, KeyProbe> = {
  openai: {
    path: 'models',
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    invalidStatuses: [401, 403],
  },
  anthropic: {
    path: 'models',
    headers: (key) => ({
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      ...anthropicDirectBrowserAccessHeaders(),
    }),
    invalidStatuses: [401, 403],
  },
  google: {
    path: 'models',
    headers: (key) => ({ 'x-goog-api-key': key }),
    // Gemini reports a malformed key as 400 INVALID_ARGUMENT.
    invalidStatuses: [400, 401, 403],
  },
  openrouter: {
    path: 'key',
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    invalidStatuses: [401, 403],
  },
  deepseek: {
    path: 'models',
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    invalidStatuses: [401, 403],
  },
  'ollama-cloud': {
    path: 'models',
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    invalidStatuses: [401, 403],
  },
}

function endpointUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/u, '')}/${path.replace(/^\/+/, '')}`
}

/**
 * Probe `provider` with `apiKey`. `fetchFn` lets hosts substitute a
 * CORS-free transport (the desktop app passes the Tauri HTTP plugin's fetch;
 * `@reflect/core` itself stays platform-agnostic).
 */
export async function validateApiKey(
  provider: AiProviderId,
  apiKey: string,
  fetchFn: typeof fetch = fetch,
  baseUrl?: string,
  options: ValidateApiKeyOptions = {},
): Promise<ApiKeyValidation> {
  // Providers know nothing about the App Review demo key, so a probe would
  // reject it; accept it here so it can be saved and reach the canned
  // transcription path.
  if (apiKey === APP_REVIEW_STUB_KEY && options.acceptAppReviewStub !== false) {
    return 'valid'
  }
  const probe = PROBES[provider]
  const defaultBaseUrl = aiProvider(provider).defaultBaseUrl
  // Ollama's model listing is intentionally public and accepts even a bad
  // Authorization header. Its no-content running-models endpoint performs an
  // actual auth decision. Custom Ollama-compatible hosts use the conventional
  // OpenAI-compatible `/models` probe instead.
  const url =
    provider === 'ollama-cloud' && baseUrl === undefined
      ? 'https://ollama.com/api/ps'
      : endpointUrl(baseUrl ?? defaultBaseUrl, probe.path)
  let response: Response
  const controller = new AbortController()
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort()
      reject(new DOMException('The provider probe timed out.', 'TimeoutError'))
    }, API_KEY_VALIDATION_TIMEOUT_MS)
  })
  try {
    response = await Promise.race([
      fetchFn(url, {
        method: 'GET',
        headers: probe.headers(apiKey),
        redirect: 'error',
        signal: controller.signal,
      }),
      timeout,
    ])
  } catch {
    return 'unreachable'
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId)
    }
  }
  if (response.ok) {
    return 'valid'
  }
  return probe.invalidStatuses.includes(response.status) ? 'invalid' : 'unreachable'
}
