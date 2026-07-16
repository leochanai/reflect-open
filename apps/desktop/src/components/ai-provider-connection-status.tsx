import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { ApiKeyValidation } from '@reflect/core'
import { cn } from '@/lib/utils'

export type AiProviderConnectionTestState = 'idle' | 'testing' | ApiKeyValidation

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

  const message =
    state === 'testing'
      ? t('settings.providers.testingConnection')
      : state === 'valid'
        ? t('settings.providers.connectionSuccess')
        : state === 'invalid'
          ? t('settings.providers.connectionInvalid')
          : t('settings.providers.connectionUnreachable')

  return (
    <p
      role="status"
      aria-live="polite"
      className={cn(
        'text-xs',
        state === 'invalid' ? 'text-destructive' : 'text-text-muted',
        className,
      )}
    >
      {message}
    </p>
  )
}
