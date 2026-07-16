import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ModelCombobox } from './model-combobox'

Element.prototype.scrollIntoView ??= () => {}
globalThis.ResizeObserver ??= class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

afterEach(cleanup)

describe('ModelCombobox', () => {
  it('accepts an exact custom id even when a catalog model is a substring match', async () => {
    const onChange = vi.fn()
    render(
      <ModelCombobox
        value="gpt-oss:120b"
        provider="ollama-cloud"
        models={[{ id: 'gpt-oss:120b', label: 'GPT-OSS 120B', contextWindow: 128_000 }]}
        onChange={onChange}
      />,
    )

    fireEvent.click(screen.getByRole('combobox', { name: 'Default model' }))
    const input = screen.getByPlaceholderText('Search or type a model name…')
    fireEvent.change(input, { target: { value: 'gpt' } })
    await waitFor(() => expect(screen.getByText(/Press Enter to use/)).toBeTruthy())
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onChange).toHaveBeenCalledWith('gpt')
  })

  it('shows the live model display label when it is selected', () => {
    render(
      <ModelCombobox
        value="private-model"
        provider="openai"
        models={[{ id: 'private-model', label: 'Private deployment', contextWindow: 128_000 }]}
        onChange={() => {}}
      />,
    )

    expect(screen.getByRole('combobox', { name: 'Default model' }).textContent).toContain(
      'Private deployment',
    )
  })
})
