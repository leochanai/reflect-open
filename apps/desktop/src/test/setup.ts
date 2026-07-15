import { beforeEach } from 'vitest'
import { applyAppLanguage, TEST_APP_LANGUAGE } from '@/i18n/i18n'

// Component tests render feature surfaces directly, without the production
// entry point that initializes the locale before React mounts. Keep one shared
// English baseline so existing behavior assertions stay language-independent,
// while individual i18n tests can switch explicitly.
beforeEach(() => {
  applyAppLanguage(TEST_APP_LANGUAGE)
})
