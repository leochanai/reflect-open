import type { AiProviderId } from '../settings/schema'
import { anthropicDirectBrowserAccessHeaders } from './anthropic-headers'
import { aiProvider } from './provider-catalog'

export type ProviderModelResponseFormat = 'data' | 'google' | 'ollama'

export interface ProviderEndpointProbe {
  url: string
  headers: Record<string, string>
  invalidStatuses: number[]
}

export interface ProviderModelEndpointProbe extends ProviderEndpointProbe {
  format: ProviderModelResponseFormat
}

interface ProviderEndpointDefinition {
  authPath: string
  modelsPath: string
  headers: (key: string) => Record<string, string>
  invalidStatuses: number[]
  format: ProviderModelResponseFormat
}

const DEFINITIONS: Record<AiProviderId, ProviderEndpointDefinition> = {
  openai: {
    authPath: 'models',
    modelsPath: 'models',
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    invalidStatuses: [401, 403],
    format: 'data',
  },
  anthropic: {
    authPath: 'models',
    modelsPath: 'models',
    headers: (key) => ({
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      ...anthropicDirectBrowserAccessHeaders(),
    }),
    invalidStatuses: [401, 403],
    format: 'data',
  },
  google: {
    authPath: 'models',
    modelsPath: 'models',
    headers: (key) => ({ 'x-goog-api-key': key }),
    invalidStatuses: [400, 401, 403],
    format: 'google',
  },
  openrouter: {
    authPath: 'key',
    modelsPath: 'models',
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    invalidStatuses: [401, 403],
    format: 'data',
  },
  deepseek: {
    authPath: 'models',
    modelsPath: 'models',
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    invalidStatuses: [401, 403],
    format: 'data',
  },
  'ollama-cloud': {
    authPath: 'models',
    modelsPath: 'models',
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    invalidStatuses: [401, 403],
    format: 'data',
  },
}

function endpointUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/u, '')}/${path.replace(/^\/+/, '')}`
}

/**
 * Resolve the root of a standard Ollama host from either its documented
 * native `/api` base, its known OpenAI-compatible `/v1` base, or a bare host.
 * A remote custom `/v1` path remains an arbitrary OpenAI-compatible gateway
 * and is not rewritten.
 */
function ollamaHostRoot(baseUrl: string): string | null {
  const parsed = new URL(baseUrl)
  const path = parsed.pathname.replace(/\/+$/u, '')
  const hostname = parsed.hostname.toLowerCase()
  const knownV1Host =
    hostname === 'ollama.com' || hostname === 'localhost' || hostname === '127.0.0.1'
  let rootPath: string
  if (path === '') {
    rootPath = ''
  } else if (path.endsWith('/api')) {
    rootPath = path.slice(0, -4)
  } else if (path.endsWith('/v1') && knownV1Host) {
    rootPath = path.slice(0, -3)
  } else {
    return null
  }
  parsed.pathname = rootPath || '/'
  return parsed.toString().replace(/\/$/u, '')
}

function configuredBaseUrl(provider: AiProviderId, baseUrl?: string): string {
  return baseUrl ?? aiProvider(provider).defaultBaseUrl
}

/** The inference base consumed by the AI SDK for a configured provider. */
export function providerInferenceBaseUrl(provider: AiProviderId, baseUrl?: string): string {
  const configured = configuredBaseUrl(provider, baseUrl)
  if (provider !== 'ollama-cloud') {
    return configured
  }
  const root = ollamaHostRoot(configured)
  return root === null ? configured : endpointUrl(root, 'v1')
}

/** A no-content endpoint that makes an authentication decision. */
export function providerAuthProbe(
  provider: AiProviderId,
  apiKey: string,
  baseUrl?: string,
): ProviderEndpointProbe {
  const definition = DEFINITIONS[provider]
  const configured = configuredBaseUrl(provider, baseUrl)
  if (provider === 'ollama-cloud') {
    const root = ollamaHostRoot(configured)
    if (root !== null) {
      return {
        url: endpointUrl(root, 'api/ps'),
        headers: definition.headers(apiKey),
        invalidStatuses: definition.invalidStatuses,
      }
    }
  }
  return {
    url: endpointUrl(configured, definition.authPath),
    headers: definition.headers(apiKey),
    invalidStatuses: definition.invalidStatuses,
  }
}

/** The provider-specific endpoint and response format used to discover models. */
export function providerModelProbe(
  provider: AiProviderId,
  apiKey: string,
  baseUrl?: string,
): ProviderModelEndpointProbe {
  const definition = DEFINITIONS[provider]
  const configured = configuredBaseUrl(provider, baseUrl)
  if (provider === 'ollama-cloud') {
    const root = ollamaHostRoot(configured)
    if (root !== null) {
      return {
        url: endpointUrl(root, 'api/tags'),
        headers: definition.headers(apiKey),
        invalidStatuses: definition.invalidStatuses,
        format: 'ollama',
      }
    }
  }
  return {
    url: endpointUrl(configured, definition.modelsPath),
    headers: definition.headers(apiKey),
    invalidStatuses: definition.invalidStatuses,
    format: definition.format,
  }
}
