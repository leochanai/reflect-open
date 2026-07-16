import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Trash2 } from 'lucide-react'
import {
  aiModelLabel,
  aiProvider,
  errorMessage,
  type AiProviderConfig,
  type ProviderConnectionValidation,
} from '@reflect/core'
import {
  AiProviderConnectionStatus,
  type AiProviderConnectionTestState,
} from '@/components/ai-provider-connection-status'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { startOperation } from '@/lib/operations'

interface AiProviderRowProps {
  config: AiProviderConfig
  /** Whether this entry is the (resolved) app-wide default. */
  isDefault: boolean
  /** Make this entry the app-wide default. */
  onMakeDefault: (id: string) => void
  /** Remove the entry and its keychain secret; rejects on failure. */
  onRemove: (id: string) => Promise<void>
  /** Probe the saved key and configured endpoint without changing either. */
  onTestConnection: (config: AiProviderConfig) => Promise<ProviderConnectionValidation>
}

/**
 * One configured AI provider in the settings list: provider + default model,
 * the stored key's trailing characters, and the default/remove controls. The
 * row owns its own removal (including surfacing a keychain failure as an
 * operation).
 */
export function AiProviderRow({
  config,
  isDefault,
  onMakeDefault,
  onRemove,
  onTestConnection,
}: AiProviderRowProps): ReactElement {
  const { t } = useTranslation()
  const [connectionState, setConnectionState] =
    useState<AiProviderConnectionTestState>('idle')
  const providerLabel = aiProvider(config.provider).label
  const modelLabel = aiModelLabel(config.provider, config.model)
  const name = `${providerLabel} — ${modelLabel}`

  const remove = (): void => {
    onRemove(config.id).catch((error: unknown) => {
      startOperation(t('settings.providers.removing', { name })).fail(errorMessage(error))
    })
  }

  const testConnection = async (): Promise<void> => {
    setConnectionState('testing')
    try {
      setConnectionState(await onTestConnection(config))
    } catch {
      setConnectionState({ connection: 'unreachable', model: 'unverified' })
    }
  }

  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-text">{name}</div>
        <p className="mt-0.5 text-xs text-text-muted">
          {t('settings.providers.apiKey')} <span className="font-mono">·····{config.keyHint}</span>
        </p>
        {config.baseUrl !== undefined ? (
          <p className="mt-0.5 truncate text-xs text-text-muted" title={config.baseUrl}>
            {t('settings.providers.customEndpoint', { url: config.baseUrl })}
          </p>
        ) : null}
        <AiProviderConnectionStatus state={connectionState} className="mt-1" />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={connectionState === 'testing'}
          onClick={() => void testConnection()}
          className="text-text-secondary hover:bg-surface-hover hover:text-text"
        >
          {connectionState === 'testing' ? <Spinner /> : null}
          {connectionState === 'testing'
            ? t('settings.providers.testingConnection')
            : t('settings.providers.testConnection')}
        </Button>
        {isDefault ? (
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent-soft-text">
            {t('common.default')}
          </span>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => onMakeDefault(config.id)}
            className="text-text-secondary hover:bg-surface-hover hover:text-text"
          >
            {t('common.makeDefault')}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t('settings.providers.remove', { name })}
          onClick={remove}
          className="text-text-muted hover:bg-surface-hover hover:text-text"
        >
          <Trash2 aria-hidden strokeWidth={1.75} />
        </Button>
      </div>
    </div>
  )
}
