import type { AiProviderId } from '../settings/schema'
import { APP_REVIEW_STUB_KEY } from './audio-memo-review-stub'
import { providerAuthProbe } from './provider-endpoints'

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

export interface ValidateApiKeyOptions {
  /** Preserve the App Review canned path when adding a key; saved-entry tests disable it. */
  acceptAppReviewStub?: boolean
}

/** Connection probes must always settle so add/test UI cannot spin forever. */
export const API_KEY_VALIDATION_TIMEOUT_MS = 15_000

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
  const probe = providerAuthProbe(provider, apiKey, baseUrl)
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
      fetchFn(probe.url, {
        method: 'GET',
        headers: probe.headers,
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
