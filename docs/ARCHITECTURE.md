# Reflect Architecture

## Purpose and authority

This document is the current engineering fact source for Reflect's module
boundaries, data flows, platform constraints, commands, and verification
strategy. Numbered plans and decision records explain how the system arrived
here; when an older plan describes an unrealized or superseded boundary, this
document governs current development.

## System shape and stack

Reflect is a local-first Tauri 2 application built from one pnpm/Turborepo and
one Cargo workspace.

- UI: React 19, TypeScript, Vite, Tailwind CSS, shadcn/Radix primitives.
- Desktop/mobile shell: Tauri 2 with a Rust native crate.
- Editor: first-party Meowdown through `@meowdown/core` and
  `@meowdown/react`.
- Shared TypeScript: `@reflect/core`, `@reflect/db`, and
  `@reflect/utils`.
- Query/state: Kysely over the typed IPC dialect, TanStack Query, React
  providers/hooks, and editor-owned document state.
- Storage: Markdown and assets on disk; SQLite/FTS5/sqlite-vec projections
  under the graph's ignored `.reflect/` directory.
- Native capabilities: Rust file IO, SQLite, Git/libgit2, embeddings, keychain,
  watchers, windows, dialogs, and platform plugins.
- Tests and static sensors: Vitest, Testing Library, oxlint, ESLint,
  TypeScript, Cargo fmt/clippy/test, and GitHub Actions.
- Package manager: pnpm 11, declared by the root `packageManager` field.

There is no Reflect application server and no browser-hosted web app. External
providers are optional direct connections initiated from the local app.

## Repository map

```text
reflect-open/
├── apps/
│   ├── desktop/              # React app plus the Tauri macOS/iOS crate
│   │   ├── src/
│   │   │   ├── components/   # Product views and local UI primitives
│   │   │   ├── editor/       # Meowdown binding and editor/session behavior
│   │   │   ├── hooks/        # UI-facing behavior and platform adapters
│   │   │   ├── lib/          # Shell-local controllers and orchestration
│   │   │   ├── mobile/       # Touch-first mobile surface tree
│   │   │   ├── providers/    # App/session lifecycles and shared UI state
│   │   │   └── routing/      # Typed desktop route behavior
│   │   └── src-tauri/        # Rust capabilities, commands, configs, generated targets
│   ├── cli/                  # Self-contained read/discovery Rust CLI
│   ├── extension/            # Chrome MV3 capture extension
│   └── native-host/          # Native-messaging capture spooler
├── packages/
│   ├── core/                 # Reusable TypeScript domain, IPC clients, providers, engines
│   ├── db/                   # Kysely schema, generated types, IPC dialect
│   └── utils/                # Small platform-neutral utilities
├── crates/index-schema/      # Shared SQLite migrations
├── plugins/                  # First-party Tauri mobile plugins
├── design-system/            # Tokens, assets, visual DNA, reference primitives
├── docs/                     # Harness, decisions, plans, platform and product docs
└── .github/                  # CI and release automation
```

## Module boundaries

### Reusable TypeScript domain

`packages/core` owns logic that is useful across product surfaces or that can
be expressed against typed injected capabilities:

- Markdown parsing, serialization, frontmatter, links, paths, and note identity;
- typed IPC clients and data schemas;
- search, embeddings, AI/provider clients, capture processing, audio processing,
  and sync engines;
- reusable privacy, error, file-change, graph, and settings contracts;
- domain operations that do not depend on React or a specific window lifecycle.

`packages/core` is not the exclusive home of every TypeScript decision.
Current code also has legitimate shell-local orchestration.

### Application shell and controllers

`apps/desktop/src/lib`, hooks, and providers may own behavior that is coupled to
the application lifecycle, current window, editor session, browser events, or
platform surface, for example:

- adopting and disposing per-graph backup/iCloud controllers;
- coordinating open editor sessions with file mutations;
- responding to focus, visibility, online, quit, or mobile background events;
- query invalidation and UI-facing state adaptation;
- selecting desktop versus mobile presentation.

React components remain presentation-oriented. Large parsing, persistence,
network, migration, or reusable domain policy must move into a helper,
controller, hook, or `@reflect/core` as appropriate. The deciding question is
reuse and lifecycle coupling, not a blanket directory ban.

### Rust native layer

`apps/desktop/src-tauri` and first-party plugins own native capabilities:

- guarded filesystem and graph operations;
- SQLite migrations, queries, FTS, and vector integration;
- Git operations and credential-backed transport;
- OS keychain, dialogs, windows, recent graphs, updater, and native events;
- file/iCloud watchers, embeddings, capture-host registration, and mobile
  keyboard/recording primitives.

Tauri commands validate untrusted payloads and expose narrow operations. Product
composition should remain in TypeScript unless native correctness or platform
semantics require Rust.

### CLI and capture boundaries

The `reflect` CLI is intentionally self-contained Rust. It reads Markdown and
the shared index schema without requiring the desktop app or Node runtime.
Parity-sensitive contracts such as paths, frontmatter, hashes, and schema
versions require shared fixtures or parity tests.

The browser extension never writes the graph or SQLite directly. It sends a
capture envelope through the native host/inbox; the app validates, enriches,
and commits durable files.

### Meowdown boundary

Editor parsing, round-tripping, keybindings, slash menus, wiki links,
checkboxes, paste/drop, and mobile editor behavior may originate in the
first-party Meowdown repository at `~/repos/meowdown`. Diagnose both
repositories. If the root cause belongs to Meowdown, fix and review it there
rather than adding a Reflect-only workaround.

## Durable data and projections

### Graph contract

```text
<graph>/
├── daily/YYYY-MM-DD.md
├── notes/<readable-name>.md
├── assets/
├── audio-memos/
└── .reflect/
    ├── index.sqlite
    ├── tmp/
    └── device-local runtime state
```

Markdown and normal assets are durable user data. The index is a device-local
projection that may be rebuilt.

The one deliberate projection exception is durable AI chat history in the
`chat_*` tables. Index repair, wipe, or rebuild operations must preserve those
tables. Chat history is local to a device and is not part of Markdown sync.

Unknown frontmatter and external edits must not make a note unreadable. Stable
identity, aliases, readable filenames, and minimal-diff writes protect links
across rename and outside-tool edits.

### Core write path

1. An entry point resolves the current graph, note/date, and platform intent.
2. The editor or domain action validates and adapts user input.
3. The write reaches the guarded filesystem/session channel.
4. File-change events notify open documents, indexing, embeddings, capture or
   audio reconcilers, and sync scheduling.
5. The SQLite projection updates and TanStack Query invalidates relevant views.
6. The UI remains on or navigates to the durable result promised by the entry
   point.

The file write is truth. Projection failure may degrade search or derived views
but must not undo a successful Markdown write.

### Sync and conflicts

A graph uses exactly one sync family:

- iCloud Drive is the primary Apple-device path. The app observes the container,
  requests downloads, resolves safe conflicts deterministically, and archives
  consumed conflict versions before marking them resolved.
- Git/GitHub is the self-managed path. Local commits, fetch/merge, conflict
  surfacing, and push are driven by the backup controller.

Never run iCloud and a Git remote against the same graph. `.reflect/` and
`.git/` must not ride a file-sync provider. Dropbox, Google Drive, and other
arbitrary folder-sync systems are unsupported unless they gain equivalent
conflict and exclusion guarantees.

Local edits never wait for the network. Background/quit paths flush durable
local state but do not silently broaden network authority.

## External services, privacy, and secrets

Potential outbound boundaries include:

- OpenAI, Anthropic, Google, OpenRouter, DeepSeek, Ollama Cloud, or a
  user-configured compatible AI endpoint;
- transcription providers;
- GitHub or a user-configured Git remote;
- iCloud Drive as an operating-system file transport;
- Chrome capture and optional page enrichment;
- official-build exception diagnostics and release/update housekeeping described
  in [privacy.md](./privacy.md).

Every untrusted input crossing JSON, IPC, file metadata, provider response,
extension/worker payload, or external boundary is validated with Zod or the
equivalent Rust type/validation layer.

`private: true` is enforced at every external content-processing call site.
It blocks note content, selections, capture material, attachments, transcription
context, and retrieved context from leaving the device. It is not an encryption
or backup-exclusion flag.

API keys and credentials live in OS keychain/secure storage. They never belong
in Markdown, Git, `.reflect/`, logs, fixtures, screenshots, or generated
artifacts.

AI provider entries may persist a custom API Base URL beside the provider and
model, but never the credential. Custom cloud endpoints must use HTTPS; HTTP is
accepted only for exact loopback hosts (`localhost` and `127.0.0.1`) so local
model servers remain usable without allowing cleartext credentials or note
content onto a LAN or the public network. URL credentials, queries, and
fragments are rejected before key validation or persistence. The Tauri HTTP
scope mirrors that policy: arbitrary HTTPS ports plus cleartext loopback only.

Provider endpoints are resolved by operation rather than assuming one path has
every protocol surface. In particular, Ollama's documented `/api` base uses
`/api/ps` for authentication and `/api/tags` for model discovery, while model
generation continues through its OpenAI-compatible `/v1/chat/completions`
surface. A configured bare Ollama host or explicit `/api` base resolves to
those siblings. The official Ollama host and exact loopback hosts also accept a
compatible `/v1` base; a remote custom `/v1` or other compatibility path is
preserved verbatim as an OpenAI-compatible gateway.

Live model discovery belongs to `packages/core/src/ai`: provider responses are
validated before model identifiers and labels reach the UI. Curated models stay
first, live-only models are appended by exact identifier, and only the selected
model identifier is persisted. The fetched catalog is transient, and a failed
listing never removes manual exact-ID entry.
When a listing declares another page but the selected identifier is not on the
current page, availability remains unverified rather than being reported as
unavailable.

Configured-provider connection tests stay in the shared provider settings
controller: read the existing key from OS Keychain, pass it with the configured
provider/Base URL to the same no-content authenticated probe used during add,
then inspect the selected identifier through the model-listing endpoint when
available. The result carries endpoint/key status separately from model
available, unavailable, or unverified status. The action does not persist
settings or fetched catalogs, replace credentials, run a model generation, or
fall back to another provider. Desktop rows and the mobile management drawer
own only transient testing/result presentation.

## State ownership

- Durable note truth: Markdown/assets in the graph.
- Derived searchable state: SQLite, FTS, vectors, and indexed metadata.
- Durable device-local exception: chat history.
- Server/query projections: TanStack Query over typed IPC.
- Open document state: Meowdown/editor sessions, not a duplicate global store.
- Shared UI/session state: focused providers and hooks.
- Shell lifecycle: controllers in `apps/desktop/src/lib` mounted by providers.
- Credentials: OS keychain.
- Generated platform projects and schemas: generated artifacts; edit their
  source templates or migrations instead of hand-patching generated output.

## Context propagation and semantic adapters

Explicit entry context wins over a global default:

- a selected date targets that daily note;
- a wiki link targets its resolved or requested note identity;
- a secondary window preserves its note role;
- a capture envelope and graph pointer determine the capture destination;
- a graph-scoped sync/settings action applies only to that graph.

The Today fallback applies only when the product contract specifies default
capture and no more specific note/date context exists.

User interaction models must remain distinct from persistence formats. Boolean,
single-select, multi-select, dates, relationships, note targets, and provider
choices use appropriate controls or CLI arguments; adapters translate them to
frontmatter, paths, IDs, or JSON. UI users must not maintain internal IDs,
comma-separated encodings, index rows, Git branches, or conflict manifests.

Tests for context-sensitive behavior should cover the visible entry, command or
controller input, durable file location, derived result, post-action selection,
and failure recovery as one chain.

## UI implementation constraints

Specific visual and interaction rules are in [DESIGN.md](./DESIGN.md).
Engineering constraints are:

- consume `@reflect/design-system` tokens through the app's Tailwind theme;
- check `apps/desktop/src/components/ui/` before creating primitives;
- use existing shadcn/Radix overlays for dialogs, popovers, drawers, dropdowns,
  tooltips, selects, and menus;
- when an anchored overlay pattern recurs, centralize viewport clamping,
  outside-dismiss, Escape, focus restore, and keyboard navigation in a shared
  primitive while leaving business actions in domain wrappers;
- preserve macOS menus, shortcuts, multi-window roles, draggable regions, and
  compact desktop density;
- preserve iOS safe areas, keyboard height, caret visibility, touch target
  sizes, background/resume durability, and platform navigation expectations;
- implement relevant default, empty, loading, error, disabled, offline,
  conflict, and reduced-motion states;
- do not place internal diagnostics ahead of the current note, input, result,
  recovery action, or sync status the user actually needs.

### Localization boundary

- `apps/desktop/src/i18n/` owns the bundled `zh-CN` and `en-US` resources,
  typed translation keys, date-fns locale selection, and the single i18next
  instance shared by the macOS/iOS React surfaces.
- `settings.appLanguage` is a device-level setting. Its schema fallback is
  `zh-CN`; the production entry applies that default before the first React
  render, then `LocaleProvider` applies the persisted preference after settings
  hydration.
- React surfaces subscribe through `react-i18next`. Shell controllers and
  non-React helpers read the same instance through `appI18n`; do not create a
  second translation store or duplicate localized constants in feature code.
- Native menu construction reads translated command/menu labels and rebuilds
  on `languageChanged`. Date and month formatting use the matching date-fns
  locale. Tests initialize the shared instance with an English baseline and
  switch explicitly when asserting Chinese behavior.
- Locale changes affect presentation and future app-seeded defaults only. They
  do not migrate paths, rewrite existing notes, or translate provider/OS
  diagnostic payloads whose original detail is needed for recovery.

## Code conventions

- Kebab-case directories and TypeScript/React filenames.
- One focused React component per file unless a tiny private helper is
  inseparable.
- Named exports for components; props interfaces use the component name plus
  `Props`.
- Import specific React APIs; never add `use client` or `use server`.
- Prefer interfaces for object shapes and type aliases for unions,
  intersections, and mapped types.
- No `any` or `as any`. Avoid assertions unless a boundary has already
  established the invariant.
- Use strict null handling, discriminated unions, and exported type guards when
  they clarify a public contract.
- Public functions and APIs have explicit return types and documentation.
- Named functions use function declarations; callbacks may use arrows.
- Prefer async/await and functional composition over classes.
- Use `Selectable`, `Insertable`, and `Updateable` for Kysely boundaries.
- Normalize casing once at the boundary; TypeScript surfaces are camelCase.
- Comments explain non-obvious decisions, invariants, or failure behavior, not
  the syntax immediately below them.

## Commands

Run commands from the repository root.

```bash
corepack enable
pnpm install

pnpm dev
pnpm tauri dev
pnpm tauri:dev
pnpm tauri:ios:dev "iPhone 17 Pro"

pnpm check
pnpm test --run path/to/test
pnpm build
```

Rust commands that compile the desktop crate require sidecars first:

```bash
pnpm --filter @reflect/desktop sidecar
cargo test -p reflect-cli
cargo test -p reflect-open
# Broader, when justified:
cargo test --workspace
```

Release and TestFlight commands are documented in
[macos-distribution.md](./macos-distribution.md) and
[ios-testflight.md](./ios-testflight.md). They change external state and require
explicit user authorization.

## Verification strategy

Verification cost and product proof are separate. Select L0-L3 here, then cover
the semantic, interaction, and visual tracks required by
[QUALITY-GATES.md](./QUALITY-GATES.md).

- **L0 — inspection:** review the diff and file scope; run
  `git diff --check`; use deterministic scripts for links, headings, counts,
  schemas, or transformations.
- **L1 — targeted:** run the touched unit tests plus relevant typecheck/lint or a
  focused script.
- **L2 — integration:** run the relevant package build, integration tests,
  sidecar/IPC/Rust tests, or a platform command.
- **L3 — smoke:** launch the real app and complete one to three critical user
  journeys, inspecting the durable result and applicable visual states.

Default escalation:

- documentation, comments, and low-risk copy: L0, optionally L1;
- local logic or a component: L1, escalating for shared state or boundaries;
- persistence, migration, sync, privacy, provider calls, IPC, startup,
  background lifecycle, shared UI primitives, routing, import/export, or core
  journeys: L2/L3;
- explicit delivery, release readiness, smoke, e2e, or acceptance request: L3.

For desktop Rust builds/tests, stage sidecars first. Run only targeted tests by
default; the GitHub workflow supplies the broad Node test shards, build, Rust
fmt, clippy, and workspace tests. A local `pnpm check` remains required before
declaring implementation work done unless the task is documentation-only and
the skip is recorded.

Visual verification uses the viewports and state matrix in
[DESIGN.md](./DESIGN.md). Core/high-risk journeys require independent black-box
review as defined by [QUALITY-GATES.md](./QUALITY-GATES.md).

## Release, branch, and generated-file boundaries

- Development branches from `next`; normal PRs target `next`.
- `master` advances only through the stable-release flow.
- PR titles use conventional commits and describe user behavior.
- Do not commit, push, create a PR, publish, release, upload, or mutate an
  external service unless the user explicitly requests that action.
- Never hand-edit the version in `apps/desktop/package.json`, changelogs, or
  `.github/release-please/` manifests; release-please owns them.
- Treat `apps/desktop/src-tauri/gen/` as generated. Change
  `ios.project.yml` or the appropriate source and regenerate when required.
- Preserve unrelated user changes. Check `git status` before editing, staging,
  and handoff.
- Destructive graph/index operations, production resource changes, credential
  changes, and release actions require explicit approval and a recovery plan.

## Documentation maintenance

- Product scope or user-result changes update [PRODUCT.md](./PRODUCT.md).
- Module, data, platform, interface, storage, sync, or verification changes
  update this document.
- Interaction, information architecture, visual, motion, responsive, or
  accessibility changes update [DESIGN.md](./DESIGN.md).
- Only stable cross-feature gate or evidence-policy changes update
  [QUALITY-GATES.md](./QUALITY-GATES.md).
- Every completed development or audit turn updates
  [session-handoff.md](../session-handoff.md) with actual evidence, skipped
  checks, risk, and the next action.
