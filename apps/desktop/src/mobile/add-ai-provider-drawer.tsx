import { useEffect, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { RefreshCw } from 'lucide-react'
import {
  AI_PROVIDERS,
  aiBaseUrlSchema,
  aiProvider,
  aiProviderIdSchema,
  type AiProviderId,
} from '@reflect/core'
import { InlineAlert } from '@/components/inline-alert'
import { ProviderModelRefreshStatus } from '@/components/provider-model-refresh-status'
import { ModelCombobox } from '@/components/settings/model-combobox'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAddAiProviderSubmit } from '@/hooks/use-add-ai-provider-submit'
import type { NewAiProvider } from '@/hooks/use-ai-providers'
import { useProviderModels } from '@/hooks/use-provider-models'
import { localizedAiBaseUrlIssue } from '@/lib/ai-base-url-validation'

interface AddAiProviderDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Persists the new provider (keychain + settings); rejects on failure. */
  onAdd: (draft: NewAiProvider) => Promise<void>
}

const FIELD_LABEL_CLASS = 'text-xs font-medium text-text-secondary'

/**
 * The mobile "Add AI provider" bottom sheet — desktop's dialog as a Drawer
 * (the {@link ConnectGithubDrawer} form idiom: labeled fields, shadcn
 * Selects) over the same {@link useAddAiProviderSubmit} flow: verify key →
 * inline rejection / save-anyway downgrade → persist. Its model combobox
 * merges curated and live provider models while always accepting an exact
 * custom id. The sheet body mounts per open cycle, so a dismissed half-typed
 * key never leaks into the next open.
 */
export function AddAiProviderDrawer({
  open,
  onOpenChange,
  onAdd,
}: AddAiProviderDrawerProps): ReactElement {
  const { t } = useTranslation()
  const [submitting, setSubmitting] = useState(false)
  const [persisting, setPersisting] = useState(false)
  return (
    <Drawer
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen || !persisting) {
          onOpenChange(nextOpen)
        }
      }}
    >
      <DrawerContent aria-label={t('settings.providers.dialogTitle')}>
        {open ? (
          <AddAiProviderSheet
            onAdd={onAdd}
            onClose={() => onOpenChange(false)}
            submitting={submitting}
            setSubmitting={setSubmitting}
            setPersisting={setPersisting}
          />
        ) : null}
      </DrawerContent>
    </Drawer>
  )
}

/** The sheet body — separate so each open starts a fresh draft. */
function AddAiProviderSheet({
  onAdd,
  onClose,
  submitting,
  setSubmitting,
  setPersisting,
}: {
  onAdd: (draft: NewAiProvider) => Promise<void>
  onClose: () => void
  submitting: boolean
  setSubmitting: (submitting: boolean) => void
  setPersisting: (persisting: boolean) => void
}): ReactElement {
  const { t } = useTranslation()
  const [providerId, setProviderId] = useState<AiProviderId>(AI_PROVIDERS[0].id)
  const [model, setModel] = useState(AI_PROVIDERS[0].models[0].id)
  const [baseUrl, setBaseUrl] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [isDefault, setIsDefault] = useState(false)
  const {
    submitError,
    unverified,
    saveAnywayReason,
    resetUnverified,
    persisting,
    submit,
  } = useAddAiProviderSubmit({
    onAdd,
    onDone: onClose,
  })
  useEffect(() => {
    setPersisting(persisting)
    return () => setPersisting(false)
  }, [persisting, setPersisting])
  const provider = aiProvider(providerId)
  const {
    models,
    discoveredCount,
    state: modelRefreshState,
    refresh: refreshModels,
    reset: resetModels,
  } = useProviderModels(providerId)
  const parsedBaseUrl = baseUrl.trim() === '' ? null : aiBaseUrlSchema.safeParse(baseUrl)
  const baseUrlError =
    parsedBaseUrl !== null && !parsedBaseUrl.success
      ? localizedAiBaseUrlIssue(t, parsedBaseUrl.error.issues[0]?.message)
      : null
  const canRefreshModels = apiKey.trim() !== '' && baseUrlError === null

  const submitDraft = async (): Promise<void> => {
    setSubmitting(true)
    try {
      await submit({
        provider: providerId,
        model,
        apiKey,
        isDefault,
        ...(baseUrl.trim() !== '' ? { baseUrl } : {}),
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <DrawerTitle className="px-4 pt-1">{t('settings.providers.dialogTitle')}</DrawerTitle>
      <div className="flex max-h-[75dvh] flex-col gap-4 overflow-y-auto px-4 pb-8 pt-3">
        <p className="text-sm text-text-muted">
          {t('settings.providers.mobileDescription')}
        </p>

        <div className="flex flex-col gap-1">
          <span className={FIELD_LABEL_CLASS}>{t('settings.providers.provider')}</span>
          <Select
            disabled={submitting}
            value={provider.id}
            onValueChange={(value) => {
              const next = aiProvider(aiProviderIdSchema.parse(value))
              setProviderId(next.id)
              setModel(next.models[0].id)
              setBaseUrl('')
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

        <label htmlFor="mobile-ai-base-url" className="flex flex-col gap-1">
          <span className={FIELD_LABEL_CLASS}>{t('settings.providers.baseUrl')}</span>
          <Input
            id="mobile-ai-base-url"
            aria-label={t('settings.providers.baseUrl')}
            type="text"
            inputMode="url"
            placeholder={provider.defaultBaseUrl}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={submitting}
            value={baseUrl}
            onChange={(event) => {
              setBaseUrl(event.target.value)
              resetUnverified()
              resetModels()
            }}
          />
          {baseUrlError !== null ? (
            <span role="alert" className="text-xs text-red-600 dark:text-red-400">
              {baseUrlError}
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
            value={model}
            provider={provider.id}
            models={models}
            disabled={submitting}
            onChange={(modelId) => {
              setModel(modelId)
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
            value={apiKey}
            onChange={(event) => {
              setApiKey(event.target.value)
              resetUnverified()
              resetModels()
            }}
          />
        </label>

        {parsedBaseUrl?.success === true && parsedBaseUrl.data !== provider.defaultBaseUrl ? (
          <InlineAlert tone="warning">
            {t('settings.providers.customEndpointNotice')}
          </InlineAlert>
        ) : null}

        <label className="flex items-center gap-2 py-1">
          <input
            type="checkbox"
            className="accent-accent"
            disabled={submitting}
            checked={isDefault}
            onChange={(event) => setIsDefault(event.target.checked)}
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
            {t('settings.providers.modelUnavailable', { model })}
          </InlineAlert>
        ) : null}
        {saveAnywayReason === 'model-unverified' ? (
          <InlineAlert tone="warning">
            {t('settings.providers.modelUnverified')}
          </InlineAlert>
        ) : null}
        <Button
          disabled={apiKey.trim() === '' || baseUrlError !== null || submitting}
          onClick={() => void submitDraft()}
        >
          {unverified ? t('settings.providers.saveAnyway') : t('settings.providers.addProvider')}
        </Button>
      </div>
    </>
  )
}
