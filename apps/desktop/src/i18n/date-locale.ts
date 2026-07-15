import { enUS, zhCN, type Locale } from 'date-fns/locale'
import type { AppLanguage } from '@reflect/core'
import { appI18n, TEST_APP_LANGUAGE } from './i18n'

const DATE_LOCALES: Readonly<Record<AppLanguage, Locale>> = {
  'en-US': enUS,
  'zh-CN': zhCN,
}

/** The active supported language, with a deterministic English test fallback. */
export function currentAppLanguage(): AppLanguage {
  const language = appI18n.resolvedLanguage
  return language === 'zh-CN' || language === 'en-US' ? language : TEST_APP_LANGUAGE
}

/** date-fns locale matching the active Reflect interface language. */
export function currentDateLocale(): Locale {
  return DATE_LOCALES[currentAppLanguage()]
}

/** Localize the English grammar emitted by the date-query parser for display. */
export function localizedDateSuggestionPhrase(phrase: string): string {
  if (currentAppLanguage() === 'en-US') {
    return phrase
  }
  if (phrase === 'Today') return appI18n.t('dateSuggestions.today')
  if (phrase === 'Yesterday') return appI18n.t('dateSuggestions.yesterday')
  if (phrase === 'Tomorrow') return appI18n.t('dateSuggestions.tomorrow')

  const relative = /^(\d+) (day|week|month|year)s? (from now|ago)$/.exec(phrase)
  if (relative !== null) {
    const count = relative[1]!
    const unit =
      relative[2] === 'day'
        ? appI18n.t('dateSuggestions.day')
        : relative[2] === 'week'
          ? appI18n.t('dateSuggestions.week')
          : relative[2] === 'month'
            ? appI18n.t('dateSuggestions.month')
            : appI18n.t('dateSuggestions.year')
    return appI18n.t(
      relative[3] === 'ago' ? 'dateSuggestions.past' : 'dateSuggestions.future',
      { count: Number(count), unit },
    )
  }

  const natural = /^(This|Next|Last) (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Week|Weekend|Month)$/.exec(
    phrase,
  )
  if (natural === null) {
    return phrase
  }
  const modifier =
    natural[1] === 'This'
      ? appI18n.t('dateSuggestions.this')
      : natural[1] === 'Next'
        ? appI18n.t('dateSuggestions.next')
        : appI18n.t('dateSuggestions.last')
  const unit =
    natural[2] === 'Monday'
      ? appI18n.t('dateSuggestions.monday')
      : natural[2] === 'Tuesday'
        ? appI18n.t('dateSuggestions.tuesday')
        : natural[2] === 'Wednesday'
          ? appI18n.t('dateSuggestions.wednesday')
          : natural[2] === 'Thursday'
            ? appI18n.t('dateSuggestions.thursday')
            : natural[2] === 'Friday'
              ? appI18n.t('dateSuggestions.friday')
              : natural[2] === 'Saturday'
                ? appI18n.t('dateSuggestions.saturday')
                : natural[2] === 'Sunday'
                  ? appI18n.t('dateSuggestions.sunday')
                  : natural[2] === 'Weekend'
                    ? appI18n.t('dateSuggestions.weekend')
                    : appI18n.t(
                        natural[2] === 'Week'
                          ? 'dateSuggestions.week'
                          : 'dateSuggestions.calendarMonth',
                      )
  return `${modifier}${unit}`
}
