import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { ProviderConnectionValidation } from '@reflect/core'

/**
 * The mobile add-provider sheet over the shared submit flow: a verified key
 * hands the draft to `onAdd` and closes, a rejected key shows inline and
 * stores nothing, an unreachable provider downgrades to save-anyway — the
 * same contract the desktop dialog proves through the settings-section tests.
 */

const validateProviderConnection = vi.hoisted(() =>
  vi.fn<
    (
      provider: string,
      model: string,
      key: string,
      fetchFn?: typeof fetch,
      baseUrl?: string,
    ) => Promise<ProviderConnectionValidation>
  >(),
)
vi.mock('@reflect/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reflect/core')>()),
  validateProviderConnection,
}))
const providerFetch = vi.hoisted(() => vi.fn<typeof fetch>())
vi.mock('@/lib/provider-fetch', () => ({ providerFetch }))

// vaul needs browser APIs jsdom doesn't provide; passthrough so the sheet
// content renders inline.
vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ children }: { children?: ReactNode }) => <>{children}</>,
  DrawerContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DrawerTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
}))

// jsdom doesn't implement this; Radix Select scrolls the selected option into
// view when the listbox opens.
Element.prototype.scrollIntoView ??= () => {}
globalThis.ResizeObserver ??= class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const { AddAiProviderDrawer } = await import('./add-ai-provider-drawer')

afterEach(cleanup)

const onAdd = vi.fn<(draft: unknown) => Promise<void>>()
const onOpenChange = vi.fn<(open: boolean) => void>()

beforeEach(() => {
  validateProviderConnection.mockReset()
  providerFetch.mockReset().mockResolvedValue(
    new Response(JSON.stringify({ data: [{ id: 'private-mobile', name: 'Private mobile' }] }), {
      status: 200,
    }),
  )
  onAdd.mockReset().mockResolvedValue(undefined)
  onOpenChange.mockReset()
})

function renderSheet() {
  render(<AddAiProviderDrawer open onOpenChange={onOpenChange} onAdd={onAdd} />)
}

async function typeKeyAndSubmit(key: string, submitLabel = 'Add provider') {
  fireEvent.change(screen.getByLabelText('API key'), { target: { value: key } })
  fireEvent.click(screen.getByRole('button', { name: submitLabel }))
}

describe('AddAiProviderDrawer', () => {
  it('verifies the key, hands the draft to onAdd, and closes', async () => {
    validateProviderConnection.mockResolvedValue({ connection: 'valid', model: 'available' })
    renderSheet()

    // Keyboard-driven (the pointer path needs capture APIs jsdom lacks);
    // options render in a portal, so they're queried from screen.
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Provider' }), { key: 'ArrowDown' })
    fireEvent.keyDown(await screen.findByRole('option', { name: 'Anthropic' }), { key: 'Enter' })
    await typeKeyAndSubmit('sk-ant-key')

    await waitFor(() =>
      expect(onAdd).toHaveBeenCalledWith(
        expect.objectContaining({ provider: 'anthropic', apiKey: 'sk-ant-key' }),
      ),
    )
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('shows a rejected key inline and stores nothing', async () => {
    validateProviderConnection.mockResolvedValue({
      connection: 'invalid',
      model: 'unverified',
    })
    renderSheet()

    await typeKeyAndSubmit('sk-bad')

    await waitFor(() => expect(screen.getByText(/rejected this API key/)).toBeDefined())
    expect(onAdd).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('accepts a custom model id from the touch settings flow', async () => {
    validateProviderConnection.mockResolvedValue({ connection: 'valid', model: 'available' })
    renderSheet()

    fireEvent.click(screen.getByRole('combobox', { name: 'Default model' }))
    const modelInput = screen.getByPlaceholderText('Search or type a model name…')
    fireEvent.change(modelInput, { target: { value: 'mobile-private:latest' } })
    await waitFor(() => expect(screen.getByText(/Press Enter to use/)).toBeTruthy())
    fireEvent.keyDown(modelInput, { key: 'Enter' })
    await typeKeyAndSubmit('sk-mobile')

    await waitFor(() =>
      expect(onAdd).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'mobile-private:latest', apiKey: 'sk-mobile' }),
      ),
    )
  })

  it('refreshes live models without persisting the fetched catalog', async () => {
    renderSheet()
    fireEvent.change(screen.getByLabelText('API key'), { target: { value: 'sk-models' } })

    fireEvent.click(screen.getByRole('button', { name: 'Refresh models' }))

    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Loaded 1'))
    expect(providerFetch).toHaveBeenCalledWith(
      'https://api.openai.com/v1/models',
      expect.objectContaining({ headers: { Authorization: 'Bearer sk-models' } }),
    )
    fireEvent.click(screen.getByRole('combobox', { name: 'Default model' }))
    expect(await screen.findByRole('option', { name: /Private mobile/ })).toBeTruthy()
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('clears an old save-anyway warning when models are refreshed', async () => {
    validateProviderConnection.mockResolvedValue({
      connection: 'valid',
      model: 'unavailable',
    })
    renderSheet()
    await typeKeyAndSubmit('sk-models')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save anyway' })).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: 'Refresh models' }))

    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Loaded 1'))
    expect(screen.getByRole('button', { name: 'Add provider' })).toBeTruthy()
    expect(screen.queryByText(/isn’t in the provider’s current model list/)).toBeNull()
  })

  it('normalizes a custom Base URL before validation and persistence', async () => {
    validateProviderConnection.mockResolvedValue({ connection: 'valid', model: 'available' })
    renderSheet()

    fireEvent.change(screen.getByLabelText('Base URL (optional)'), {
      target: { value: ' https://gateway.example:8443/v1/ ' },
    })
    await typeKeyAndSubmit('sk-custom')

    await waitFor(() =>
      expect(onAdd).toHaveBeenCalledWith(
        expect.objectContaining({ baseUrl: 'https://gateway.example:8443/v1' }),
      ),
    )
    expect(validateProviderConnection).toHaveBeenCalledWith(
      'openai',
      'gpt-5.6-sol',
      'sk-custom',
      expect.any(Function),
      'https://gateway.example:8443/v1',
    )
  })

  it('rejects a remote cleartext Base URL before validation', async () => {
    validateProviderConnection.mockResolvedValue({ connection: 'valid', model: 'available' })
    renderSheet()

    fireEvent.change(screen.getByLabelText('Base URL (optional)'), {
      target: { value: 'http://192.168.1.20:11434/v1' },
    })
    fireEvent.change(screen.getByLabelText('API key'), { target: { value: 'sk-local' } })

    expect(screen.getByText(/HTTP only for localhost/i)).toBeTruthy()
    expect(screen.queryByText(/will be sent directly/i)).toBeNull()
    expect(
      (screen.getByRole('button', { name: 'Add provider' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect(validateProviderConnection).not.toHaveBeenCalled()
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('downgrades to save-anyway when the provider is unreachable', async () => {
    validateProviderConnection.mockResolvedValue({
      connection: 'unreachable',
      model: 'unverified',
    })
    renderSheet()

    await typeKeyAndSubmit('sk-offline')
    await waitFor(() => expect(screen.getByText(/Couldn’t reach/)).toBeDefined())
    expect(onAdd).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Save anyway' }))
    await waitFor(() =>
      expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ apiKey: 'sk-offline' })),
    )
    // The unverified key was saved once, without a second validation probe.
    expect(validateProviderConnection).toHaveBeenCalledTimes(1)
  })
})
