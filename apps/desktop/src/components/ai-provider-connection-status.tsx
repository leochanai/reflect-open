import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { ProviderConnectionValidation } from '@reflect/core'
import { cn } from '@/lib/utils'

export type AiProviderConnectionTestState =
  | 'idle'
  | 'testing'
  | ProviderConnectionValidation

interface AiProviderConnectionStatusProps {
  state: AiProviderConnectionTestState
  className?: string
}

/** Quiet, accessible feedback for a configured provider's connection probe. */
export function AiProviderConnectionStatus({
  state,
  className,
}: AiProviderConnectionStatusProps): ReactElement | null {
  const { t } = useTranslation()
  if (state === 'idle') {
    return null
  }

  const message = (() => {
    if (state === 'testing') return t('settings.providers.testingConnection')
    if (state.connection === 'invalid') return t('settings.providers.connectionInvalid')
    if (state.connection === 'unreachable') {
      return t('settings.providers.connectionUnreachable')
    }
    if (state.model === 'unavailable') {
      return t('settings.providers.connectionModelUnavailable')
    }
    if (state.model === 'unverified') {
      return t('settings.providers.connectionModelUnverified')
    }
    return t('settings.providers.connectionSuccess')
  })()

  const isError =
    state !== 'testing' &&
    (state.connection === 'invalid' || state.model === 'unavailable')

  return (
    <p
      role="status"
      aria-live="polite"
      className={cn(
        'text-xs',
        isError ? 'text-destructive' : 'text-text-muted',
        className,
      )}
    >
      {message}
    </p>
  )
}
