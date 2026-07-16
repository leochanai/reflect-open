import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { ProviderModelsRefreshState } from '@/hooks/use-provider-models'
import { cn } from '@/lib/utils'

interface ProviderModelRefreshStatusProps {
  state: ProviderModelsRefreshState
  count: number
  className?: string
}

/** Accessible, non-blocking feedback for an explicit live model refresh. */
export function ProviderModelRefreshStatus({
  state,
  count,
  className,
}: ProviderModelRefreshStatusProps): ReactElement | null {
  const { t } = useTranslation()
  if (state === 'idle' || state === 'loading') return null
  const message =
    state === 'success'
      ? t('settings.providers.modelRefreshSuccess', { count })
      : state === 'invalid'
        ? t('settings.providers.modelRefreshInvalid')
        : t('settings.providers.modelRefreshUnreachable')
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
