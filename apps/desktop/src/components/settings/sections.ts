/**
 * The canonical, ordered registry of settings page sections. The section
 * cards and the sticky navigator both render from this list, so the
 * navigator's labels and jump targets can never drift from the page itself.
 */
export const SETTINGS_SECTIONS = [
  { id: 'appearance', get title() { return appI18n.t('settings.sections.appearance') } },
  { id: 'editor', get title() { return appI18n.t('settings.sections.editor') } },
  { id: 'date-time', get title() { return appI18n.t('settings.sections.dateTime') } },
  { id: 'templates', get title() { return appI18n.t('settings.sections.templates') } },
  { id: 'all-notes', get title() { return appI18n.t('settings.sections.allNotes') } },
  { id: 'search', get title() { return appI18n.t('settings.sections.search') } },
  { id: 'ai-providers', get title() { return appI18n.t('settings.sections.aiProviders') } },
  { id: 'ai-prompts', get title() { return appI18n.t('settings.sections.aiPrompts') } },
  // macOS only — installs files under ~/.agents for terminal coding agents.
  { id: 'agents', get title() { return appI18n.t('settings.sections.agents') } },
  // Only shown where the OS frameworks exist — see use-visible-settings-sections.
  { id: 'integrations', get title() { return appI18n.t('settings.sections.integrations') } },
  { id: 'sync', get title() { return appI18n.t('settings.sections.sync') } },
  { id: 'import', get title() { return appI18n.t('settings.sections.import') } },
  { id: 'about', get title() { return appI18n.t('settings.sections.about') } },
  { id: 'destructive', get title() { return appI18n.t('settings.sections.destructive') } },
] as const

/** Identifier of one {@link SETTINGS_SECTIONS} entry. */
export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]['id']

/** The heading a section renders — shared by its card and the navigator. */
export function settingsSectionTitle(id: SettingsSectionId): string {
  return SETTINGS_SECTIONS.find((section) => section.id === id)?.title ?? id
}

/** The DOM id a section card carries (prefixed to keep document ids unique). */
export function settingsSectionDomId(id: SettingsSectionId): string {
  return `settings-${id}`
}
import { appI18n } from '@/i18n/i18n'
