import { appI18n } from '@/i18n/i18n'

const TITLE_MAX_CHARS = 60

/** Title for a conversation row: its first message, cut to list length. */
export function conversationTitle(firstUserText: string): string {
  const trimmed = firstUserText.trim().replace(/\s+/g, ' ')
  if (trimmed === '') {
    return appI18n.t('commands.newChat')
  }
  return trimmed.length > TITLE_MAX_CHARS ? `${trimmed.slice(0, TITLE_MAX_CHARS)}…` : trimmed
}
