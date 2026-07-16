import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_KEY_VALIDATION_TIMEOUT_MS } from './validate-key'
import {
  listProviderModels,
  mergeProviderModels,
  validateProviderConnection,
} from './model-discovery'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

afterEach(() => vi.useRealTimers())

describe('listProviderModels', () => {
  it('parses and de-duplicates OpenAI-compatible data responses', async () => {
    const result = await listProviderModels('deepseek', 'key', async () =>
      jsonResponse({
        data: [
          { id: 'deepseek-chat', name: 'DeepSeek Chat' },
          { id: 'deepseek-reasoner' },
          { id: 'deepseek-chat' },
        ],
      }),
    )
    expect(result).toEqual({
      status: 'success',
      complete: true,
      models: [
        { id: 'deepseek-chat', label: 'DeepSeek Chat' },
        { id: 'deepseek-reasoner', label: 'deepseek-reasoner' },
      ],
    })
  })

  it('normalizes Gemini model resource names', async () => {
    const result = await listProviderModels('google', 'key', async () =>
      jsonResponse({ models: [{ name: 'models/gemini-private', displayName: 'Gemini Private' }] }),
    )
    expect(result).toEqual({
      status: 'success',
      complete: true,
      models: [{ id: 'gemini-private', label: 'Gemini Private' }],
    })
  })

  it('uses the native Ollama tags response and exact model ids', async () => {
    const calls: string[] = []
    const result = await listProviderModels('ollama-cloud', 'key', async (input) => {
      calls.push(String(input))
      return jsonResponse({ models: [{ name: 'gpt-oss:120b', model: 'gpt-oss:120b' }] })
    }, 'https://ollama.com/api')
    expect(calls).toEqual(['https://ollama.com/api/tags'])
    expect(result).toEqual({
      status: 'success',
      complete: true,
      models: [{ id: 'gpt-oss:120b', label: 'gpt-oss:120b' }],
    })
  })

  it('distinguishes rejected credentials from an unusable listing response', async () => {
    await expect(
      listProviderModels('openai', 'bad', async () => jsonResponse({}, 401)),
    ).resolves.toEqual({ status: 'invalid' })
    await expect(
      listProviderModels('openai', 'key', async () => jsonResponse({ unexpected: true })),
    ).resolves.toEqual({ status: 'unreachable' })
  })

  it('settles a stalled model listing instead of leaving refresh spinning', async () => {
    vi.useFakeTimers()
    const listing = listProviderModels(
      'openai',
      'key',
      async () => new Promise<Response>(() => {}),
    )
    await vi.advanceTimersByTimeAsync(API_KEY_VALIDATION_TIMEOUT_MS)
    await expect(listing).resolves.toEqual({ status: 'unreachable' })
  })
})

describe('mergeProviderModels', () => {
  it('keeps curated recommendations first and appends live-only ids', () => {
    const merged = mergeProviderModels('ollama-cloud', [
      { id: 'gpt-oss:120b', label: 'duplicate' },
      { id: 'private-model:latest', label: 'Private model' },
    ])
    expect(merged[0]!.id).toBe('gpt-oss:120b')
    expect(merged.at(-1)).toMatchObject({
      id: 'private-model:latest',
      label: 'Private model',
    })
  })
})

describe('validateProviderConnection', () => {
  it('reports endpoint/key and selected-model availability independently', async () => {
    const responses = [
      new Response(null, { status: 200 }),
      jsonResponse({ data: [{ id: 'wanted-model' }] }),
    ]
    const fetchFn: typeof fetch = async () => responses.shift()!
    await expect(
      validateProviderConnection('openai', 'wanted-model', 'key', fetchFn),
    ).resolves.toEqual({ connection: 'valid', model: 'available' })
  })

  it('does not call a model listing after authentication is rejected', async () => {
    let calls = 0
    const fetchFn: typeof fetch = async () => {
      calls += 1
      return new Response(null, { status: 401 })
    }
    await expect(
      validateProviderConnection('openai', 'wanted-model', 'bad', fetchFn),
    ).resolves.toEqual({ connection: 'invalid', model: 'unverified' })
    expect(calls).toBe(1)
  })

  it('keeps a successful connection when model listing cannot be parsed', async () => {
    const responses = [
      new Response(null, { status: 200 }),
      jsonResponse({ unexpected: true }),
    ]
    const fetchFn: typeof fetch = async () => responses.shift()!
    await expect(
      validateProviderConnection('openai', 'wanted-model', 'key', fetchFn),
    ).resolves.toEqual({ connection: 'valid', model: 'unverified' })
  })

  it('does not reject a Gemini model when the listing has another page', async () => {
    const responses = [
      new Response(null, { status: 200 }),
      jsonResponse({
        models: [{ name: 'models/first-page-model' }],
        nextPageToken: 'more-models',
      }),
    ]
    const fetchFn: typeof fetch = async () => responses.shift()!
    await expect(
      validateProviderConnection('google', 'later-page-model', 'key', fetchFn),
    ).resolves.toEqual({ connection: 'valid', model: 'unverified' })
  })

  it('reports a missing selected model without calling generation', async () => {
    const responses = [
      new Response(null, { status: 200 }),
      jsonResponse({ models: [{ model: 'another-model', name: 'another-model' }] }),
    ]
    const calls: string[] = []
    const fetchFn: typeof fetch = async (input) => {
      calls.push(String(input))
      return responses.shift()!
    }
    await expect(
      validateProviderConnection(
        'ollama-cloud',
        'wanted-model',
        'key',
        fetchFn,
        'http://localhost:11434/api',
      ),
    ).resolves.toEqual({ connection: 'valid', model: 'unavailable' })
    expect(calls).toEqual([
      'http://localhost:11434/api/ps',
      'http://localhost:11434/api/tags',
    ])
  })
})
