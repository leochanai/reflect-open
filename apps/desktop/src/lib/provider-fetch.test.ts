import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { hasBridge, tauriFetch } = vi.hoisted(() => ({
  hasBridge: vi.fn(),
  tauriFetch: vi.fn(),
}))

vi.mock('@reflect/core', () => ({ hasBridge }))
vi.mock('@tauri-apps/plugin-http', () => ({ fetch: tauriFetch }))

import { providerFetch } from './provider-fetch'

describe('providerFetch', () => {
  beforeEach(() => {
    hasBridge.mockReturnValue(true)
    tauriFetch.mockReset()
    tauriFetch.mockResolvedValue(new Response(null, { status: 200 }))
  })

  afterEach(() => {
    Reflect.deleteProperty(window, '__reflectDev')
    vi.unstubAllGlobals()
  })

  it('maps strict Fetch redirects to the Tauri HTTP client', async () => {
    await providerFetch('https://gateway.example/v1/models', { redirect: 'error' })

    expect(tauriFetch).toHaveBeenCalledWith(
      'https://gateway.example/v1/models',
      expect.objectContaining({ redirect: 'error', maxRedirections: 0 }),
    )
  })

  it('uses browser fetch when a dev bridge exists without a Tauri shell', async () => {
    const browserFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }))
    vi.stubGlobal('fetch', browserFetch)
    Object.assign(window, { __reflectDev: {} })

    await providerFetch('http://localhost:11434/v1/models', { redirect: 'error' })

    expect(browserFetch).toHaveBeenCalledWith('http://localhost:11434/v1/models', {
      redirect: 'error',
    })
    expect(tauriFetch).not.toHaveBeenCalled()
  })

  it('uses browser fetch when no IPC bridge exists', async () => {
    const browserFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }))
    vi.stubGlobal('fetch', browserFetch)
    hasBridge.mockReturnValue(false)

    await providerFetch('https://api.example/v1/models')

    expect(browserFetch).toHaveBeenCalledWith('https://api.example/v1/models', undefined)
    expect(tauriFetch).not.toHaveBeenCalled()
  })
})
