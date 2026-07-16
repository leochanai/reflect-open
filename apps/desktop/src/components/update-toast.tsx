import { useEffect, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useUpdate } from '@/providers/update-provider'

const UPDATE_TOAST_ID = 'reflect-update'
const PERSISTENT_TOAST_MS = Number.POSITIVE_INFINITY
const NON_DISMISSIBLE_UPDATE_OPTIONS = {
  closeButton: false,
  dismissible: false,
}

function runToastAction(action: () => Promise<void>): void {
  void action().catch((error: unknown) => {
    console.error('update toast action failed:', error)
  })
}

/** Mirrors the auto-update lifecycle into the global Sonner notification surface. */
export function UpdateToast(): ReactElement | null {
  const { t } = useTranslation()
  const { state, install, restart } = useUpdate()

  useEffect(() => {
    switch (state.phase) {
      case 'available':
        toast.message(t('updateToast.available'), {
          id: UPDATE_TOAST_ID,
          description: t('updateToast.availableDescription', { version: state.version }),
          duration: PERSISTENT_TOAST_MS,
          ...NON_DISMISSIBLE_UPDATE_OPTIONS,
          action: {
            label: t('updateToast.install'),
            onClick: () => runToastAction(install),
          },
        })
        break
      case 'downloading':
        toast.loading(t('updateToast.downloading'), {
          id: UPDATE_TOAST_ID,
          description: state.percent !== null ? `${state.percent}%` : t('updateToast.preparing'),
          duration: PERSISTENT_TOAST_MS,
          // Sonner merges options into the existing toast by id, so the
          // "Install" action from the `available` phase persists unless we
          // clear it — otherwise a clickable Install button lingers over the
          // download progress. The update only becomes installable once it has
          // fully downloaded, surfaced as "Restart" in the `ready` phase.
          action: undefined,
          ...NON_DISMISSIBLE_UPDATE_OPTIONS,
        })
        break
      case 'ready':
        toast.success(t('updateToast.ready'), {
          id: UPDATE_TOAST_ID,
          description: t('updateToast.readyDescription', { version: state.version }),
          duration: PERSISTENT_TOAST_MS,
          ...NON_DISMISSIBLE_UPDATE_OPTIONS,
          action: {
            label: t('updateToast.restart'),
            onClick: () => runToastAction(restart),
          },
        })
        break
      case 'error':
        if (state.during === 'install') {
          toast.error(t('updateToast.failed'), {
            id: UPDATE_TOAST_ID,
            description: state.message,
            duration: PERSISTENT_TOAST_MS,
            ...NON_DISMISSIBLE_UPDATE_OPTIONS,
            action: {
              label: t('updateToast.retryInstall'),
              onClick: () => runToastAction(install),
            },
          })
        } else {
          toast.dismiss(UPDATE_TOAST_ID)
        }
        break
      default:
        toast.dismiss(UPDATE_TOAST_ID)
        break
    }
  }, [install, restart, state, t])

  return null
}
