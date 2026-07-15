import { useLayoutEffect, type ReactElement, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { appI18n, applyAppLanguage } from '@/i18n/i18n'
import { useSettings } from '@/providers/settings-provider'

interface LocaleProviderProps {
  children: ReactNode
}

/** Keeps the bundled translation instance and document language in settings sync. */
export function LocaleProvider({ children }: LocaleProviderProps): ReactElement {
  const { settings } = useSettings()
  const language = settings.appLanguage

  // Apply hydrated settings before paint. Callers waiting on the settings
  // settle promise (notably first-run welcome seeding) can then safely read
  // the active locale without racing this provider's passive effects.
  useLayoutEffect(() => {
    applyAppLanguage(language)
  }, [language])

  return <I18nextProvider i18n={appI18n}>{children}</I18nextProvider>
}
