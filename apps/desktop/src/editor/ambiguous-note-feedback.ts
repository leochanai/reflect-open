import { startOperation } from '@/lib/operations'
import { appI18n } from '@/i18n/i18n'

/**
 * The one user-visible refusal for an `ambiguous` title resolution
 * (`resolveOrCreateNoteWithTitle`): several notes may claim the title's exact
 * or fallback key, or an unavailable collision prevents proving uniqueness.
 * Neither navigation nor creation may guess in those states.
 */
export function reportAmbiguousNoteTitle(operationLabel: string, title: string): void {
  startOperation(operationLabel).fail(
    appI18n.t('editorUi.ambiguousTitle', { title }),
  )
}
