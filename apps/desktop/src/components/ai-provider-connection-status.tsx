import type { ReactElement } from 'react'
import type { ApiKeyValidation } from '@reflect/core'
import { cn } from '@/lib/utils'

export type AiProviderConnectionTestState = 'idle' | 'testing' | ApiKeyValidation

interface AiProviderConnectionStatusProps {
  state: AiProviderConnectionTestState
  className?: string
}

function statusMessage(state: Exclude<AiProviderConnectionTestState, 'idle'>): string {
  switch (state) {
    case 'testing':
      return 'Testing connection…'
    case 'valid':
      return 'Connection successful.'
    case 'invalid':
      return 'API key is missing or invalid.'
    case 'unreachable':
      return 'Unable to test the connection. Check Keychain access, the Base URL, and network, then try again.'
  }
}

/** Quiet, accessible feedback for a configured provider's connection probe. */
export function AiProviderConnectionStatus({
  state,
  className,
}: AiProviderConnectionStatusProps): ReactElement | null {
  if (state === 'idle') {
    return null
  }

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
      {statusMessage(state)}
    </p>
  )
}
