import i18next, { type i18n } from 'i18next'
import { initReactI18next } from 'react-i18next'
import type { AppLanguage } from '@reflect/core'
import { enUS } from './resources/en-us'
import { zhCN } from './resources/zh-cn'

export const DEFAULT_APP_LANGUAGE: AppLanguage = 'zh-CN'
export const TEST_APP_LANGUAGE: AppLanguage = 'en-US'

export const resources = {
  'en-US': { translation: enUS },
  'zh-CN': { translation: zhCN },
} as const

/**
 * One application-wide i18next instance. Tests start in English so existing
 * assertions remain focused on their behavior; the real entry point switches
 * synchronously to the product default before React renders.
 */
export const appI18n: i18n = i18next.createInstance()

void appI18n.use(initReactI18next).init({
  resources,
  lng: TEST_APP_LANGUAGE,
  fallbackLng: DEFAULT_APP_LANGUAGE,
  supportedLngs: Object.keys(resources),
  defaultNS: 'translation',
  initAsync: false,
  interpolation: { escapeValue: false },
  returnNull: false,
})

/** Apply a supported app language to translations and the document locale. */
export function applyAppLanguage(language: AppLanguage): void {
  if (appI18n.resolvedLanguage !== language) {
    void appI18n.changeLanguage(language)
  }
  document.documentElement.lang = language
}
