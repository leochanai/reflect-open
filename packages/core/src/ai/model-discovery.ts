import { z } from 'zod'
import type { AiProviderId } from '../settings/schema'
import {
  aiProvider,
  DEFAULT_CONTEXT_WINDOW,
  type AiModelOption,
} from './provider-catalog'
import { APP_REVIEW_STUB_KEY } from './audio-memo-review-stub'
import { providerModelProbe, type ProviderModelResponseFormat } from './provider-endpoints'
import {
  API_KEY_VALIDATION_TIMEOUT_MS,
  validateApiKey,
  type ApiKeyValidation,
  type ValidateApiKeyOptions,
} from './validate-key'

const dataModelsSchema = z.object({
  data: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1).optional(),
      display_name: z.string().min(1).optional(),
    }),
  ),
})

const googleModelsSchema = z.object({
  models: z.array(
    z.object({
      name: z.string().min(1),
      displayName: z.string().min(1).optional(),
    }),
  ),
  nextPageToken: z.string().optional(),
})

const ollamaModelsSchema = z.object({
  models: z.array(
    z.object({
      model: z.string().min(1).optional(),
      name: z.string().min(1).optional(),
    }),
  ),
})

/** A model returned by the configured provider's live listing endpoint. */
export interface DiscoveredProviderModel {
  /** Exact identifier sent verbatim to generation requests. */
  id: string
  /** Provider-supplied display name, falling back to the identifier. */
  label: string
}

export type ProviderModelListResult =
  | { status: 'success'; models: DiscoveredProviderModel[]; complete: boolean }
  | { status: 'invalid' }
  | { status: 'unreachable' }

export type ProviderModelValidation = 'available' | 'unavailable' | 'unverified'

/** Connection/key status plus an independent selected-model decision. */
export interface ProviderConnectionValidation {
  connection: ApiKeyValidation
  model: ProviderModelValidation
}

function uniqueModels(models: DiscoveredProviderModel[]): DiscoveredProviderModel[] {
  const seen = new Set<string>()
  return models.filter((model) => {
    if (seen.has(model.id)) return false
    seen.add(model.id)
    return true
  })
}

function parseModels(
  format: ProviderModelResponseFormat,
  input: unknown,
): { models: DiscoveredProviderModel[]; complete: boolean } | null {
  if (format === 'data') {
    const parsed = dataModelsSchema.safeParse(input)
    if (!parsed.success) return null
    return {
      models: uniqueModels(
        parsed.data.data.map((model) => ({
          id: model.id,
          label: model.display_name ?? model.name ?? model.id,
        })),
      ),
      complete: true,
    }
  }
  if (format === 'google') {
    const parsed = googleModelsSchema.safeParse(input)
    if (!parsed.success) return null
    return {
      models: uniqueModels(
        parsed.data.models.map((model) => {
          const id = model.name.replace(/^models\//u, '')
          return { id, label: model.displayName ?? id }
        }),
      ),
      complete: parsed.data.nextPageToken === undefined,
    }
  }
  const parsed = ollamaModelsSchema.safeParse(input)
  if (!parsed.success) return null
  const models = parsed.data.models.flatMap((model) => {
    const id = model.model ?? model.name
    return id === undefined ? [] : [{ id, label: model.name ?? id }]
  })
  return { models: uniqueModels(models), complete: true }
}

/**
 * Fetch and validate the configured provider's model list. Only identifiers
 * and display names are retained; malformed or non-decisive responses degrade
 * to `unreachable` so a gateway-specific response never becomes trusted state.
 */
export async function listProviderModels(
  provider: AiProviderId,
  apiKey: string,
  fetchFn: typeof fetch = fetch,
  baseUrl?: string,
): Promise<ProviderModelListResult> {
  const probe = providerModelProbe(provider, apiKey, baseUrl)
  const controller = new AbortController()
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort()
      reject(new DOMException('The provider model listing timed out.', 'TimeoutError'))
    }, API_KEY_VALIDATION_TIMEOUT_MS)
  })
  let response: Response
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
    return { status: 'unreachable' }
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId)
  }
  if (probe.invalidStatuses.includes(response.status)) {
    return { status: 'invalid' }
  }
  if (!response.ok) {
    return { status: 'unreachable' }
  }
  try {
    const parsed = parseModels(probe.format, await response.json())
    return parsed === null ? { status: 'unreachable' } : { status: 'success', ...parsed }
  } catch {
    return { status: 'unreachable' }
  }
}

/** Merge live models after curated recommendations, de-duplicated by exact id. */
export function mergeProviderModels(
  provider: AiProviderId,
  discovered: DiscoveredProviderModel[],
): AiModelOption[] {
  const curated = aiProvider(provider).models
  const ids = new Set(curated.map((model) => model.id))
  return [
    ...curated,
    ...discovered
      .filter((model) => !ids.has(model.id))
      .map((model) => ({ ...model, contextWindow: DEFAULT_CONTEXT_WINDOW })),
  ]
}

/**
 * Validate endpoint/key first, then check the selected model using the cheap
 * model-listing endpoint. A failed or unsupported listing does not undo a
 * successful connection decision; it reports the model as unverified.
 */
export async function validateProviderConnection(
  provider: AiProviderId,
  model: string,
  apiKey: string,
  fetchFn: typeof fetch = fetch,
  baseUrl?: string,
  options: ValidateApiKeyOptions = {},
): Promise<ProviderConnectionValidation> {
  if (apiKey === APP_REVIEW_STUB_KEY && options.acceptAppReviewStub !== false) {
    return { connection: 'valid', model: 'available' }
  }
  const connection = await validateApiKey(provider, apiKey, fetchFn, baseUrl, options)
  if (connection !== 'valid') {
    return { connection, model: 'unverified' }
  }
  const listing = await listProviderModels(provider, apiKey, fetchFn, baseUrl)
  if (listing.status === 'invalid') {
    return { connection: 'invalid', model: 'unverified' }
  }
  if (listing.status === 'unreachable') {
    return { connection: 'valid', model: 'unverified' }
  }
  return {
    connection: 'valid',
    model: listing.models.some((candidate) => candidate.id === model)
      ? 'available'
      : listing.complete
        ? 'unavailable'
        : 'unverified',
  }
}
