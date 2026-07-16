import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  aiBaseUrlSchema,
  aiProvider,
  errorMessage,
  validateProviderConnection,
} from '@reflect/core'
import { providerFetch } from '@/lib/provider-fetch'
import type { NewAiProvider } from '@/hooks/use-ai-providers'

interface UseAddAiProviderSubmitOptions {
  /** Persists the new provider (keychain + settings); rejects on failure. */
  onAdd: (draft: NewAiProvider) => Promise<void>
  /** Called after a successful add (close the dialog or sheet). */
  onDone: () => void
}

export interface UseAddAiProviderSubmitValue {
  /** Terminal failure from validation or persistence, shown inline. */
  submitError: string | null
  /**
   * The provider couldn't be reached to verify the key; the next submit
   * saves it unverified (the submit control should say so).
   */
  unverified: boolean
  /** Why a second explicit submit is required before saving. */
  saveAnywayReason: SaveAnywayReason | null
  /** Clear the save-anyway downgrade — the key or provider changed. */
  resetUnverified: () => void
  /** True only while Keychain/settings persistence is in flight. */
  persisting: boolean
  /** Verify the draft's key against its provider, then persist it. */
  submit: (draft: NewAiProvider) => Promise<void>
}

export type SaveAnywayReason =
  | 'connection-unreachable'
  | 'model-unavailable'
  | 'model-unverified'

/**
 * The add-AI-provider submit flow, shared by the desktop dialog and the
 * mobile sheet (Plan 23 — the Plan 22 one-hook-two-shells pattern): verify
 * the key with a live probe first; a rejected key shows inline and stores
 * nothing, an unreachable provider downgrades the next submit to an explicit
 * "save anyway" instead of hard-blocking on connectivity, and a persistence
 * failure surfaces inline with the typed key intact so the user can retry.
 */
export function useAddAiProviderSubmit({
  onAdd,
  onDone,
}: UseAddAiProviderSubmitOptions): UseAddAiProviderSubmitValue {
  const { t } = useTranslation()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saveAnywayReason, setSaveAnywayReason] = useState<SaveAnywayReason | null>(null)
  const [persisting, setPersisting] = useState(false)
  const submitAttempt = useRef(0)

  useEffect(
    () => () => {
      // A dismissed form must not save when an old probe resolves later.
      submitAttempt.current += 1
    },
    [],
  )

  const resetUnverified = useCallback(() => {
    // Provider/key/Base URL edits invalidate any in-flight decision as well
    // as an already offered save-anyway downgrade.
    submitAttempt.current += 1
    setSaveAnywayReason(null)
  }, [])

  const submit = useCallback(
    async (draft: NewAiProvider): Promise<void> => {
      const attempt = submitAttempt.current + 1
      submitAttempt.current = attempt
      let persistenceStarted = false
      setSubmitError(null)
      const apiKey = draft.apiKey.trim()
      try {
        const { baseUrl: rawBaseUrl, ...draftWithoutBaseUrl } = draft
        const parsedBaseUrl =
          rawBaseUrl === undefined || rawBaseUrl.trim() === ''
            ? undefined
            : aiBaseUrlSchema.parse(rawBaseUrl)
        const baseUrl =
          parsedBaseUrl === aiProvider(draft.provider).defaultBaseUrl
            ? undefined
            : parsedBaseUrl
        if (saveAnywayReason === null) {
          const validation = await validateProviderConnection(
            draft.provider,
            draft.model,
            apiKey,
            providerFetch,
            baseUrl,
          )
          if (submitAttempt.current !== attempt) {
            return
          }
          if (validation.connection === 'invalid') {
            setSubmitError(
              t('settings.providers.keyRejected', {
                provider: aiProvider(draft.provider).label,
              }),
            )
            return
          }
          if (validation.connection === 'unreachable') {
            setSaveAnywayReason('connection-unreachable')
            return
          }
          if (validation.model === 'unavailable') {
            setSaveAnywayReason('model-unavailable')
            return
          }
          if (validation.model === 'unverified') {
            setSaveAnywayReason('model-unverified')
            return
          }
        }
        if (submitAttempt.current !== attempt) {
          return
        }
        persistenceStarted = true
        setPersisting(true)
        await onAdd({
          ...draftWithoutBaseUrl,
          apiKey,
          ...(baseUrl !== undefined ? { baseUrl } : {}),
        })
        if (submitAttempt.current === attempt) {
          onDone()
        }
      } catch (error: unknown) {
        if (submitAttempt.current === attempt) {
          setSubmitError(errorMessage(error))
        }
      } finally {
        if (persistenceStarted && submitAttempt.current === attempt) {
          setPersisting(false)
        }
      }
    },
    [saveAnywayReason, onAdd, onDone, t],
  )

  return {
    submitError,
    unverified: saveAnywayReason !== null,
    saveAnywayReason,
    resetUnverified,
    persisting,
    submit,
  }
}
