import { EDITOR_BINDING_DESCRIPTIONS, editorShortcutDescription } from '@/editor/keymap'
import { APP_COMMANDS } from '@/lib/commands/app-commands'
import { commandTitle } from '@/lib/commands/types'

/** One row of a shortcuts listing: a binding and what it does. */
export interface Shortcut {
  binding: string
  description: string
}

/**
 * Both keymap scopes, straight from their registries — never hand-listed, so
 * the ⌘/ cheat-sheet and the Keyboard settings section can't drift from the
 * bindings that actually fire.
 */
export const APP_SHORTCUTS: Shortcut[] = APP_COMMANDS.flatMap((command) => {
  if (!command.keybinding) {
    return []
  }
  return [
    {
      binding: command.keybinding,
      get description() {
        return commandTitle(command)
      },
    },
  ]
})

export const EDITOR_SHORTCUTS: Shortcut[] = Object.entries(EDITOR_BINDING_DESCRIPTIONS).map(
  ([binding, fallback]) => ({
    binding,
    get description() {
      return editorShortcutDescription(binding, fallback)
    },
  }),
)
