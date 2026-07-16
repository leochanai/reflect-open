import { afterEach, describe, expect, it } from 'vitest'
import { appI18n, applyAppLanguage, TEST_APP_LANGUAGE } from './i18n'
import { localizedDateSuggestionPhrase } from './date-locale'

afterEach(() => {
  applyAppLanguage(TEST_APP_LANGUAGE)
})

describe('app i18n', () => {
  it('applies Simplified Chinese to translations and the document', () => {
    applyAppLanguage('zh-CN')

    expect(appI18n.t('common.loading')).toBe('正在加载…')
    expect(document.documentElement.lang).toBe('zh-CN')
  })

  it('switches back to English without reinitializing the instance', () => {
    applyAppLanguage('zh-CN')
    applyAppLanguage('en-US')

    expect(appI18n.t('common.loading')).toBe('Loading…')
    expect(document.documentElement.lang).toBe('en-US')
  })

  it('localizes generated natural-language date labels without changing their targets', () => {
    applyAppLanguage('zh-CN')

    expect(localizedDateSuggestionPhrase('Tomorrow')).toBe('明天')
    expect(localizedDateSuggestionPhrase('3 days ago')).toBe('3 天前')
    expect(localizedDateSuggestionPhrase('Next Friday')).toBe('下周五')
    expect(localizedDateSuggestionPhrase('This Month')).toBe('本月')
    expect(localizedDateSuggestionPhrase('December 2nd')).toBe('December 2nd')
  })

  it('localizes the integrated custom-endpoint and connection-test flow', () => {
    applyAppLanguage('zh-CN')

    expect(appI18n.t('settings.providers.baseUrl')).toBe('Base URL（可选）')
    expect(appI18n.t('settings.providers.customEndpointNotice')).toContain('自定义端点')
    expect(appI18n.t('settings.providers.testConnection')).toBe('检测连接')
    expect(appI18n.t('settings.providers.connectionSuccess')).toBe('连接成功。')
    expect(appI18n.t('settings.providers.connectionUnreachable')).toContain('钥匙串')
  })
})
