import { useEffect, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useForm, useWatch } from 'react-hook-form'
import { RefreshCw } from 'lucide-react'
import {
  AI_PROVIDERS,
  aiBaseUrlSchema,
  aiProvider,
  aiProviderIdSchema,
  type AiProviderId,
} from '@reflect/core'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { InlineAlert } from '@/components/inline-alert'
import { ProviderModelRefreshStatus } from '@/components/provider-model-refresh-status'
import { useAddAiProviderSubmit } from '@/hooks/use-add-ai-provider-submit'
import type { NewAiProvider } from '@/hooks/use-ai-providers'
import { useProviderModels } from '@/hooks/use-provider-models'
import { localizedAiBaseUrlIssue } from '@/lib/ai-base-url-validation'
import { ModelCombobox } from './model-combobox'

interface AddAiProviderDialogProps {
  /** Persists the new provider (keychain + settings); rejects on failure. */
  onAdd: (draft: NewAiProvider) => Promise<void>
  onClose: () => void
}

interface AddAiProviderForm {
  provider: AiProviderId
  model: string
  baseUrl: string
  apiKey: string
  isDefault: boolean
}

const FIELD_LABEL_CLASS = 'text-xs font-medium text-text-secondary'

/**
 * The "Add AI provider" modal: pick a provider, pick its default model, paste
 * an API key, optionally mark it as the app default. The verify-then-persist
 * flow (rejected keys inline, unreachable providers downgrading to "Save
 * anyway") is {@link useAddAiProviderSubmit}, shared with the mobile sheet.
 * The key goes to the OS keychain, never into the settings document, and a
 * failure keeps the dialog open with the typed key intact for a retry.
 */
export function AddAiProviderDialog({ onAdd, onClose }: AddAiProviderDialogProps): ReactElement {
  const { t } = useTranslation()
  const { register, control, handleSubmit, setValue, formState } = useForm<AddAiProviderForm>({
    defaultValues: {
      provider: AI_PROVIDERS[0].id,
      model: AI_PROVIDERS[0].models[0].id,
      baseUrl: '',
      apiKey: '',
      isDefault: false,
    },
  })
  const {
    submitError,
    unverified,
    saveAnywayReason,
    resetUnverified,
    persisting,
    submit,
  } = useAddAiProviderSubmit({ onAdd, onDone: onClose })

  // The dialog is conditionally mounted by its parent (not kept alive with
  // open=false), so Radix's Presence/onCloseAutoFocus path is bypassed when
  // Cancel or a successful submit calls onClose() directly.  Capturing focus
  // here and restoring it in the cleanup ensures the opener always gets focus
  // back regardless of which close path runs.
  useEffect(() => {
    const opener = document.activeElement
    return () => {
      if (opener instanceof HTMLElement) {
        opener.focus()
      }
    }
  }, [])

  const providerId = useWatch({ control, name: 'provider' })
  const selectedModel = useWatch({ control, name: 'model' })
  const baseUrl = useWatch({ control, name: 'baseUrl' })
  const apiKey = useWatch({ control, name: 'apiKey' })
  const provider = aiProvider(providerId)
  const {
    models,
    discoveredCount,
    state: modelRefreshState,
    refresh: refreshModels,
    reset: resetModels,
  } = useProviderModels(providerId)
  const submitting = formState.isSubmitting
  const parsedBaseUrl = baseUrl.trim() === '' ? null : aiBaseUrlSchema.safeParse(baseUrl)
  const hasValidCustomBaseUrl =
    parsedBaseUrl?.success === true && parsedBaseUrl.data !== provider.defaultBaseUrl
  const canRefreshModels =
    apiKey.trim() !== '' && (parsedBaseUrl === null || parsedBaseUrl.success)

  const submitForm = handleSubmit(async (values) => {
    await submit(values)
  })

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !persisting) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] max-w-sm overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>{t('settings.providers.dialogTitle')}</DialogTitle>
          <DialogDescription>
            {t('settings.providers.desktopDescription')}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            void submitForm(event)
          }}
        >
          <div className="flex flex-col gap-1">
            <span className={FIELD_LABEL_CLASS}>{t('settings.providers.provider')}</span>
            <Select
              disabled={submitting}
              value={provider.id}
              onValueChange={(value) => {
                const next = aiProvider(aiProviderIdSchema.parse(value))
                setValue('provider', next.id)
                setValue('model', next.models[0].id)
                setValue('baseUrl', '')
                resetUnverified()
                resetModels()
              }}
            >
              <SelectTrigger aria-label={t('settings.providers.provider')} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AI_PROVIDERS.map((candidate) => (
                  <SelectItem key={candidate.id} value={candidate.id}>
                    {candidate.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <label htmlFor="ai-base-url" className="flex flex-col gap-1">
            <span className={FIELD_LABEL_CLASS}>{t('settings.providers.baseUrl')}</span>
            <Input
              id="ai-base-url"
              aria-label={t('settings.providers.baseUrl')}
              type="text"
              inputMode="url"
              placeholder={provider.defaultBaseUrl}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              disabled={submitting}
              {...register('baseUrl', {
                validate: (value) => {
                  if (value.trim() === '') return true
                  const parsed = aiBaseUrlSchema.safeParse(value)
                  return (
                    parsed.success ||
                    localizedAiBaseUrlIssue(t, parsed.error.issues[0]?.message)
                  )
                },
                onChange: () => {
                  resetUnverified()
                  resetModels()
                },
              })}
            />
            {formState.errors.baseUrl ? (
              <span role="alert" className="text-xs text-red-600 dark:text-red-400">
                {formState.errors.baseUrl.message}
              </span>
            ) : (
              <span className="text-xs text-text-muted">
                {t('settings.providers.baseUrlHelp')}
              </span>
            )}
          </label>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className={FIELD_LABEL_CLASS}>{t('settings.providers.defaultModel')}</span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={!canRefreshModels || submitting || modelRefreshState === 'loading'}
                onClick={() => {
                  resetUnverified()
                  void refreshModels({
                    provider: provider.id,
                    apiKey,
                    ...(parsedBaseUrl?.success === true ? { baseUrl: parsedBaseUrl.data } : {}),
                  })
                }}
              >
                <RefreshCw
                  aria-hidden
                  className={modelRefreshState === 'loading' ? 'animate-spin' : undefined}
                />
                {modelRefreshState === 'loading'
                  ? t('settings.providers.refreshingModels')
                  : t('settings.providers.refreshModels')}
              </Button>
            </div>
            <ModelCombobox
              value={selectedModel}
              provider={provider.id}
              models={models}
              disabled={submitting}
              onChange={(modelId) => {
                setValue('model', modelId)
                resetUnverified()
              }}
            />
            <ProviderModelRefreshStatus
              state={modelRefreshState}
              count={discoveredCount}
            />
          </div>

          <label className="flex flex-col gap-1">
            <span className={FIELD_LABEL_CLASS}>{t('settings.providers.apiKey')}</span>
            <Input
              type="password"
              placeholder={provider.keyPlaceholder}
              autoComplete="off"
              spellCheck={false}
              disabled={submitting}
              {...register('apiKey', {
                validate: (value) => value.trim().length > 0 || t('settings.providers.enterKey'),
                onChange: () => {
                  resetUnverified()
                  resetModels()
                },
              })}
            />
            {formState.errors.apiKey ? (
              <span role="alert" className="text-xs text-red-600 dark:text-red-400">
                {formState.errors.apiKey.message}
              </span>
            ) : null}
          </label>

          {hasValidCustomBaseUrl ? (
            <InlineAlert tone="warning">
              {t('settings.providers.customEndpointNotice')}
            </InlineAlert>
          ) : null}

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="accent-accent"
              disabled={submitting}
              {...register('isDefault')}
            />
            <span className="text-sm text-text">{t('settings.providers.useDefault')}</span>
          </label>

          {submitError !== null ? <InlineAlert tone="error">{submitError}</InlineAlert> : null}
          {saveAnywayReason === 'connection-unreachable' ? (
            <InlineAlert tone="warning">
              {t('settings.providers.verifyFailed', { provider: provider.label })}
            </InlineAlert>
          ) : null}
          {saveAnywayReason === 'model-unavailable' ? (
            <InlineAlert tone="warning">
              {t('settings.providers.modelUnavailable', { model: selectedModel })}
            </InlineAlert>
          ) : null}
          {saveAnywayReason === 'model-unverified' ? (
            <InlineAlert tone="warning">
              {t('settings.providers.modelUnverified')}
            </InlineAlert>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={persisting}
              onClick={onClose}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {unverified ? t('settings.providers.saveAnyway') : t('settings.providers.addProvider')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
