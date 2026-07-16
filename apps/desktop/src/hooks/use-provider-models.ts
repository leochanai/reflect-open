import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  listProviderModels,
  mergeProviderModels,
  type AiModelOption,
  type AiProviderId,
  type DiscoveredProviderModel,
  type ProviderModelListResult,
} from '@reflect/core'
import { providerFetch } from '@/lib/provider-fetch'

export type ProviderModelsRefreshState = 'idle' | 'loading' | 'success' | 'invalid' | 'unreachable'

interface ProviderModelsResult {
  provider: AiProviderId
  state: ProviderModelsRefreshState
  discovered: DiscoveredProviderModel[]
}

interface RefreshProviderModelsInput {
  provider: AiProviderId
  apiKey: string
  baseUrl?: string
}

interface UseProviderModelsValue {
  models: AiModelOption[]
  discoveredCount: number
  state: ProviderModelsRefreshState
  refresh: (input: RefreshProviderModelsInput) => Promise<ProviderModelListResult>
  reset: () => void
}

/**
 * Transient live-model discovery shared by desktop and mobile add-provider
 * forms. Results never enter settings; only the model the user selects does.
 */
export function useProviderModels(provider: AiProviderId): UseProviderModelsValue {
  const [result, setResult] = useState<ProviderModelsResult | null>(null)
  const attempt = useRef(0)

  useEffect(
    () => () => {
      attempt.current += 1
    },
    [],
  )

  const reset = useCallback((): void => {
    attempt.current += 1
    setResult(null)
  }, [])

  const refresh = useCallback(
    async (input: RefreshProviderModelsInput): Promise<ProviderModelListResult> => {
      const currentAttempt = attempt.current + 1
      attempt.current = currentAttempt
      setResult({ provider: input.provider, state: 'loading', discovered: [] })
      const listing = await listProviderModels(
        input.provider,
        input.apiKey.trim(),
        providerFetch,
        input.baseUrl,
      )
      if (attempt.current === currentAttempt) {
        setResult({
          provider: input.provider,
          state: listing.status,
          discovered: listing.status === 'success' ? listing.models : [],
        })
      }
      return listing
    },
    [],
  )

  const current = result?.provider === provider ? result : null
  const models = useMemo(
    () => mergeProviderModels(provider, current?.discovered ?? []),
    [provider, current?.discovered],
  )
  return {
    models,
    discoveredCount: current?.discovered.length ?? 0,
    state: current?.state ?? 'idle',
    refresh,
    reset,
  }
}
