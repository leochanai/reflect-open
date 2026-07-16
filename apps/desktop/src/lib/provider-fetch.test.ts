import { beforeEach, describe, expect, it, vi } from 'vitest'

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

  it('maps strict Fetch redirects to the Tauri HTTP client', async () => {
    await providerFetch('https://gateway.example/v1/models', { redirect: 'error' })

    expect(tauriFetch).toHaveBeenCalledWith(
      'https://gateway.example/v1/models',
      expect.objectContaining({ redirect: 'error', maxRedirections: 0 }),
    )
  })
})
