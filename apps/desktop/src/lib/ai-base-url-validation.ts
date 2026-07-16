import type { TFunction } from 'i18next'

/** Translate the stable validation reasons emitted by the shared Base URL schema. */
export function localizedAiBaseUrlIssue(t: TFunction, message?: string): string {
  switch (message) {
    case 'Use HTTPS, or HTTP only for localhost or 127.0.0.1.':
      return t('settings.providers.baseUrlHttpsOnly')
    case 'Base URL cannot include a username or password.':
      return t('settings.providers.baseUrlNoCredentials')
    case 'Base URL cannot include a query or fragment.':
      return t('settings.providers.baseUrlNoQuery')
    default:
      return t('settings.providers.baseUrlInvalid')
  }
}
