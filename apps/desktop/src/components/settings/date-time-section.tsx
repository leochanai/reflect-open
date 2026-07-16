import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import {
  dateFormatSchema,
  timeFormatSchema,
  weekStartDaySchema,
  type DateFormat,
  type TimeFormat,
  type WeekStartDay,
} from '@reflect/core'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formatFullDate } from '@/lib/dates'
import { useSettings } from '@/providers/settings-provider'
import { SettingsField } from './field'
import { SettingsSection } from './section'

const TIME_FORMAT_OPTIONS: TimeFormat[] = ['12h', '24h']
const WEEK_START_OPTIONS: WeekStartDay[] = ['monday', 'sunday']

// The options demonstrate themselves: each shows today's date in its format,
// so the day/month order is visible rather than described.
const DATE_FORMAT_VALUES: DateFormat[] = ['mdy', 'dmy', 'iso']

/**
 * Date & time display preferences. Both formats feed every date and time the
 * app renders (via `formatDayLabel`/`formatTimeOfDay`/`formatRecencyLabel` in
 * `lib/dates.ts`) — display-only, so switching them never touches stored
 * timestamps or daily-note keys.
 */
export function DateTimeSection(): ReactElement {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const today = new Date()

  return (
    <SettingsSection id="date-time">
      <SettingsField
        legend={t('settings.dateTime.dateFormat')}
        description={t('settings.dateTime.dateFormatDescription')}
      >
        <div className="mt-3">
          <Select
            value={settings.dateFormat}
            onValueChange={(value) => updateSettings({ dateFormat: dateFormatSchema.parse(value) })}
          >
            <SelectTrigger aria-label={t('settings.dateTime.dateFormat')} className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DATE_FORMAT_VALUES.map((value) => (
                <SelectItem key={value} value={value}>
                  {formatFullDate(today, value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </SettingsField>
      <SettingsField
        legend={t('settings.dateTime.startWeekOn')}
        description={t('settings.dateTime.startWeekOnDescription')}
      >
        <div className="mt-3">
          <Select
            value={settings.weekStartDay}
            onValueChange={(value) =>
              updateSettings({ weekStartDay: weekStartDaySchema.parse(value) })
            }
          >
            <SelectTrigger aria-label={t('settings.dateTime.startWeekOn')} className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WEEK_START_OPTIONS.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(value === 'monday' ? 'settings.dateTime.monday' : 'settings.dateTime.sunday')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </SettingsField>
      <SettingsField
        legend={t('settings.dateTime.timeFormat')}
        description={t('settings.dateTime.timeFormatDescription')}
      >
        <div className="mt-3">
          <Select
            value={settings.timeFormat}
            onValueChange={(value) => updateSettings({ timeFormat: timeFormatSchema.parse(value) })}
          >
            <SelectTrigger aria-label={t('settings.dateTime.timeFormat')} className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIME_FORMAT_OPTIONS.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(value === '12h' ? 'settings.dateTime.hour12' : 'settings.dateTime.hour24')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </SettingsField>
    </SettingsSection>
  )
}
