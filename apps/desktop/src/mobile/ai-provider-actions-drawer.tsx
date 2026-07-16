import { useRef, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import {
  aiProvider,
  errorMessage,
  type AiProviderConfig,
  type ProviderConnectionValidation,
} from '@reflect/core'
import {
  AiProviderConnectionStatus,
  type AiProviderConnectionTestState,
} from '@/components/ai-provider-connection-status'
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer'
import { SettingsActionRow, SettingsGroup } from '@/mobile/settings-list'

interface AiProviderActionsDrawerProps {
  /** The provider the sheet manages; null renders nothing (exit animation). */
  provider: AiProviderConfig | null
  /** Whether that provider is the current app default. */
  isDefault: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onMakeDefault: (id: string) => void
  /** Delete the key from the keychain, then drop the settings entry. */
  onRemove: (id: string) => Promise<void>
  /** Probe the saved key and configured endpoint without changing either. */
  onTestConnection: (provider: AiProviderConfig) => Promise<ProviderConnectionValidation>
}

interface ProviderConnectionTest {
  providerId: string
  state: AiProviderConnectionTestState
}

/**
 * The per-provider management sheet (the {@link NoteActionsMenu} pattern):
 * tapping a configured provider row in Settings offers make-default and
 * remove. Removing deletes the keychain entry first, exactly like desktop —
 * both actions come from `useAiProviders`, this is only the touch shell.
 */
export function AiProviderActionsDrawer({
  provider,
  isDefault,
  open,
  onOpenChange,
  onMakeDefault,
  onRemove,
  onTestConnection,
}: AiProviderActionsDrawerProps): ReactElement {
  const { t } = useTranslation()
  const [removing, setRemoving] = useState(false)
  const [connectionTest, setConnectionTest] = useState<ProviderConnectionTest | null>(null)
  const connectionTestAttempt = useRef(0)
  const connectionState =
    connectionTest !== null && connectionTest.providerId === provider?.id
      ? connectionTest.state
      : 'idle'

  const changeOpen = (nextOpen: boolean): void => {
    if (!nextOpen) {
      connectionTestAttempt.current += 1
      setConnectionTest(null)
    }
    onOpenChange(nextOpen)
  }

  const testConnection = async (entry: AiProviderConfig): Promise<void> => {
    const attempt = connectionTestAttempt.current + 1
    connectionTestAttempt.current = attempt
    setConnectionTest({ providerId: entry.id, state: 'testing' })
    try {
      const result = await onTestConnection(entry)
      if (connectionTestAttempt.current === attempt) {
        setConnectionTest({ providerId: entry.id, state: result })
      }
    } catch {
      if (connectionTestAttempt.current === attempt) {
        setConnectionTest({
          providerId: entry.id,
          state: { connection: 'unreachable', model: 'unverified' },
        })
      }
    }
  }

  // A failed removal (keychain write, settings store) keeps the sheet open —
  // closing would read as success — and logs; the row is still there to retry.
  const remove = async (id: string): Promise<void> => {
    setRemoving(true)
    try {
      await onRemove(id)
      changeOpen(false)
    } catch (cause) {
      console.error('AI provider removal failed:', errorMessage(cause))
    } finally {
      setRemoving(false)
    }
  }

  return (
    <Drawer open={open} onOpenChange={changeOpen}>
      <DrawerContent aria-label={t('settings.providers.manage')}>
        {provider !== null ? (
          <>
            <DrawerTitle className="px-4 pt-1">
              {`${aiProvider(provider.provider).label} ·····${provider.keyHint}`}
            </DrawerTitle>
            {provider.baseUrl !== undefined ? (
              <p className="break-all px-4 pt-2 text-xs text-text-muted">
                {t('settings.providers.customEndpoint', { url: provider.baseUrl })}
              </p>
            ) : null}
            <div className="flex flex-col gap-6 px-4 pb-8 pt-4">
              <div className="flex flex-col gap-2">
                <SettingsGroup>
                  <SettingsActionRow
                    label={t('settings.providers.testConnection')}
                    pending={connectionState === 'testing'}
                    onPress={() => void testConnection(provider)}
                  />
                  <SettingsActionRow
                    label={
                      isDefault
                        ? t('settings.providers.defaultProvider')
                        : t('settings.providers.useAsDefault')
                    }
                    disabled={isDefault}
                    onPress={() => {
                      onMakeDefault(provider.id)
                      changeOpen(false)
                    }}
                  />
                  <SettingsActionRow
                    label={t('settings.providers.removeProvider')}
                    tone="destructive"
                    pending={removing}
                    onPress={() => void remove(provider.id)}
                  />
                </SettingsGroup>
                <AiProviderConnectionStatus state={connectionState} className="px-4" />
              </div>
            </div>
          </>
        ) : null}
      </DrawerContent>
    </Drawer>
  )
}
