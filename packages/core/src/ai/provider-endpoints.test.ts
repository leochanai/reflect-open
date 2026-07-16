import { describe, expect, it } from 'vitest'
import {
  providerAuthProbe,
  providerInferenceBaseUrl,
  providerModelProbe,
} from './provider-endpoints'

describe('provider endpoints', () => {
  it('splits the documented Ollama native base across auth, models, and inference', () => {
    expect(providerAuthProbe('ollama-cloud', 'key').url).toBe('https://ollama.com/api/ps')
    expect(providerModelProbe('ollama-cloud', 'key')).toMatchObject({
      url: 'https://ollama.com/api/tags',
      format: 'ollama',
    })
    expect(providerInferenceBaseUrl('ollama-cloud')).toBe('https://ollama.com/v1')
  })

  it.each([
    'https://ollama.com',
    'https://ollama.com/api',
    'https://ollama.com/v1',
  ])('accepts the common Ollama base form %s', (baseUrl) => {
    expect(providerAuthProbe('ollama-cloud', 'key', baseUrl).url).toBe(
      'https://ollama.com/api/ps',
    )
    expect(providerModelProbe('ollama-cloud', 'key', baseUrl).url).toBe(
      'https://ollama.com/api/tags',
    )
    expect(providerInferenceBaseUrl('ollama-cloud', baseUrl)).toBe('https://ollama.com/v1')
  })

  it('preserves a nested local Ollama prefix while switching protocols', () => {
    const baseUrl = 'http://localhost:11434/ollama/api'
    expect(providerAuthProbe('ollama-cloud', 'key', baseUrl).url).toBe(
      'http://localhost:11434/ollama/api/ps',
    )
    expect(providerModelProbe('ollama-cloud', 'key', baseUrl).url).toBe(
      'http://localhost:11434/ollama/api/tags',
    )
    expect(providerInferenceBaseUrl('ollama-cloud', baseUrl)).toBe(
      'http://localhost:11434/ollama/v1',
    )
  })

  it('leaves an arbitrary Ollama OpenAI-compatible gateway path unchanged', () => {
    const baseUrl = 'https://gateway.example/compat/ollama'
    expect(providerAuthProbe('ollama-cloud', 'key', baseUrl).url).toBe(
      'https://gateway.example/compat/ollama/models',
    )
    expect(providerModelProbe('ollama-cloud', 'key', baseUrl)).toMatchObject({
      url: 'https://gateway.example/compat/ollama/models',
      format: 'data',
    })
    expect(providerInferenceBaseUrl('ollama-cloud', baseUrl)).toBe(baseUrl)
  })

  it('preserves an arbitrary remote OpenAI-compatible /v1 gateway', () => {
    const baseUrl = 'https://gateway.example/compat/v1'
    expect(providerAuthProbe('ollama-cloud', 'key', baseUrl).url).toBe(
      'https://gateway.example/compat/v1/models',
    )
    expect(providerModelProbe('ollama-cloud', 'key', baseUrl)).toMatchObject({
      url: 'https://gateway.example/compat/v1/models',
      format: 'data',
    })
    expect(providerInferenceBaseUrl('ollama-cloud', baseUrl)).toBe(baseUrl)
  })

  it('keeps provider-specific authentication and model-list paths distinct', () => {
    expect(providerAuthProbe('openrouter', 'key').url).toBe('https://openrouter.ai/api/v1/key')
    expect(providerModelProbe('openrouter', 'key').url).toBe(
      'https://openrouter.ai/api/v1/models',
    )
    expect(providerAuthProbe('google', 'key').headers).toEqual({ 'x-goog-api-key': 'key' })
  })
})
