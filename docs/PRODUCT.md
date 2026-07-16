# Reflect Product Contract

## Product

Reflect is an open-source, local-first note-taking app for Mac and iPhone. It
helps an individual capture life chronologically in daily notes, connect ideas
through wiki links and backlinks, and retrieve their own Markdown with local
search or optional bring-your-own-key AI.

The product does not require a Reflect account. A user's graph is a normal
folder they can inspect, edit, copy, sync, and back up without Reflect.

## Target users and environment

Reflect is for people who keep a long-lived personal memory: writers,
researchers, founders, developers, and knowledge workers who value fast capture,
keyboard efficiency on desktop, touch-first capture on mobile, and ownership of
their source files.

The active product surfaces are:

- macOS, distributed as stable and beta Tauri builds;
- iOS, distributed through TestFlight from the same Tauri application;
- the Chrome capture extension and its native host;
- the read/discovery `reflect` CLI.

The shared macOS/iOS Tauri interface is available in Simplified Chinese and
English. Simplified Chinese is the product default; users can switch the app
language in Settings, and that device-level preference persists. Chrome
capture and CLI localization are separate follow-up scopes.

Windows, Android, and a browser-hosted web app are not active product targets.

## Experience and design direction

- Design source: mixed — product-driven local-first constraints translated
  through Reflect's established visual DNA.
- Design theme: **a quiet personal memory studio**.
- Product feel: calm, immediate, trustworthy, content-first, and native to the
  current platform.
- Inherited visual mechanisms: Inter typography, cool neutral surfaces, a
  restrained indigo accent, light structural borders, compact desktop chrome,
  and short non-spring motion.
- Not inherited: V1 account, subscription, hosted-service, E2EE, web-app, or
  Electron assumptions.

The editor and the user's writing are visually primary. Sync internals, model
identifiers, indexes, and diagnostics stay subordinate unless they block the
current task or the user opens an advanced surface. Detailed design rules live
in [DESIGN.md](./DESIGN.md).

## Product principles

- **Daily notes first.** Opening the app lands on today; capture defaults to the
  daily-note flow unless a more explicit note context is active.
- **Association over hierarchy.** Wiki links, backlinks, tags, and search are
  the organizing model. Filesystem folders are storage, not the primary UI.
- **Markdown is durable truth.** Notes and attachments remain useful without
  Reflect. Derived indexes may be rebuilt without losing note content.
- **Local-first and account-free.** The app works offline and does not require a
  Reflect service account.
- **No Reflect-hosted core APIs.** Optional providers are contacted directly
  after user configuration or an explicit platform action.
- **BYOK AI.** Users provide model and transcription credentials.
- **Private means no external content processing.** A note marked
  `private: true` must not have its content sent to AI, transcription,
  enrichment, or other external processors. This flag does not exclude the
  file from user-configured iCloud or Git backup.
- **Portable by construction.** The graph folder is the export and portability
  surface. A dedicated JSON/HTML/ZIP export suite is not in the active scope.
- **Platform-native input.** Core macOS workflows are keyboard reachable;
  mobile translates the same goals into touch-first flows.
- **Localized interface, durable writing.** App chrome, native menus, dates,
  status, recovery, and accessibility labels follow the selected app language.
  Changing it never rewrites existing user Markdown. App-created seed content
  uses the active language only when that content is first created.
- **Minimal UI.** New surfaces must earn space by serving capture, editing,
  retrieval, connection, or recovery.

## Active beta scope

The current product includes:

- daily and regular Markdown notes;
- the Meowdown hybrid/live-preview Markdown editor;
- wiki links, backlinks, aliases, tags, and readable filenames;
- local lexical search and desktop semantic search;
- optional BYOK note chat with cited local context;
- audio memos with raw recording preserved and optional BYOK transcription;
- Chrome capture for links, selections, screenshots, and optional page content;
- iCloud Drive sync as the primary Apple-device path;
- Git/GitHub backup and sync as the self-managed alternative;
- recoverable conflict handling and local history;
- pinning, tasks, templates, deep links, multi-window note views, and settings;
- read/discovery CLI commands such as `today`, `search`, and `show`.

## Explicit non-goals

Do not add these without a deliberate product-scope change:

- a Reflect account system or Reflect-hosted note, sync, AI, capture, or
  transcription backend;
- a browser-hosted web application;
- Windows or Android releases;
- Electron;
- E2EE as a core application architecture;
- a public plugin API;
- a dedicated JSON/HTML/ZIP export or migration suite;
- folders as the main organization model;
- automatic broad AI edits or multi-note patch application without a separately
  approved product and safety contract;
- simultaneous iCloud and Git sync for one graph;
- support for arbitrary third-party sync folders such as Dropbox or Google
  Drive without equivalent conflict and exclusion guarantees.

## Core user task contracts

### Capture and edit a thought

- Entry: launch Reflect, open Today, follow a note link, or open a note directly.
- Explicit context: a selected note or date wins over the default Today context.
- Input: natural Markdown editing, wiki-link autocomplete, paste/drop, or mobile
  touch editing.
- Action: persist the note to the graph and refresh derived search/backlink
  views.
- Result: the user remains in the edited note; the file can be reopened and the
  edit is discoverable without rebuilding the graph manually.
- Failure and recovery: a failed write must remain visible and retryable; it
  must not silently discard the current buffer. Daily notes cannot be deleted.

### Find and connect knowledge

- Entry: search, All Notes, a wiki link, a tag, an incoming backlink, or the CLI.
- Context: a link or note-specific entry preserves that note identity; a global
  search has no hidden folder context.
- Input: titles, body text, tags, dates, or wiki-link targets expressed in user
  terms rather than internal IDs.
- Result: opening a result lands on the real note; creating from an unresolved
  wiki link preserves the requested title and returns to a useful editing path.
- Failure and recovery: ambiguous or missing targets are explained without
  creating or opening an unrelated note.

### Keep a graph available across devices

- Entry: choose an iCloud graph, keep a graph on this device, or connect a Git
  remote.
- Context: one graph has one active sync transport. iCloud and Git are mutually
  exclusive for that graph.
- Action: save locally first, then let the selected transport reconcile changes.
- Result: notes remain usable offline and converge across configured devices.
  Status uses plain language such as “Backed up”, “Syncing”, or “Needs review”.
- Failure and recovery: network failure never blocks local editing. A conflict
  preserves recoverable versions and offers a clear keep-mine/keep-theirs/keep-
  both path when automatic resolution is unsafe.

### Use an external provider

- Entry: the user configures OpenAI, Anthropic, Google, OpenRouter, DeepSeek,
  Ollama Cloud, or an optional compatible Base URL, then explicitly invokes AI,
  transcription, or enrichment.
- Context: current note, selection, retrieved notes, and capture payloads are
  included only when allowed and relevant.
- Action: Reflect sends the minimum necessary permitted context directly to the
  selected provider or user-approved custom endpoint. Custom cloud endpoints
  require HTTPS; cleartext HTTP is reserved for exact local-loopback hosts.
- Result: provider setup offers curated model recommendations, an explicit live
  refresh, and exact custom-model entry. A configured provider exposes a
  connection test that reuses its saved key and endpoint, sends no note content,
  runs no generation, and changes no configuration. The UI distinguishes
  endpoint/key failure from a missing or unverified selected model so the user
  can retry, choose another model, or deliberately save an unverified custom
  model. Generated output cites or clearly relates to its source context and
  returns to the initiating note or workflow.
- Failure and recovery: `private: true` content is hard-blocked. Unsafe Base
  URLs are rejected before key validation or storage. A failed or unsupported
  model refresh leaves manual exact-ID entry available; fetched catalogs remain
  transient. Missing keys, provider failure, or offline state produce a local,
  understandable recovery path and never leak content through a fallback
  provider.

### Capture from outside the editor

- Entry: Chrome capture or an iOS share/capture entry point.
- Context: the graph selected by the capture bridge and the current platform
  capture contract are explicit.
- Action: preserve the raw capture locally, enrich only when allowed, create the
  durable note/assets, and surface the capture from the daily-note flow.
- Result: the capture is discoverable in the graph even if enrichment fails.
- Failure and recovery: queued raw input remains retryable; a graph switch or
  provider error must not silently send the capture to an unrelated graph.

## Key product data

- **Graph:** the user-selected notes folder and current workspace.
- **Daily note:** a date-addressed Markdown note and the default chronological
  capture surface.
- **Regular note:** a titled Markdown note connected through links and search.
- **Asset:** a normal file referenced by relative path.
- **Private note:** a note whose content is excluded from external processing,
  but not automatically from user-selected backup or file sync.
- **Chat history:** durable local AI conversation history; it is not part of the
  portable Markdown graph and does not sync between devices.
- **Conflict:** two versions that could not be merged safely; the user's content
  remains recoverable until resolution.

## Product success criteria

Reflect is successful when a user can:

1. open or create a graph without an account and immediately write in Today;
2. reopen the Markdown file and find the same content after restart;
3. connect notes naturally and retrieve them through backlinks or search;
4. edit safely offline and later see changes on another configured Apple
   device;
5. understand and recover from sync or write failures without learning Git,
   indexes, or conflict-manifest terminology;
6. optionally ask questions, transcribe audio, or enrich captures with their own
   provider while private-note boundaries remain absolute;
7. inspect the graph outside Reflect and retain useful Markdown and assets.

The UI is complete only when the applicable macOS and iOS flows are readable,
operable, keyboard/touch appropriate, and visually consistent with
[DESIGN.md](./DESIGN.md).

## Authority and change control

This document is the current product-scope and user-semantics authority.
Long-form vision, grounding briefs, and numbered plans provide history and
specialist detail; when they conflict with this file, this file wins until a
deliberate product change updates both.

A change to target users, active platforms, core task results, privacy meaning,
sync choices, or explicit non-goals requires this document to be updated before
the implementation is declared complete.
