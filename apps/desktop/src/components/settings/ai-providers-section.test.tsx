import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setBridge, settingsSchema, type AiProviderConfig, type Settings } from '@reflect/core'
import { SettingsProvider } from '@/providers/settings-provider'
import { applyAppLanguage } from '@/i18n/i18n'
import { resetOperations } from '@/lib/operations'
import { AiProvidersSection } from './ai-providers-section'

// The dialog verifies keys against the provider through this transport; the
// default per-test behavior is "key accepted".
const { providerFetchMock } = vi.hoisted(() => ({ providerFetchMock: vi.fn() }))
vi.mock('@/lib/provider-fetch', () => ({ providerFetch: providerFetchMock }))

// jsdom doesn't implement this; Radix Select scrolls the selected option into
// view when the listbox opens.
Element.prototype.scrollIntoView ??= () => {}

// jsdom doesn't implement ResizeObserver; cmdk uses it to observe the command
// list dimensions.
globalThis.ResizeObserver ??= class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

let stored: Record<string, unknown>
let saved: unknown[]
let secrets: Map<string, string>
let failSecretSet: boolean
let failSecretGet: boolean
let failLoad: boolean

function installFakeBridge(): void {
  saved = []
  secrets = new Map()
  failSecretSet = false
  failSecretGet = false
  failLoad = false
  setBridge({
    invoke: async (command, args) => {
      switch (command) {
        case 'settings_load':
          if (failLoad) {
            throw { kind: 'io', message: 'corrupt store' }
          }
          return stored
        case 'settings_save':
          saved.push(args['settings'])
          return null
        case 'secret_set':
          if (failSecretSet) {
            throw { kind: 'io', message: 'keychain locked' }
          }
          secrets.set(args['name'] as string, args['value'] as string)
          return null
        case 'secret_get':
          if (failSecretGet) {
            throw { kind: 'io', message: 'keychain locked' }
          }
          return secrets.get(args['name'] as string) ?? null
        case 'secret_delete':
          secrets.delete(args['name'] as string)
          return null
        default:
          return null
      }
    },
    listen: async () => () => {},
  })
}

let queryClient: QueryClient

function renderSection(): void {
  render(
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>
        <AiProvidersSection />
      </SettingsProvider>
    </QueryClientProvider>,
  )
}

/** The most recently persisted document, parsed. */
function lastSavedDoc(): Settings {
  return settingsSchema.parse(saved.at(-1))
}

function entry(overrides: Partial<AiProviderConfig>): AiProviderConfig {
  return {
    id: 'id',
    provider: 'anthropic',
    model: 'claude-opus-4-8',
    keyHint: 'wxyz1',
    ...overrides,
  }
}

/** Two configured entries with 'a' as the default. */
function twoStoredModels(): Record<string, unknown> {
  return {
    aiProviders: [
      entry({ id: 'a' }),
      entry({ id: 'b', provider: 'openai', model: 'gpt-5.5', keyHint: 'abcd2' }),
    ],
    defaultAiProviderId: 'a',
  }
}

function openDialog(): ReturnType<typeof within> {
  fireEvent.click(screen.getByRole('button', { name: /add provider/i }))
  return within(screen.getByRole('dialog', { name: 'Add AI provider' }))
}

const AVAILABLE_MODEL_IDS = [
  'gpt-5.6-sol',
  'gpt-5.5',
  'claude-opus-4-8',
  'claude-sonnet-5',
  'deepseek-v4-pro',
  'gpt-oss:120b',
  'private-model:latest',
]

function successfulProviderResponse(input: RequestInfo | URL): Response {
  const url = String(input)
  const body = url.endsWith('/api/tags')
    ? { models: AVAILABLE_MODEL_IDS.map((model) => ({ model, name: model })) }
    : url.includes('generativelanguage.googleapis.com')
      ? { models: AVAILABLE_MODEL_IDS.map((model) => ({ name: `models/${model}` })) }
      : url.endsWith('/models')
        ? { data: AVAILABLE_MODEL_IDS.map((id) => ({ id })) }
        : null
  return body === null
    ? new Response(null, { status: 200 })
    : new Response(JSON.stringify(body), { status: 200 })
}

beforeEach(() => {
  stored = {}
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  installFakeBridge()
  providerFetchMock.mockReset()
  providerFetchMock.mockImplementation(async (input) => successfulProviderResponse(input))
})

afterEach(() => {
  cleanup()
  setBridge(null)
  queryClient.clear()
  resetOperations()
})

describe('AiProvidersSection', () => {
  it('lists configured providers with their key hint and default badge', async () => {
    stored = twoStoredModels()
    renderSection()

    await waitFor(() =>
      expect(screen.getByText('Anthropic — Claude Opus 4.8')).toBeTruthy(),
    )
    expect(screen.getByText('OpenAI — GPT-5.5')).toBeTruthy()
    expect(screen.getByText(/wxyz1/)).toBeTruthy()
    expect(screen.getByText(/abcd2/)).toBeTruthy()
    expect(screen.getByText('Default')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Make default' })).toBeTruthy()
  })

  it('localizes the integrated custom endpoint and connection action', async () => {
    applyAppLanguage('zh-CN')
    stored = {
      aiProviders: [entry({ baseUrl: 'http://localhost:11434/v1' })],
      defaultAiProviderId: 'id',
    }
    renderSection()

    expect(
      await screen.findByText('自定义端点 http://localhost:11434/v1'),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: '检测连接' })).toBeTruthy()
  })

  it('adds a model: key verified, then keychain + settings entry', async () => {
    renderSection()
    await waitFor(() => expect(screen.getByText(/No AI providers configured/)).toBeTruthy())

    const dialog = openDialog()
    // Keyboard-driven (the pointer path needs capture APIs jsdom lacks);
    // options render in a portal, so they're queried from screen.
    fireEvent.keyDown(dialog.getByRole('combobox', { name: 'Provider' }), { key: 'ArrowDown' })
    fireEvent.keyDown(await screen.findByRole('option', { name: 'Anthropic' }), { key: 'Enter' })
    fireEvent.click(dialog.getByRole('combobox', { name: 'Default model' }))
    fireEvent.click(await screen.findByRole('option', { name: /Claude Sonnet 5/ }))
    fireEvent.change(dialog.getByLabelText('API key'), {
      target: { value: 'sk-ant-test-wxyz1' },
    })
    fireEvent.click(dialog.getByRole('button', { name: 'Add provider' }))

    await waitFor(() => expect(saved).toHaveLength(1))
    const doc = lastSavedDoc()
    const [added] = doc.aiProviders
    expect(added).toMatchObject({
      provider: 'anthropic',
      model: 'claude-sonnet-5',
      keyHint: 'wxyz1',
    })
    // The first entry becomes the default automatically.
    expect(doc.defaultAiProviderId).toBe(added!.id)
    // The key was verified against the provider before being stored.
    expect(providerFetchMock).toHaveBeenCalledWith(
      'https://api.anthropic.com/v1/models',
      expect.objectContaining({ method: 'GET' }),
    )
    // The full key reached the keychain (and only the keychain).
    expect(secrets.get(`ai-api-key:${added!.id}`)).toBe('sk-ant-test-wxyz1')
    expect(JSON.stringify(saved)).not.toContain('sk-ant-test-wxyz1')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('offers OpenRouter, DeepSeek, and Ollama Cloud in the provider picker', async () => {
    renderSection()
    await waitFor(() => expect(screen.getByText(/No AI providers configured/)).toBeTruthy())

    const dialog = openDialog()
    fireEvent.keyDown(dialog.getByRole('combobox', { name: 'Provider' }), { key: 'ArrowDown' })

    expect(await screen.findByRole('option', { name: 'OpenRouter' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'DeepSeek' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Ollama Cloud' })).toBeTruthy()
  })

  it('refreshes Ollama models through /api/tags and merges a live-only model', async () => {
    renderSection()
    await waitFor(() => expect(screen.getByText(/No AI providers configured/)).toBeTruthy())

    const dialog = openDialog()
    fireEvent.keyDown(dialog.getByRole('combobox', { name: 'Provider' }), { key: 'ArrowDown' })
    fireEvent.keyDown(await screen.findByRole('option', { name: 'Ollama Cloud' }), {
      key: 'Enter',
    })
    fireEvent.change(dialog.getByLabelText('Base URL (optional)'), {
      target: { value: 'https://ollama.com/api' },
    })
    fireEvent.change(dialog.getByLabelText('API key'), { target: { value: 'ollama-key' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Refresh models' }))

    await waitFor(() => expect(dialog.getByRole('status').textContent).toContain('Loaded 7'))
    expect(providerFetchMock).toHaveBeenCalledWith(
      'https://ollama.com/api/tags',
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Bearer ollama-key' },
      }),
    )
    fireEvent.click(dialog.getByRole('combobox', { name: 'Default model' }))
    fireEvent.click(await screen.findByRole('option', { name: /private-model:latest/ }))
    expect(saved).toEqual([])
    expect(dialog.queryByText(/will be sent directly to this custom endpoint/i)).toBeNull()

    fireEvent.click(dialog.getByRole('button', { name: 'Add provider' }))

    await waitFor(() => expect(saved).toHaveLength(1))
    expect(lastSavedDoc().aiProviders[0]).toMatchObject({
      provider: 'ollama-cloud',
      model: 'private-model:latest',
    })
    expect(lastSavedDoc().aiProviders[0]!.baseUrl).toBeUndefined()
    expect(providerFetchMock).toHaveBeenCalledWith(
      'https://ollama.com/api/ps',
      expect.objectContaining({ method: 'GET' }),
    )
  })

  it('tests a saved custom endpoint without changing settings or the key', async () => {
    stored = {
      aiProviders: [
        entry({
          id: 'deepseek-local',
          provider: 'deepseek',
          model: 'deepseek-v4-pro',
          baseUrl: 'http://localhost:11434/v1',
        }),
      ],
      defaultAiProviderId: 'deepseek-local',
    }
    secrets.set('ai-api-key:deepseek-local', 'sk-saved-deepseek')
    renderSection()

    fireEvent.click(await screen.findByRole('button', { name: 'Test connection' }))

    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Connection successful.'))
    expect(providerFetchMock).toHaveBeenCalledWith(
      'http://localhost:11434/v1/models',
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Bearer sk-saved-deepseek' },
      }),
    )
    expect(saved).toEqual([])
    expect(secrets.get('ai-api-key:deepseek-local')).toBe('sk-saved-deepseek')
  })

  it('reports a saved key rejected by the provider', async () => {
    stored = twoStoredModels()
    secrets.set('ai-api-key:a', 'sk-rejected')
    providerFetchMock.mockResolvedValue(new Response(null, { status: 401 }))
    renderSection()

    fireEvent.click((await screen.findAllByRole('button', { name: 'Test connection' }))[0]!)

    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe('API key is missing or invalid.'),
    )
    expect(saved).toEqual([])
  })

  it('distinguishes a missing selected model from a valid connection', async () => {
    stored = {
      aiProviders: [entry({ id: 'retired', model: 'retired-model' })],
      defaultAiProviderId: 'retired',
    }
    secrets.set('ai-api-key:retired', 'sk-valid')
    renderSection()

    fireEvent.click(await screen.findByRole('button', { name: 'Test connection' }))

    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(
        'Connection successful, but the selected model was not found.',
      ),
    )
    expect(providerFetchMock).toHaveBeenCalledTimes(2)
    expect(saved).toEqual([])
  })

  it('really probes a saved App Review demo key instead of reporting canned success', async () => {
    stored = twoStoredModels()
    secrets.set('ai-api-key:a', 'sk-demo')
    providerFetchMock.mockResolvedValue(new Response(null, { status: 401 }))
    renderSection()

    fireEvent.click((await screen.findAllByRole('button', { name: 'Test connection' }))[0]!)

    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe('API key is missing or invalid.'),
    )
    expect(providerFetchMock).toHaveBeenCalledTimes(1)
    expect(saved).toEqual([])
  })

  it('reports a missing saved key without making a provider request', async () => {
    stored = twoStoredModels()
    renderSection()

    fireEvent.click((await screen.findAllByRole('button', { name: 'Test connection' }))[0]!)

    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe('API key is missing or invalid.'),
    )
    expect(providerFetchMock).not.toHaveBeenCalled()
    expect(saved).toEqual([])
  })

  it('reports an unreachable provider and leaves the test retryable', async () => {
    stored = twoStoredModels()
    secrets.set('ai-api-key:a', 'sk-offline')
    providerFetchMock.mockRejectedValue(new TypeError('offline'))
    renderSection()

    const testButton = (await screen.findAllByRole('button', { name: 'Test connection' }))[0]!
    fireEvent.click(testButton)

    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toMatch(/Unable to test the connection/),
    )
    expect((testButton as HTMLButtonElement).disabled).toBe(false)
    expect(saved).toEqual([])
  })

  it('names Keychain access as a recovery step when the saved key cannot be read', async () => {
    stored = twoStoredModels()
    failSecretGet = true
    renderSection()

    fireEvent.click((await screen.findAllByRole('button', { name: 'Test connection' }))[0]!)

    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toMatch(/Check Keychain access/),
    )
    expect(providerFetchMock).not.toHaveBeenCalled()
    expect(saved).toEqual([])
  })

  it('ignores duplicate connection tests while a probe is in flight', async () => {
    stored = twoStoredModels()
    secrets.set('ai-api-key:a', 'sk-slow')
    let resolveProbe!: (response: Response) => void
    providerFetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        resolveProbe = resolve
      }),
    )
    providerFetchMock.mockResolvedValueOnce(
      successfulProviderResponse('https://api.anthropic.com/v1/models'),
    )
    renderSection()

    const testButton = (await screen.findAllByRole('button', { name: 'Test connection' }))[0]!
    fireEvent.click(testButton)
    expect(await screen.findByRole('button', { name: 'Testing…' })).toBeTruthy()
    fireEvent.click(testButton)
    expect(providerFetchMock).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveProbe(new Response(null, { status: 200 }))
    })
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Connection successful.'))
  })

  it('normalizes, verifies, and stores a custom Base URL without storing the key', async () => {
    renderSection()
    await waitFor(() => expect(screen.getByText(/No AI providers configured/)).toBeTruthy())

    const dialog = openDialog()
    fireEvent.change(dialog.getByLabelText('Base URL (optional)'), {
      target: { value: ' https://gateway.example:8443/openai/v1/ ' },
    })
    fireEvent.change(dialog.getByLabelText('API key'), {
      target: { value: 'sk-custom-test-wxyz1' },
    })
    fireEvent.click(dialog.getByRole('button', { name: 'Add provider' }))

    await waitFor(() => expect(saved).toHaveLength(1))
    expect(lastSavedDoc().aiProviders[0]).toMatchObject({
      provider: 'openai',
      baseUrl: 'https://gateway.example:8443/openai/v1',
      keyHint: 'wxyz1',
    })
    expect(providerFetchMock).toHaveBeenCalledWith(
      'https://gateway.example:8443/openai/v1/models',
      expect.objectContaining({ method: 'GET' }),
    )
    expect(JSON.stringify(saved)).not.toContain('sk-custom-test-wxyz1')
  })

  it('rejects remote cleartext Base URLs before probing or storing a key', async () => {
    renderSection()
    await waitFor(() => expect(screen.getByText(/No AI providers configured/)).toBeTruthy())

    const dialog = openDialog()
    fireEvent.change(dialog.getByLabelText('Base URL (optional)'), {
      target: { value: 'http://192.168.1.20:11434/v1' },
    })
    fireEvent.change(dialog.getByLabelText('API key'), { target: { value: 'sk-local' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Add provider' }))

    await waitFor(() =>
      expect(dialog.getByText(/HTTP only for localhost/i)).toBeTruthy(),
    )
    expect(dialog.queryByText(/will be sent directly/i)).toBeNull()
    expect(providerFetchMock).not.toHaveBeenCalled()
    expect(secrets.size).toBe(0)
    expect(saved).toEqual([])
  })

  it('rejects a key the provider turns down, storing nothing', async () => {
    providerFetchMock.mockResolvedValue(new Response(null, { status: 401 }))
    renderSection()
    await waitFor(() => expect(screen.getByText(/No AI providers configured/)).toBeTruthy())

    const dialog = openDialog()
    fireEvent.change(dialog.getByLabelText('API key'), { target: { value: 'sk-typo' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Add provider' }))

    await waitFor(() =>
      expect(dialog.getByRole('alert').textContent).toMatch(/rejected this API key/i),
    )
    expect(secrets.size).toBe(0)
    expect(saved).toEqual([])
  })

  it('lets the user cancel a pending probe without saving when it resolves later', async () => {
    let resolveProbe!: (response: Response) => void
    providerFetchMock.mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveProbe = resolve
      }),
    )
    renderSection()
    await waitFor(() => expect(screen.getByText(/No AI providers configured/)).toBeTruthy())

    const dialog = openDialog()
    fireEvent.change(dialog.getByLabelText('API key'), { target: { value: 'sk-cancelled' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Add provider' }))
    await waitFor(() => expect(providerFetchMock).toHaveBeenCalledTimes(1))

    const cancel = dialog.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement
    expect(cancel.disabled).toBe(false)
    fireEvent.click(cancel)
    expect(screen.queryByRole('dialog')).toBeNull()

    await act(async () => {
      resolveProbe(new Response(null, { status: 200 }))
    })
    expect(secrets.size).toBe(0)
    expect(saved).toEqual([])
  })

  it('offers save-anyway when the provider cannot be reached', async () => {
    providerFetchMock.mockRejectedValue(new TypeError('offline'))
    renderSection()
    await waitFor(() => expect(screen.getByText(/No AI providers configured/)).toBeTruthy())

    const dialog = openDialog()
    fireEvent.change(dialog.getByLabelText('API key'), { target: { value: 'sk-offline-key' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Add provider' }))

    // First submit downgrades to an explicit unverified save, not a block.
    await waitFor(() => expect(dialog.getByRole('alert').textContent).toMatch(/reach OpenAI/))
    expect(saved).toEqual([])

    fireEvent.click(dialog.getByRole('button', { name: 'Save anyway' }))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(secrets.size).toBe(1)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('a failed keychain write keeps the dialog open and persists nothing', async () => {
    renderSection()
    await waitFor(() => expect(screen.getByText(/No AI providers configured/)).toBeTruthy())
    failSecretSet = true

    const dialog = openDialog()
    fireEvent.change(dialog.getByLabelText('API key'), { target: { value: 'sk-test' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Add provider' }))

    await waitFor(() => expect(dialog.getByRole('alert').textContent).toBe('keychain locked'))
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(saved).toEqual([])
    expect(secrets.size).toBe(0)
  })

  it('refuses to add when the settings store failed to load (no orphaned key)', async () => {
    failLoad = true
    renderSection()
    await waitFor(() => expect(screen.getByText(/No AI providers configured/)).toBeTruthy())

    const dialog = openDialog()
    fireEvent.change(dialog.getByLabelText('API key'), { target: { value: 'sk-test' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Add provider' }))

    // A session-only entry would vanish on restart, stranding the key in the
    // keychain with no UI to delete it — so the key must never be stored.
    await waitFor(() =>
      expect(dialog.getByRole('alert').textContent).toMatch(/could not be loaded/i),
    )
    expect(secrets.size).toBe(0)
    expect(saved).toEqual([])
  })

  it('removes a model, deletes its secret, and promotes the next default', async () => {
    stored = twoStoredModels()
    secrets.set('ai-api-key:a', 'sk-a')
    renderSection()
    await waitFor(() =>
      expect(screen.getByText('Anthropic — Claude Opus 4.8')).toBeTruthy(),
    )

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Anthropic — Claude Opus 4.8' }),
    )

    await waitFor(() =>
      expect(lastSavedDoc()).toMatchObject({
        aiProviders: [entry({ id: 'b', provider: 'openai', model: 'gpt-5.5', keyHint: 'abcd2' })],
        defaultAiProviderId: 'b',
      }),
    )
    expect(secrets.has('ai-api-key:a')).toBe(false)
  })

  it('overlapping removes both land instead of clobbering each other', async () => {
    stored = twoStoredModels()
    secrets.set('ai-api-key:a', 'sk-a')
    secrets.set('ai-api-key:b', 'sk-b')
    renderSection()
    await waitFor(() =>
      expect(screen.getByText('Anthropic — Claude Opus 4.8')).toBeTruthy(),
    )

    // Both removes fire in the same tick; each suspends on its keychain
    // delete, so each settings update applies after the other's snapshot
    // went stale. A snapshot-based write would leave one row behind with
    // its key already gone from the keychain.
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Anthropic — Claude Opus 4.8' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Remove OpenAI — GPT-5.5' }))

    await waitFor(() =>
      expect(lastSavedDoc()).toMatchObject({ aiProviders: [], defaultAiProviderId: null }),
    )
    expect(secrets.size).toBe(0)
  })

  it('make default moves the id', async () => {
    stored = twoStoredModels()
    renderSection()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Make default' })).toBeTruthy(),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Make default' }))

    await waitFor(() => expect(lastSavedDoc().defaultAiProviderId).toBe('b'))
    expect(lastSavedDoc().aiProviders).toHaveLength(2)
  })

  it('traps Tab inside the dialog', async () => {
    renderSection()
    await waitFor(() => expect(screen.getByText(/No AI providers configured/)).toBeTruthy())

    const dialog = openDialog()
    const submitButton = dialog.getByRole('button', { name: 'Add provider' })
    submitButton.focus()
    fireEvent.keyDown(submitButton, { key: 'Tab' })

    // From the last control, Tab wraps to the first instead of escaping
    // into the settings page behind the modal.
    expect(document.activeElement).toBe(dialog.getByLabelText('Provider'))
  })

  it('falls back to the first entry when the default id dangles', async () => {
    stored = { ...twoStoredModels(), defaultAiProviderId: 'gone' }
    renderSection()

    await waitFor(() => expect(screen.getByText('Default')).toBeTruthy())
    // The badge lands on the first row; the second still offers "Make default".
    expect(screen.getByRole('button', { name: 'Make default' })).toBeTruthy()
  })
})
