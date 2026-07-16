import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDownToLine, RefreshCw, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useUpdate } from '@/providers/update-provider'
import { SettingsField } from './field'

/**
 * The manual path to the same updater the app checks on launch: one button
 * whose label tracks the update lifecycle, with the outcome reported inline.
 */
export function UpdateField(): ReactElement {
  const { t } = useTranslation()
  const { state, checkNow, install, restart } = useUpdate()

  const action: {
    label: string
    icon: typeof RefreshCw
    run?: (() => Promise<void>) | undefined
    spinning?: boolean | undefined
  } = (() => {
    switch (state.phase) {
      case 'checking':
        return { label: t('settings.updates.checking'), icon: RefreshCw, run: undefined, spinning: true }
      case 'available':
        return { label: t('settings.updates.install', { version: state.version }), icon: ArrowDownToLine, run: install }
      case 'downloading':
        return {
          label: t('settings.updates.downloading', { progress: state.percent !== null ? ` ${state.percent}%` : '…' }),
          icon: ArrowDownToLine,
          run: undefined,
        }
      case 'ready':
        return { label: t('settings.updates.restart'), icon: RotateCw, run: restart }
      case 'error':
        // Retry what actually failed: a failed install still has its found
        // update (same contract as the sidebar row); a failed check re-checks.
        return state.during === 'install'
          ? { label: t('settings.updates.retryInstall'), icon: ArrowDownToLine, run: install }
          : { label: t('settings.updates.check'), icon: RefreshCw, run: checkNow }
      default:
        return { label: t('settings.updates.check'), icon: RefreshCw, run: checkNow }
    }
  })()

  const run = action.run
  return (
    <SettingsField
      legend={t('settings.updates.title')}
      description={t('settings.updates.description')}
    >
      <div className="mt-3 flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={run === undefined}
          onClick={run ? () => void run() : undefined}
          className="text-text-secondary"
        >
          <action.icon
            aria-hidden
            strokeWidth={1.75}
            className={action.spinning ? 'animate-spin' : undefined}
          />
          {action.label}
        </Button>
        {state.phase === 'upToDate' ? (
          <span role="status" className="text-xs text-text-muted">
            {t('settings.updates.upToDate')}
          </span>
        ) : null}
        {state.phase === 'error' ? (
          <span role="alert" className="text-xs text-red-500">
            {state.message}
          </span>
        ) : null}
      </div>
    </SettingsField>
  )
}
