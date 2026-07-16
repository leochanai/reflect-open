import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAddAiProviderSubmit } from './use-add-ai-provider-submit'
import type { NewAiProvider } from './use-ai-providers'

const providerFetch = vi.hoisted(() => vi.fn<typeof fetch>())
vi.mock('@/lib/provider-fetch', () => ({ providerFetch }))

const DRAFT: NewAiProvider = {
  provider: 'openai',
  model: 'gpt-5.6-sol',
  apiKey: 'sk-test-key',
  isDefault: false,
}

afterEach(() => {
  providerFetch.mockReset()
})

function deferredProbe(): {
  promise: Promise<Response>
  resolve: (response: Response) => void
} {
  let resolve!: (response: Response) => void
  const promise = new Promise<Response>((settle) => {
    resolve = settle
  })
  return { promise, resolve }
}

describe('useAddAiProviderSubmit stale probes', () => {
  it('does not save after the form unmounts while validation is pending', async () => {
    const probe = deferredProbe()
    providerFetch.mockReturnValue(probe.promise)
    const onAdd = vi.fn<() => Promise<void>>().mockResolvedValue(undefined)
    const onDone = vi.fn()
    const { result, unmount } = renderHook(() =>
      useAddAiProviderSubmit({ onAdd, onDone }),
    )

    let submission!: Promise<void>
    act(() => {
      submission = result.current.submit(DRAFT)
    })
    await waitFor(() => expect(providerFetch).toHaveBeenCalledTimes(1))
    unmount()
    probe.resolve(new Response(null, { status: 200 }))
    await submission

    expect(onAdd).not.toHaveBeenCalled()
    expect(onDone).not.toHaveBeenCalled()
  })

  it('ignores an old validation result after provider inputs change', async () => {
    const probe = deferredProbe()
    providerFetch.mockReturnValue(probe.promise)
    const onAdd = vi.fn<() => Promise<void>>().mockResolvedValue(undefined)
    const onDone = vi.fn()
    const { result } = renderHook(() => useAddAiProviderSubmit({ onAdd, onDone }))

    let submission!: Promise<void>
    act(() => {
      submission = result.current.submit(DRAFT)
    })
    await waitFor(() => expect(providerFetch).toHaveBeenCalledTimes(1))
    act(() => {
      result.current.resetUnverified()
    })
    probe.resolve(new Response(null, { status: 200 }))
    await act(async () => {
      await submission
    })

    expect(onAdd).not.toHaveBeenCalled()
    expect(onDone).not.toHaveBeenCalled()
    expect(result.current.unverified).toBe(false)
  })

  it('reports a missing model separately and saves only after explicit confirmation', async () => {
    providerFetch
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [{ id: 'another-model' }] }), { status: 200 }),
      )
    const onAdd = vi.fn<() => Promise<void>>().mockResolvedValue(undefined)
    const onDone = vi.fn()
    const { result } = renderHook(() => useAddAiProviderSubmit({ onAdd, onDone }))

    await act(async () => result.current.submit(DRAFT))

    expect(result.current.saveAnywayReason).toBe('model-unavailable')
    expect(result.current.submitError).toBeNull()
    expect(onAdd).not.toHaveBeenCalled()

    await act(async () => result.current.submit(DRAFT))
    expect(onAdd).toHaveBeenCalledWith(DRAFT)
    expect(onDone).toHaveBeenCalled()
    expect(providerFetch).toHaveBeenCalledTimes(2)
  })
})
