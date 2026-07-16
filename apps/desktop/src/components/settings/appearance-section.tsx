import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { appLanguageSchema, type AppLanguage, type ThemePreference } from '@reflect/core'
import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { useSettings } from '@/providers/settings-provider'
import { SettingsField } from './field'
import { SettingsOptionCard } from './option-card'
import { SettingsSection } from './section'

interface ThemeOption {
  value: ThemePreference
  labelKey: 'settings.appearance.system' | 'settings.appearance.light' | 'settings.appearance.dark'
  icon: LucideIcon
}

const THEME_OPTIONS: ThemeOption[] = [
  { value: 'system', labelKey: 'settings.appearance.system', icon: Monitor },
  { value: 'light', labelKey: 'settings.appearance.light', icon: Sun },
  { value: 'dark', labelKey: 'settings.appearance.dark', icon: Moon },
]

const LANGUAGE_VALUES: readonly AppLanguage[] = ['zh-CN', 'en-US']

/**
 * Theme picker as radio cards (the original app's idiom). Edits the settings
 * document directly — the ThemeProvider applies whatever is persisted, so
 * this section needs no theme context of its own.
 */
export function AppearanceSection(): ReactElement {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()

  return (
    <SettingsSection id="appearance">
      <SettingsField
        legend={t('settings.appearance.theme')}
        description={t('settings.appearance.themeDescription')}
      >
        <div className="mt-3 grid grid-cols-3 gap-2">
          {THEME_OPTIONS.map(({ value, labelKey, icon: Icon }) => {
            const selected = settings.theme === value
            return (
              <SettingsOptionCard
                key={value}
                selected={selected}
                className={cn(
                  'flex-col items-center gap-1.5 px-3 py-3',
                  selected ? 'text-accent-soft-text' : 'text-text-secondary',
                )}
              >
                <input
                  type="radio"
                  name="theme"
                  value={value}
                  checked={selected}
                  onChange={() => updateSettings({ theme: value })}
                  className="sr-only"
                />
                <Icon aria-hidden strokeWidth={1.75} className="size-4" />
                <span className="text-xs font-medium">{t(labelKey)}</span>
              </SettingsOptionCard>
            )
          })}
        </div>
      </SettingsField>
      <SettingsField
        legend={t('settings.language.legend')}
        description={t('settings.language.description')}
      >
        <div className="mt-3">
          <Select
            value={settings.appLanguage}
            onValueChange={(value) =>
              updateSettings({ appLanguage: appLanguageSchema.parse(value) })
            }
          >
            <SelectTrigger aria-label={t('settings.language.selectLabel')} className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGE_VALUES.map((value) => (
                <SelectItem key={value} value={value}>
                  {value === 'zh-CN'
                    ? t('settings.language.zhCN')
                    : t('settings.language.enUS')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </SettingsField>
    </SettingsSection>
  )
}
