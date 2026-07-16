import { afterEach, describe, expect, it, vi } from 'vitest'
import { APP_REVIEW_STUB_KEY } from './audio-memo-review-stub'
import { API_KEY_VALIDATION_TIMEOUT_MS, validateApiKey } from './validate-key'

function fetchReturning(status: number): typeof fetch {
  return async () => new Response(null, { status })
}

const fetchThrowing: typeof fetch = async () => {
  throw new TypeError('network down')
}

afterEach(() => {
  vi.useRealTimers()
})

describe('validateApiKey', () => {
  it('sends the provider-specific auth headers to the model-listing endpoint', async () => {
    const calls: {
      url: string
      headers: Record<string, string>
      redirect: RequestRedirect | undefined
    }[] = []
    const recordingFetch: typeof fetch = async (input, init) => {
      calls.push({
        url: String(input),
        headers: (init?.headers ?? {}) as Record<string, string>,
        redirect: init?.redirect,
      })
      return new Response(null, { status: 200 })
    }

    await validateApiKey('openai', 'sk-test', recordingFetch)
    await validateApiKey('anthropic', 'sk-ant-test', recordingFetch)
    await validateApiKey('google', 'AIza-test', recordingFetch)
    await validateApiKey('openrouter', 'sk-or-v1-test', recordingFetch)
    await validateApiKey('deepseek', 'sk-deepseek-test', recordingFetch)
    await validateApiKey('ollama-cloud', 'ollama-test', recordingFetch)

    expect(calls[0]!.url).toBe('https://api.openai.com/v1/models')
    expect(calls[0]!.headers['Authorization']).toBe('Bearer sk-test')
    expect(calls[1]!.url).toBe('https://api.anthropic.com/v1/models')
    expect(calls[1]!.headers['x-api-key']).toBe('sk-ant-test')
    expect(calls[1]!.headers['anthropic-version']).toBe('2023-06-01')
    expect(calls[2]!.url).toBe('https://generativelanguage.googleapis.com/v1beta/models')
    expect(calls[2]!.headers['x-goog-api-key']).toBe('AIza-test')
    expect(calls[3]!.url).toBe('https://openrouter.ai/api/v1/key')
    expect(calls[3]!.headers['Authorization']).toBe('Bearer sk-or-v1-test')
    expect(calls[4]!.url).toBe('https://api.deepseek.com/models')
    expect(calls[4]!.headers['Authorization']).toBe('Bearer sk-deepseek-test')
    expect(calls[5]!.url).toBe('https://ollama.com/api/ps')
    expect(calls[5]!.headers['Authorization']).toBe('Bearer ollama-test')
    expect(calls.every((call) => call.redirect === 'error')).toBe(true)
  })

  it('probes a custom Base URL instead of the provider default', async () => {
    const calls: string[] = []
    const recordingFetch: typeof fetch = async (input) => {
      calls.push(String(input))
      return new Response(null, { status: 200 })
    }

    await validateApiKey(
      'openai',
      'sk-test',
      recordingFetch,
      'https://gateway.example:8443/openai/v1',
    )
    await validateApiKey(
      'ollama-cloud',
      'ollama',
      recordingFetch,
      'http://localhost:11434/v1',
    )

    expect(calls).toEqual([
      'https://gateway.example:8443/openai/v1/models',
      'http://localhost:11434/v1/models',
    ])
  })

  it('reads an ok response as valid', async () => {
    expect(await validateApiKey('openai', 'sk-test', fetchReturning(200))).toBe('valid')
  })

  it('accepts the App Review demo key without probing the provider', async () => {
    expect(await validateApiKey('openai', APP_REVIEW_STUB_KEY, fetchThrowing)).toBe('valid')
  })

  it('can require a real probe for a saved App Review demo key', async () => {
    expect(
      await validateApiKey('openai', APP_REVIEW_STUB_KEY, fetchReturning(401), undefined, {
        acceptAppReviewStub: false,
      }),
    ).toBe('invalid')
  })

  it('reads an auth rejection as invalid', async () => {
    expect(await validateApiKey('openai', 'sk-test', fetchReturning(401))).toBe('invalid')
    expect(await validateApiKey('anthropic', 'sk-test', fetchReturning(403))).toBe('invalid')
    // Gemini reports malformed keys as 400.
    expect(await validateApiKey('google', 'bad', fetchReturning(400))).toBe('invalid')
    expect(await validateApiKey('openrouter', 'sk-or-v1-test', fetchReturning(401))).toBe(
      'invalid',
    )
  })

  it('reads anything that is not an auth decision as unreachable', async () => {
    expect(await validateApiKey('openai', 'sk-test', fetchReturning(500))).toBe('unreachable')
    expect(await validateApiKey('openai', 'sk-test', fetchReturning(429))).toBe('unreachable')
    expect(await validateApiKey('openai', 'sk-test', fetchThrowing)).toBe('unreachable')
  })

  it('settles a stalled provider probe as unreachable after the timeout', async () => {
    vi.useFakeTimers()
    const stalledFetch: typeof fetch = async () => new Promise<Response>(() => {})

    const validation = validateApiKey('openai', 'sk-test', stalledFetch)
    await vi.advanceTimersByTimeAsync(API_KEY_VALIDATION_TIMEOUT_MS)

    await expect(validation).resolves.toBe('unreachable')
  })
})
