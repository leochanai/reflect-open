import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { AiProviderConfig, ProviderConnectionValidation } from '@reflect/core'

/** The per-provider management sheet: make-default and remove wiring. */

vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ children }: { children?: ReactNode }) => <>{children}</>,
  DrawerContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DrawerTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
}))

const { AiProviderActionsDrawer } = await import('./ai-provider-actions-drawer')

afterEach(cleanup)

const PROVIDER: AiProviderConfig = {
  id: 'p1',
  provider: 'openai',
  model: 'gpt-5.1',
  keyHint: '12345',
}

const onMakeDefault = vi.fn<(id: string) => void>()
const onRemove = vi.fn<(id: string) => Promise<void>>()
const onTestConnection = vi.fn<
  (provider: AiProviderConfig) => Promise<ProviderConnectionValidation>
>()
const onOpenChange = vi.fn<(open: boolean) => void>()

beforeEach(() => {
  onMakeDefault.mockReset()
  onRemove.mockReset().mockResolvedValue(undefined)
  onTestConnection
    .mockReset()
    .mockResolvedValue({ connection: 'valid', model: 'available' })
  onOpenChange.mockReset()
})

function renderSheet(isDefault = false) {
  render(
    <AiProviderActionsDrawer
      provider={PROVIDER}
      isDefault={isDefault}
      open
      onOpenChange={onOpenChange}
      onMakeDefault={onMakeDefault}
      onRemove={onRemove}
      onTestConnection={onTestConnection}
    />,
  )
}

describe('AiProviderActionsDrawer', () => {
  it('tests the saved provider connection without closing the sheet', async () => {
    renderSheet()

    fireEvent.click(screen.getByRole('button', { name: 'Test connection' }))

    await waitFor(() => expect(onTestConnection).toHaveBeenCalledWith(PROVIDER))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Connection successful.'))
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('turns an unexpected probe failure into retryable unreachable feedback', async () => {
    onTestConnection.mockRejectedValue(new Error('bridge unavailable'))
    renderSheet()

    fireEvent.click(screen.getByRole('button', { name: 'Test connection' }))

    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toMatch(/Unable to test the connection/),
    )
    expect(
      (screen.getByRole('button', { name: 'Test connection' }) as HTMLButtonElement).disabled,
    ).toBe(false)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('reports a missing model without calling it a credential failure', async () => {
    onTestConnection.mockResolvedValue({ connection: 'valid', model: 'unavailable' })
    renderSheet()

    fireEvent.click(screen.getByRole('button', { name: 'Test connection' }))

    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(
        'Connection successful, but the selected model was not found.',
      ),
    )
    expect(screen.getByRole('status').textContent).not.toMatch(/API key/i)
  })

  it('discards an in-flight probe result after the sheet closes', async () => {
    let resolveProbe: ((result: ProviderConnectionValidation) => void) | undefined
    onTestConnection.mockReturnValue(
      new Promise((resolve) => {
        resolveProbe = resolve
      }),
    )
    renderSheet()

    fireEvent.click(screen.getByRole('button', { name: 'Test connection' }))
    await waitFor(() => expect(onTestConnection).toHaveBeenCalledWith(PROVIDER))
    fireEvent.click(screen.getByRole('button', { name: 'Use as default' }))

    await act(async () =>
      resolveProbe?.({ connection: 'valid', model: 'available' }),
    )

    expect(screen.queryByRole('status')).toBeNull()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('makes the provider the default and closes', () => {
    renderSheet()

    fireEvent.click(screen.getByRole('button', { name: 'Use as default' }))

    expect(onMakeDefault).toHaveBeenCalledWith('p1')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('the default provider cannot be re-defaulted', () => {
    renderSheet(true)

    expect(
      (screen.getByRole('button', { name: 'Default provider' }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })

  it('removes the provider and closes once the removal lands', async () => {
    renderSheet()

    fireEvent.click(screen.getByRole('button', { name: 'Remove provider' }))

    await waitFor(() => expect(onRemove).toHaveBeenCalledWith('p1'))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('a failed removal keeps the sheet open for a retry', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    onRemove.mockRejectedValue(new Error('keychain unavailable'))
    renderSheet()

    fireEvent.click(screen.getByRole('button', { name: 'Remove provider' }))

    await waitFor(() => expect(consoleError).toHaveBeenCalled())
    expect(onOpenChange).not.toHaveBeenCalled()
    // The pending spinner cleared — the row is pressable again.
    expect(
      (screen.getByRole('button', { name: 'Remove provider' }) as HTMLButtonElement).disabled,
    ).toBe(false)
    consoleError.mockRestore()
  })
})
