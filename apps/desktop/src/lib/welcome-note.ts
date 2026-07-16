import {
  getIndexMeta,
  listFiles,
  newNoteId,
  notePath,
  setIndexMeta,
  slugForTitle,
  upsertFrontmatter,
  writeNote,
} from '@reflect/core'
import { appI18n } from '@/i18n/i18n'

/**
 * The first-run seed (Plan 15 step 1): a brand-new graph gets one short,
 * pinned "How to use Reflect" note. It doubles as the optional-setup surface —
 * backup and AI keys are pointers into Settings, not a wizard — so onboarding
 * never gates the editor and "skipping" is just not reading the note.
 */

const WELCOME_TITLE = 'How to use Reflect'

/** Title-derived slug path, same birth rules as any titled note. */
export const WELCOME_NOTE_PATH = notePath(slugForTitle(WELCOME_TITLE))

/**
 * The `index_meta` key marking that onboarding was considered for this graph.
 * `index_clear` deliberately preserves `index_meta`, so the marker survives
 * index rebuilds; only deleting `.reflect/` wholesale resets it.
 */
export const WELCOME_SEEDED_META_KEY = 'welcomeSeeded'

function localizedWelcomeNote(): { path: string; source: string } {
  const title = appI18n.t('welcome.title')
  return {
    path: notePath(slugForTitle(title)),
    source: appI18n.t('welcome.body', { title }),
  }
}

export interface EnsureWelcomeNoteOptions {
  /** File-write generation (`graph.generation`) — pins the listing and write. */
  fileGeneration: number
  /** Index-session generation (`index_open`) — pins the meta marker. */
  indexGeneration: number
}

/**
 * Consider onboarding for this graph **exactly once** (find-or-create): when
 * the `welcomeSeeded` marker is absent, an **empty** graph (no markdown under
 * `daily/` or `notes/`) gets the welcome note, a graph with any note at all is
 * someone's existing data and only gets marked. Either way the marker lands,
 * so deleting the note — or emptying the graph entirely — never re-onboards.
 * The marker is stamped after the write: a failed seed retries on the next
 * open, and a retry that finds the note already on disk converges to marking.
 * Returns whether a seed happened.
 */
export async function ensureWelcomeNote(options: EnsureWelcomeNoteOptions): Promise<boolean> {
  if ((await getIndexMeta(WELCOME_SEEDED_META_KEY)) !== null) {
    return false
  }
  const files = await listFiles(options.fileGeneration)
  const seeded = files.length === 0
  if (seeded) {
    const welcome = localizedWelcomeNote()
    const source = upsertFrontmatter(welcome.source, { id: newNoteId(), pinned: true })
    await writeNote(welcome.path, source, options.fileGeneration)
  }
  await setIndexMeta(WELCOME_SEEDED_META_KEY, 'true', options.indexGeneration)
  return seeded
}
