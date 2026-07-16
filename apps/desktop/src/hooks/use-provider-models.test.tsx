import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useProviderModels } from './use-provider-models'

const providerFetch = vi.hoisted(() => vi.fn<typeof fetch>())
vi.mock('@/lib/provider-fetch', () => ({ providerFetch }))

afterEach(() => providerFetch.mockReset())

describe('useProviderModels', () => {
  it('merges discovered models after curated choices', async () => {
    providerFetch.mockResolvedValue(
      new Response(JSON.stringify({ data: [{ id: 'private-model', name: 'Private model' }] }), {
        status: 200,
      }),
    )
    const { result } = renderHook(() => useProviderModels('openai'))

    await act(async () => {
      await result.current.refresh({ provider: 'openai', apiKey: ' key ' })
    })

    expect(result.current.state).toBe('success')
    expect(result.current.models.at(-1)).toMatchObject({ id: 'private-model' })
  })

  it('discards a stale listing after inputs reset', async () => {
    let resolve!: (response: Response) => void
    providerFetch.mockReturnValue(new Promise((settle) => (resolve = settle)))
    const { result } = renderHook(() => useProviderModels('openai'))

    let refresh!: Promise<unknown>
    act(() => {
      refresh = result.current.refresh({ provider: 'openai', apiKey: 'key' })
    })
    await waitFor(() => expect(result.current.state).toBe('loading'))
    act(() => result.current.reset())
    resolve(new Response(JSON.stringify({ data: [{ id: 'stale' }] }), { status: 200 }))
    await act(async () => refresh)

    expect(result.current.state).toBe('idle')
    expect(result.current.models.some((model) => model.id === 'stale')).toBe(false)
  })
})
