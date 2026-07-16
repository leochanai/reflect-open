import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import {
  aiProvider,
  errorMessage,
  hasBridge,
  listNotes,
  type AiProviderConfig,
  type AppLanguage,
  type EditorTextSize,
  type ThemePreference,
} from '@reflect/core'
import { useAiProviders } from '@/hooks/use-ai-providers'
import { useAppVersion } from '@/hooks/use-app-version'
import { marketingVersion } from '@/lib/marketing-version'
import { INDEX_QUERY_SCOPE } from '@/lib/query-client'
import { AddAiProviderDrawer } from '@/mobile/add-ai-provider-drawer'
import { AiProviderActionsDrawer } from '@/mobile/ai-provider-actions-drawer'
import { ConnectGithubDrawer } from '@/mobile/connect-github-drawer'
import { MobileScreenHeader } from '@/mobile/screen-header'
import {
  SettingsActionRow,
  SettingsGroup,
  SettingsNavRow,
  SettingsSegmentedRow,
  SettingsSwitchRow,
  SettingsValueRow,
  type SegmentedOption,
} from '@/mobile/settings-list'
import { useMobileSyncStatus } from '@/mobile/use-sync-status'
import { useGraph } from '@/providers/graph-provider'
import { useSettings } from '@/providers/settings-provider'
import { useSyncContext } from '@/providers/sync-provider'
import { useRouter } from '@/routing/router'

/**
 * The mobile Settings screen — a pushed card (route kind `settings`) in the
 * iOS inset-grouped idiom, replacing the old bottom-sheet hodgepodge. The
 * graph row discloses into the Graphs switcher screen; appearance and editor
 * preferences edit the shared settings document (the same keys desktop
 * exposes); the backup group mirrors the status pill's engine state, connects
 * GitHub for the local graph (the {@link ConnectGithubDrawer} sheet — iCloud
 * graphs sync through the container instead, Plan 21), and can disconnect.
 */
export function MobileSettings(): ReactElement {
  const { t } = useTranslation()
  const themeOptions: readonly SegmentedOption<ThemePreference>[] = [
    { value: 'system', label: t('settings.appearance.system') },
    { value: 'light', label: t('settings.appearance.light') },
    { value: 'dark', label: t('settings.appearance.dark') },
  ]
  const textSizeOptions: readonly SegmentedOption<EditorTextSize>[] = [
    { value: 'small', label: t('settings.editor.small') },
    { value: 'medium', label: t('settings.editor.medium') },
    { value: 'large', label: t('settings.editor.large') },
  ]
  const languageOptions: readonly SegmentedOption<AppLanguage>[] = [
    { value: 'zh-CN', label: t('settings.language.zhCN') },
    { value: 'en-US', label: t('settings.language.enUS') },
  ]
  const { back, canBack, navigate } = useRouter()
  const { graph, mobileStorageKind } = useGraph()
  const { settings, updateSettings } = useSettings()
  const version = useAppVersion()
  const sync = useSyncContext()
  // Shared with the status pill (one hook, one query cache entry) — and null
  // until the conflict count is known, so the row never claims `Backed up`
  // over conflict markers already on disk and then flips.
  const status = useMobileSyncStatus()
  const [disconnecting, setDisconnecting] = useState(false)
  const [connectOpen, setConnectOpen] = useState(false)
  const {
    providers,
    defaultProvider,
    addProvider,
    removeProvider,
    makeDefault,
    testConnection,
  } = useAiProviders()
  const [addProviderOpen, setAddProviderOpen] = useState(false)
  // The managed provider sticks around after close so the exit animation has
  // content; `manageOpen` alone drives visibility (the edit-sheet pattern).
  const [managedProvider, setManagedProvider] = useState<AiProviderConfig | null>(null)
  const [manageOpen, setManageOpen] = useState(false)

  const { data: notes } = useQuery({
    queryKey: [INDEX_QUERY_SCOPE, graph?.root, 'mobile-note-count'],
    queryFn: () => listNotes(),
    enabled: hasBridge() && graph !== null,
  })

  const backup = sync?.backup ?? null
  const repo = backup !== null && backup.phase === 'connected' ? backup.repo : null
  // The connect entry point is local-graph-only (iCloud sync and a Git remote
  // are mutually exclusive per graph, Plan 21) and waits out the controller's
  // `loading` phase so the row never flashes on a graph that turns out to be
  // connected.
  const canConnect = mobileStorageKind === 'local' && backup?.phase === 'disconnected'

  // Stop backing this graph up and forget the GitHub credential (one graph
  // per device — unlinking is signing out). The local clone stays; the
  // controller restarts into its disconnected state, and re-connecting
  // re-onboards.
  async function disconnect(): Promise<void> {
    if (sync === null) {
      return
    }
    setDisconnecting(true)
    try {
      await sync.disconnectGraph()
      await sync.signOut()
    } catch (err) {
      console.error('GitHub disconnect failed:', errorMessage(err))
    } finally {
      setDisconnecting(false)
    }
  }

  const storageLabel =
    mobileStorageKind === 'icloud'
      ? 'iCloud Drive'
      : mobileStorageKind === 'local'
        ? t('settings.mobile.thisDevice')
        : undefined

  return (
    <div
      className="flex h-full w-screen flex-col"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <MobileScreenHeader
        title={t('settings.title')}
        onBack={() => (canBack ? back() : navigate({ kind: 'today' }))}
      />
      <main
        className="min-h-0 flex-1 overflow-y-auto"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex flex-col gap-6 px-4 py-4">
          <SettingsGroup header={t('settings.mobile.graph')}>
            <SettingsNavRow
              label={graph?.name ?? '—'}
              value={storageLabel}
              onPress={() => navigate({ kind: 'graphs' })}
            />
          </SettingsGroup>

          <SettingsGroup header={t('settings.mobile.appearance')}>
            <SettingsSegmentedRow
              label={t('settings.language.legend')}
              value={settings.appLanguage}
              options={languageOptions}
              onChange={(appLanguage) => updateSettings({ appLanguage })}
            />
            <SettingsSegmentedRow
              label={t('settings.mobile.theme')}
              value={settings.theme}
              options={themeOptions}
              onChange={(theme) => updateSettings({ theme })}
            />
            <SettingsSegmentedRow
              label={t('settings.mobile.textSize')}
              value={settings.editorTextSize}
              options={textSizeOptions}
              onChange={(editorTextSize) => updateSettings({ editorTextSize })}
            />
          </SettingsGroup>

          <SettingsGroup header={t('settings.mobile.editor')}>
            <SettingsSwitchRow
              label={t('settings.mobile.startBullet')}
              checked={settings.editorDefaultBullet}
              onCheckedChange={(editorDefaultBullet) => updateSettings({ editorDefaultBullet })}
            />
            <SettingsSwitchRow
              label={t('settings.mobile.bulletAfterHeading')}
              checked={settings.editorBulletAfterHeading}
              onCheckedChange={(editorBulletAfterHeading) =>
                updateSettings({ editorBulletAfterHeading })
              }
            />
          </SettingsGroup>

          <SettingsGroup
            header={t('settings.mobile.ai')}
            footer={t('settings.mobile.aiFooter')}
          >
            {providers.map((provider) => (
              <SettingsNavRow
                key={provider.id}
                label={aiProvider(provider.provider).label}
                value={`${provider.baseUrl !== undefined ? `${t('settings.providers.custom')} · ` : ''}·····${provider.keyHint}${provider.id === defaultProvider?.id ? ` · ${t('common.default')}` : ''}`}
                onPress={() => {
                  setManagedProvider(provider)
                  setManageOpen(true)
                }}
              />
            ))}
            <SettingsActionRow label={t('settings.mobile.addProvider')} onPress={() => setAddProviderOpen(true)} />
          </SettingsGroup>

          {repo !== null || status !== null || canConnect ? (
            <SettingsGroup
              header={t('settings.mobile.backup')}
              footer={
                canConnect
                  ? t('settings.mobile.backupFooter')
                  : (status?.detail ?? null)
              }
            >
              {repo !== null ? (
                <SettingsValueRow label="GitHub" value={`${repo.owner}/${repo.name}`} />
              ) : null}
              {status !== null ? <SettingsValueRow label={t('settings.mobile.status')} value={status.label} /> : null}
              {canConnect ? (
                <SettingsActionRow label={t('settings.mobile.connectGithub')} onPress={() => setConnectOpen(true)} />
              ) : null}
              {repo !== null ? (
                <SettingsActionRow
                  label={t('settings.mobile.disconnectGithub')}
                  tone="destructive"
                  pending={disconnecting}
                  onPress={() => void disconnect()}
                />
              ) : null}
            </SettingsGroup>
          ) : null}

          <SettingsGroup header={t('settings.mobile.about')}>
            <SettingsValueRow
              label={t('settings.mobile.notes')}
              value={notes === undefined ? '…' : String(notes.length)}
            />
            <SettingsValueRow
              label={t('settings.mobile.version')}
              value={version === null ? '…' : marketingVersion(version)}
            />
          </SettingsGroup>
        </div>
      </main>
      <ConnectGithubDrawer open={connectOpen} onOpenChange={setConnectOpen} />
      <AddAiProviderDrawer
        open={addProviderOpen}
        onOpenChange={setAddProviderOpen}
        onAdd={addProvider}
      />
      <AiProviderActionsDrawer
        provider={managedProvider}
        isDefault={managedProvider !== null && managedProvider.id === defaultProvider?.id}
        open={manageOpen}
        onOpenChange={setManageOpen}
        onMakeDefault={makeDefault}
        onRemove={removeProvider}
        onTestConnection={testConnection}
      />
    </div>
  )
}
