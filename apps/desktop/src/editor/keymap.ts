import { EDITOR_KEY_BINDINGS } from '@meowdown/core'
import { appI18n } from '@/i18n/i18n'

/**
 * The central keymap registry (Plan 05 step 9). Every shortcut the app binds —
 * editor formatting and headings (meowdown's, listed in `EDITOR_KEY_BINDINGS`),
 * navigation (Plan 06), `[[` autocomplete (Plan 07), `⌘K` (Plan 08), the AI
 * sidebar (Plan 10) — registers through {@link registerKeymap}, which rejects
 * duplicates so bindings can never silently collide across features.
 * Registration happens once at module scope.
 */

export type KeymapScope = 'editor' | 'app'

const registeredBindings = new Map<string, KeymapScope>()

/**
 * Register `bindings` under `scope`, throwing on any already-taken key.
 * All-or-nothing: validation happens before any key is committed, so a
 * colliding batch never leaves the registry partially mutated.
 */
export function registerKeymap<T>(
  scope: KeymapScope,
  bindings: Record<string, T>,
): Record<string, T> {
  const keys = Object.keys(bindings)
  for (const key of keys) {
    const existing = registeredBindings.get(key)
    if (existing) {
      throw new Error(`duplicate keybinding "${key}": already registered by the ${existing} scope`)
    }
  }
  for (const key of keys) {
    registeredBindings.set(key, scope)
  }
  return bindings
}

/** Every registered binding (for the collision test + a future shortcuts UI). */
export function listRegisteredBindings(): ReadonlyMap<string, KeymapScope> {
  return registeredBindings
}

/**
 * Display descriptions for the editor-scope bindings (the shortcuts UI). The
 * editor's keymap lives in meowdown's engine; Reflect only claims those keys
 * editor-scope so no app binding can shadow them, and lists them in the
 * Keyboard settings section.
 *
 * `Mod-k` is the deliberate exception: it is shared, not reserved editor-scope.
 * meowdown consumes it inside the editor only when there is a selection or a link
 * at the caret (to insert or edit a link); otherwise it lets the keydown fall
 * through to the app command palette, which claims `Mod-k` app-scope. The editor
 * wins at run time by preventDefault-ing the keydown it handles, which
 * `useAppShortcuts` checks before acting.
 */
const SHARED_WITH_APP: ReadonlySet<string> = new Set(['Mod-k'])

const EDITOR_BINDINGS = Object.fromEntries(
  Object.entries(EDITOR_KEY_BINDINGS).filter(([key]) => !SHARED_WITH_APP.has(key)),
)

/** The editor-scope binding that opens the AI menu on the current selection. */
export const AI_MENU_BINDING = 'Mod-Shift-j'

/**
 * Reflect's own editor-scope bindings (bound via `useKeymap` inside the
 * editor, not by meowdown's engine). Declared here, next to meowdown's, so
 * the shortcuts UI lists them — a feature registering its key elsewhere
 * would fire without ever appearing in the cheat sheet.
 */
const REFLECT_EDITOR_BINDINGS: Record<string, string> = {
  [AI_MENU_BINDING]: 'Open the AI menu on the selection',
}

export const EDITOR_BINDING_DESCRIPTIONS: Record<string, string> = registerKeymap('editor', {
  ...EDITOR_BINDINGS,
  ...REFLECT_EDITOR_BINDINGS,
})

const EDITOR_DESCRIPTION_TRANSLATORS: Readonly<Record<string, () => string>> = {
  'Mod-b': () => appI18n.t('shortcuts.bold'),
  'Mod-i': () => appI18n.t('shortcuts.italic'),
  'Mod-e': () => appI18n.t('shortcuts.inlineCode'),
  'Mod-Shift-x': () => appI18n.t('shortcuts.strikethrough'),
  'Mod-Shift-h': () => appI18n.t('shortcuts.highlight'),
  'Mod-k': () => appI18n.t('shortcuts.link'),
  'Mod-Shift-k': () => appI18n.t('shortcuts.insertWikiLink'),
  'Mod-.': () => appI18n.t('shortcuts.foldBullet'),
  'Mod-Enter': () => appI18n.t('shortcuts.followLinkOrCycleTask'),
  'Mod-Shift-Enter': () => appI18n.t('shortcuts.cycleCircleTask'),
  'Mod-Shift-7': () => appI18n.t('shortcuts.orderedList'),
  'Mod-Shift-8': () => appI18n.t('shortcuts.bulletList'),
  'Mod-Shift-9': () => appI18n.t('shortcuts.checkboxList'),
  'Alt-ArrowUp': () => appI18n.t('shortcuts.moveBlockUp'),
  'Alt-ArrowDown': () => appI18n.t('shortcuts.moveBlockDown'),
  'Meta-ArrowUp': () => appI18n.t('shortcuts.caretDocumentStart'),
  'Meta-ArrowDown': () => appI18n.t('shortcuts.caretDocumentEnd'),
  'Shift-Meta-ArrowUp': () => appI18n.t('shortcuts.selectDocumentStart'),
  'Shift-Meta-ArrowDown': () => appI18n.t('shortcuts.selectDocumentEnd'),
  Escape: () => appI18n.t('shortcuts.collapseSelection'),
  [AI_MENU_BINDING]: () => appI18n.t('shortcuts.openAiMenu'),
}

/** Localized user-facing description for one registered editor binding. */
export function editorShortcutDescription(binding: string, fallback: string): string {
  const heading = /^Mod-([1-6])$/.exec(binding)
  if (heading !== null) {
    return appI18n.t('shortcuts.heading', { level: heading[1]! })
  }
  return EDITOR_DESCRIPTION_TRANSLATORS[binding]?.() ?? fallback
}
