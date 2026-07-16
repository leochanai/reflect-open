import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronsUpDownIcon } from 'lucide-react'
import { aiModelLabel, type AiModelOption, type AiProviderId } from '@reflect/core'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface ModelComboboxProps {
  /** Currently selected model id (may be a custom string not in the catalog). */
  value: string
  /** Provider whose curated model list to show. */
  provider: AiProviderId
  /** Curated options for quick-select (most capable first). */
  models: AiModelOption[]
  /** Called with the new model id — either a catalog id or a custom string. */
  onChange: (modelId: string) => void
  /** Prevent changes while the containing form is submitting. */
  disabled?: boolean
}

/**
 * A combobox for selecting an AI model. Shows the provider's curated models
 * as quick-select options (searchable) and also accepts any arbitrary model
 * string — type a custom id and press Enter to confirm it.
 */
export function ModelCombobox({
  value,
  provider,
  models,
  onChange,
  disabled = false,
}: ModelComboboxProps): ReactElement {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const selectedLabel = models.find((model) => model.id === value)?.label
  const customModelId = inputValue.trim()
  const showCustomModel =
    customModelId !== '' && !models.some((model) => model.id === customModelId)

  const clearInput = () => setInputValue('')
  // Clear stale search text whenever the provider changes (popover close is
  // handled in the open-change handler). Adjusting during render avoids a
  // prop-syncing effect.
  const [appliedProvider, setAppliedProvider] = useState(provider)
  if (appliedProvider !== provider) {
    setAppliedProvider(provider)
    setInputValue('')
  }

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen)
    if (!isOpen) clearInput()
  }

  const commit = (modelId: string) => {
    onChange(modelId)
    setOpen(false)
    clearInput()
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={t('settings.providers.defaultModel')}
          disabled={disabled}
          className="w-full justify-between font-normal"
        >
          <span className="truncate">{selectedLabel ?? aiModelLabel(provider, value)}</span>
          <ChevronsUpDownIcon className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="p-0"
        style={{ width: 'var(--radix-popover-trigger-width)' }}
        align="start"
      >
        <Command>
          <CommandInput
            placeholder={t('settings.providers.modelSearch')}
            value={inputValue}
            onValueChange={setInputValue}
          />
          <CommandList>
            {showCustomModel ? (
              <CommandGroup>
                <CommandItem value={customModelId} onSelect={() => commit(customModelId)}>
                  {t('settings.providers.useCustomModel', { model: customModelId })}
                </CommandItem>
              </CommandGroup>
            ) : null}
            <CommandGroup>
              {models.map((model) => (
                <CommandItem
                  key={model.id}
                  value={`${model.label} ${model.id}`}
                  onSelect={() => commit(model.id)}
                  data-checked={model.id === value}
                >
                  {model.label}
                  <span className="ml-auto font-mono text-xs text-muted-foreground">
                    {model.id}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
