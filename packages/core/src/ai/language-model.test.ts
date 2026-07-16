import { generateText } from 'ai'
import { describe, expect, it } from 'vitest'
import type { AiProviderConfig } from '../settings/schema'
import {
  ANTHROPIC_DIRECT_BROWSER_ACCESS_HEADER,
  ANTHROPIC_DIRECT_BROWSER_ACCESS_VALUE,
} from './anthropic-headers'
import { languageModel } from './language-model'

interface RecordedCall {
  readonly url: string
  readonly headers: Headers
  readonly body: string | null
  readonly redirect: RequestRedirect | undefined
}

const ANTHROPIC_CONFIG: AiProviderConfig = {
  id: 'cfg-anthropic',
  provider: 'anthropic',
  model: 'claude-sonnet-5',
  keyHint: 'wxyz1',
}

const OPENAI_CONFIG: AiProviderConfig = {
  id: 'cfg-openai',
  provider: 'openai',
  model: 'gpt-5.6-terra',
  keyHint: 'wxyz1',
}

const OPENROUTER_CONFIG: AiProviderConfig = {
  id: 'cfg-openrouter',
  provider: 'openrouter',
  model: 'openrouter/auto',
  keyHint: 'wxyz1',
}

const DEEPSEEK_CONFIG: AiProviderConfig = {
  id: 'cfg-deepseek',
  provider: 'deepseek',
  model: 'deepseek-v4-pro',
  keyHint: 'wxyz1',
}

const OLLAMA_CLOUD_CONFIG: AiProviderConfig = {
  id: 'cfg-ollama-cloud',
  provider: 'ollama-cloud',
  model: 'gpt-oss:120b',
  keyHint: 'wxyz1',
}

function recordingAnthropicFetch(calls: RecordedCall[]): typeof fetch {
  return async (input, init) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? init.body : null,
      redirect: init?.redirect,
    })
    return new Response(
      JSON.stringify({
        id: 'msg_123',
        type: 'message',
        role: 'assistant',
        model: ANTHROPIC_CONFIG.model,
        content: [{ type: 'text', text: 'ok' }],
        stop_reason: 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }
}

function recordingOpenAiFetch(calls: RecordedCall[]): typeof fetch {
  return async (input, init) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? init.body : null,
      redirect: init?.redirect,
    })
    return new Response(
      JSON.stringify({
        id: 'resp_123',
        created_at: 0,
        model: OPENAI_CONFIG.model,
        output: [
          {
            type: 'message',
            role: 'assistant',
            id: 'msg_123',
            content: [{ type: 'output_text', text: 'ok', annotations: [] }],
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }
}

function recordingChatCompletionsFetch(calls: RecordedCall[], model: string): typeof fetch {
  return async (input, init) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? init.body : null,
      redirect: init?.redirect,
    })
    return new Response(
      JSON.stringify({
        id: 'chatcmpl_123',
        object: 'chat.completion',
        created: 0,
        model,
        choices: [
          {
            index: 0,
            message: { role: 'assistant', content: 'ok' },
            finish_reason: 'stop',
          },
        ],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }
}

describe('languageModel', () => {
  it('routes a GPT-5.6 model through OpenAI Responses', async () => {
    const calls: RecordedCall[] = []

    await generateText({
      model: languageModel(OPENAI_CONFIG, 'sk-test', recordingOpenAiFetch(calls)),
      prompt: 'hello',
      maxRetries: 0,
    })

    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe('https://api.openai.com/v1/responses')
    expect(calls[0]!.headers.get('Authorization')).toBe('Bearer sk-test')
    expect(calls[0]!.body).toContain('"model":"gpt-5.6-terra"')
  })

  it('routes Claude Sonnet 5 through Anthropic Messages with direct-browser access', async () => {
    const calls: RecordedCall[] = []

    await generateText({
      model: languageModel(ANTHROPIC_CONFIG, 'sk-ant-test', recordingAnthropicFetch(calls)),
      prompt: 'hello',
      maxRetries: 0,
    })

    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe('https://api.anthropic.com/v1/messages')
    expect(calls[0]!.body).toContain('"model":"claude-sonnet-5"')
    expect(calls[0]!.body).toContain('"max_tokens":128000')
    expect(calls[0]!.headers.get(ANTHROPIC_DIRECT_BROWSER_ACCESS_HEADER)).toBe(
      ANTHROPIC_DIRECT_BROWSER_ACCESS_VALUE,
    )
  })

  it('routes OpenRouter through its OpenAI-compatible chat endpoint', async () => {
    const calls: RecordedCall[] = []

    await generateText({
      model: languageModel(
        OPENROUTER_CONFIG,
        'sk-or-v1-test',
        recordingChatCompletionsFetch(calls, OPENROUTER_CONFIG.model),
      ),
      prompt: 'hello',
      maxRetries: 0,
    })

    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect(calls[0]!.headers.get('Authorization')).toBe('Bearer sk-or-v1-test')
    expect(calls[0]!.headers.get('HTTP-Referer')).toBe('https://reflect.app')
    expect(calls[0]!.headers.get('X-OpenRouter-Title')).toBe('Reflect')
  })

  it.each([
    [DEEPSEEK_CONFIG, 'sk-deepseek-test', 'https://api.deepseek.com/chat/completions'],
    [OLLAMA_CLOUD_CONFIG, 'ollama-test', 'https://ollama.com/v1/chat/completions'],
  ])('routes %s through its OpenAI-compatible chat endpoint', async (config, key, url) => {
    const calls: RecordedCall[] = []

    await generateText({
      model: languageModel(config, key, recordingChatCompletionsFetch(calls, config.model)),
      prompt: 'hello',
      maxRetries: 0,
    })

    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe(url)
    expect(calls[0]!.headers.get('Authorization')).toBe(`Bearer ${key}`)
    expect(calls[0]!.body).toContain(`"model":"${config.model}"`)
  })

  it('maps an Ollama native /api Base URL to its OpenAI-compatible /v1 sibling', async () => {
    const calls: RecordedCall[] = []
    const config: AiProviderConfig = {
      ...OLLAMA_CLOUD_CONFIG,
      baseUrl: 'http://localhost:11434/api',
    }

    await generateText({
      model: languageModel(
        config,
        'ollama-test',
        recordingChatCompletionsFetch(calls, config.model),
      ),
      prompt: 'hello',
      maxRetries: 0,
    })

    expect(calls[0]!.url).toBe('http://localhost:11434/v1/chat/completions')
  })

  it('uses Chat Completions for a custom OpenAI-compatible Base URL', async () => {
    const calls: RecordedCall[] = []
    const config: AiProviderConfig = {
      ...OPENAI_CONFIG,
      model: 'local-model',
      baseUrl: 'http://localhost:11434/v1',
    }

    await generateText({
      model: languageModel(config, 'local-key', recordingChatCompletionsFetch(calls, config.model)),
      prompt: 'hello',
      maxRetries: 0,
    })

    expect(calls[0]!.url).toBe('http://localhost:11434/v1/chat/completions')
    expect(calls[0]!.headers.get('Authorization')).toBe('Bearer local-key')
    expect(calls[0]!.redirect).toBe('error')
  })
})
