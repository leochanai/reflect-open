import { useId, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { InlineAlert } from '@/components/inline-alert'
import { ConnectGithubFinishStep } from '@/components/settings/connect-github-finish-step'
import { GithubAuthStep } from '@/components/settings/github-auth-step'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { useConnectGithubWizard } from '@/hooks/use-connect-github-wizard'

interface ConnectGithubDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Delay between repo-existence polls on the create handoff (test hook). */
  pollIntervalMs?: number
}

const FIELD_LABEL_CLASS = 'text-xs font-medium text-text-secondary'

/**
 * The mobile "Connect GitHub" bottom sheet — a Drawer shell over
 * {@link useConnectGithubWizard} (the same state machine as desktop's
 * {@link ConnectGithubDialog}); flow changes belong in the hook, not here.
 * Offered only for the local ("This device") graph: iCloud graphs sync
 * through the container, and a Git remote and iCloud sync are mutually
 * exclusive per graph (Plan 21).
 *
 * The wizard body mounts per open cycle, so a dismissed half-finished run
 * never leaks its step/state into the next open — and unmounting also stops
 * the wizard's repo polls and the auth step's device-flow poll.
 */
export function ConnectGithubDrawer({
  open,
  onOpenChange,
  pollIntervalMs,
}: ConnectGithubDrawerProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent aria-label={t('settings.github.title')}>
        {open ? (
          <ConnectWizardSheet
            onClose={() => onOpenChange(false)}
            {...(pollIntervalMs !== undefined ? { pollIntervalMs } : {})}
          />
        ) : null}
      </DrawerContent>
    </Drawer>
  )
}

/** The sheet body — separate so each open starts a fresh wizard. */
function ConnectWizardSheet({
  onClose,
  pollIntervalMs,
}: {
  onClose: () => void
  pollIntervalMs?: number
}): ReactElement {
  const { t } = useTranslation()
  // Never derived from the graph name: the local graph's display name is the
  // sandbox folder's basename — literally "Documents".
  const wizard = useConnectGithubWizard({
    suggestedRepoName: 'reflect-backup',
    onClose,
    ...(pollIntervalMs !== undefined ? { pollIntervalMs } : {}),
  })
  const createNameId = useId()
  const existingRepoId = useId()
  const stepDescription =
    wizard.step === 'repo'
      ? t('settings.github.repoDescriptionMobile')
      : wizard.step === 'auth'
        ? t('settings.github.authDescription')
        : t('settings.github.finishDescription')

  return (
    <div className="flex flex-col gap-3">
      <DrawerTitle>{t('settings.github.title')}</DrawerTitle>
      <p className="text-xs text-text-muted">{stepDescription}</p>

      {wizard.step === 'repo' ? (
        <>
          <div className="flex flex-col gap-2">
            <label className="flex min-h-11 items-center gap-3 text-[15px] text-text">
              <input
                type="radio"
                name="repo-mode"
                checked={wizard.mode === 'create'}
                onChange={() => wizard.setMode('create')}
              />
              {t('settings.github.createPrivate')}
            </label>
            {wizard.mode === 'create' ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor={createNameId} className={FIELD_LABEL_CLASS}>
                  {t('settings.github.repoName')}
                </label>
                <Input
                  id={createNameId}
                  value={wizard.repoName}
                  enterKeyHint="go"
                  onChange={(event) => wizard.setRepoName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      wizard.continueFromRepo()
                    }
                  }}
                />
              </div>
            ) : null}
            <label className="flex min-h-11 items-center gap-3 text-[15px] text-text">
              <input
                type="radio"
                name="repo-mode"
                checked={wizard.mode === 'existing'}
                onChange={() => wizard.setMode('existing')}
              />
              {t('settings.github.useExisting')}
            </label>
            {wizard.mode === 'existing' ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor={existingRepoId} className={FIELD_LABEL_CLASS}>
                  {t('settings.github.repository')}
                </label>
                <Input
                  id={existingRepoId}
                  value={wizard.existingRepo}
                  placeholder="owner/name"
                  autoCapitalize="none"
                  autoCorrect="off"
                  enterKeyHint="go"
                  onChange={(event) => wizard.setExistingRepo(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      wizard.continueFromRepo()
                    }
                  }}
                />
              </div>
            ) : null}
          </div>
          <Button onClick={wizard.continueFromRepo}>{t('settings.github.continue')}</Button>
        </>
      ) : null}

      {wizard.step === 'auth' ? (
        <GithubAuthStep
          onAuthed={wizard.onAuthed}
          repoName={wizard.mode === 'create' ? wizard.repoName.trim() : undefined}
        />
      ) : null}

      {wizard.step === 'finish' ? <ConnectGithubFinishStep wizard={wizard} layout="stack" /> : null}

      {wizard.step !== 'finish' && wizard.error !== null ? (
        <InlineAlert tone="error">{wizard.error}</InlineAlert>
      ) : null}
    </div>
  )
}
