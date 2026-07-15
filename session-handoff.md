# Reflect Session Handoff

Last updated: 2026-07-15
Branch: `codex/i18n-zh`
Repository: `https://github.com/leochanai/reflect-open`

## Current goal and contract

- Add internationalization to the shared macOS/iOS Tauri interface.
- Simplified Chinese (`zh-CN`) is the first-render and schema default.
- English (`en-US`) is selectable in Settings and persists as a device-level
  setting.
- Locale changes cover first-party React chrome, commands, native menus,
  dates, status/recovery copy, overlays, placeholders, and accessible names.
- Existing Markdown, graph names, paths, and existing welcome notes are never
  rewritten. A new empty graph receives a welcome note in the active language
  only at creation time.
- Chrome capture and CLI localization remain outside this change. Raw external,
  provider, or OS diagnostic detail may retain its source language while the
  surrounding state and recovery UI are localized.

## Completed in this session

- [x] Added `i18next` and `react-i18next`, typed `zh-CN`/`en-US` resources, a
  single shared i18n instance, date-fns locale selection, and a test baseline.
- [x] Added `settings.appLanguage` to the core settings schema and public
  exports with a `zh-CN` fallback.
- [x] Applied Chinese before the first production React render, then synchronized
  the persisted setting through `LocaleProvider` without a hydration blank.
- [x] Added desktop and mobile language controls and localized the shared
  macOS/iOS first-party interface, commands, dates, accessible labels, status,
  recovery, dialogs, and provider setup copy.
- [x] Localized the native macOS menu and serialized menu rebuilds on
  `languageChanged`.
- [x] Localized new-graph welcome seeding at the creation boundary while
  preserving the existing-file guard and existing user content.
- [x] Updated `PRODUCT`, `ARCHITECTURE`, `DESIGN`, and `QUALITY-GATES` with the
  localization contract and durable-content boundary.
- [x] Preserved the exact English UI/accessibility baseline where existing tests
  made it contractual, including interpolated graph paths and repository names.
- [x] Added settings-language hydration/persistence coverage and updated exact
  settings-document expectations for the new schema field.
- [x] Completed the required independent fresh-context review. It found five
  P1 gaps and no P0 issue; all five were resolved: note-conflict recovery,
  audio-memo recovery/progress, mobile onboarding/progress, the native-menu
  hydration race, and the persisted-language welcome-note race.
- [x] Registered the native-menu language listener before asynchronous menu
  construction and added a deferred-construction race test proving the latest
  hydrated language wins.
- [x] Made locale synchronization a layout effect and delayed one-time welcome
  seeding until settings hydration settles; a regression test proves a stored
  English preference cannot be permanently seeded with the default Chinese
  welcome note.
- [x] Added executable root `start.sh` / `stop.sh` helpers for the macOS Tauri
  development app. They use a repository-path-hashed detached `screen` session,
  keep logs under the system temporary directory, make repeated start/stop
  idempotent, and never use broad process-name killing.
- [x] Hardened failed-start reporting after a live smoke exposed delayed
  `screen` log flushing: the launcher now waits for the terminal log to settle,
  disables color noise, recognizes Rust-version failures, and prints the actual
  dependency requirement plus the active compiler version.
- [x] Fixed a post-upgrade false-negative in both lifecycle scripts: with
  `pipefail`, `screen -ls | grep -q` could report failure when `grep` closed the
  pipe early. Session output is now captured before exact-name matching, so
  multiple detached sessions no longer trigger SIGPIPE misclassification.

## Verification

- Task/risk: shared interface and settings contract; L2 with rendered fallback
  QA plus an independent fresh-context read-only review.
- `pnpm check` — passed (workspace typecheck, oxlint, and desktop React lint).
  Existing `max-lines` warnings remain for large files, including the two
  locale resource files; no lint errors.
- `pnpm --filter @reflect/desktop test` — passed: 226 files, 2033 tests.
- `pnpm --filter @reflect/core test` — passed: 94 files, 1307 tests.
- Six review-focused files — passed: 59 tests, including the two startup-race
  regressions and Chinese recovery/onboarding/progress copy.
- `pnpm build` — passed. Vite retained its existing large-chunk warning.
- `git diff --check` — passed.
- `bash -n start.sh stop.sh` — passed.
- Quick-script lifecycle smoke: after Homebrew Rust was upgraded to 1.97.0,
  `./start.sh` successfully built and staged both release sidecars, started Vite
  on port 1420, compiled all 682 desktop targets, and launched
  `target/debug/reflect-open`. A repeated start correctly reported the existing
  repository-specific session while leaving `ems-deployer-backend` untouched.
- Rendered desktop viewport (1440x980): `http://127.0.0.1:1420/` loaded with
  `html[lang="zh-CN"]`, Chinese first-run UI, non-empty DOM, no framework error
  overlay, and no console warnings/errors before interaction.
- Rendered iPhone 15 Pro viewport: `?platform=ios` loaded Chinese navigation,
  dates, settings, and accessible labels. Switching the unique English radio
  changed `html[lang]` to `en-US`, dates/navigation/settings to English, and
  retained the original English sample Markdown unchanged.
- Language persistence was verified through the real settings IPC contract in
  `settings-provider.test.tsx`. The browser-only dev bridge intentionally keeps
  settings in memory and recreates them on page reload, so it cannot prove
  restart persistence.

## Tooling limitations and unverified items

- The Browser plugin could not start because macOS rejected its bundled
  `classic-level.node` as having an invalid code signature. Rendered QA used
  the bundled Playwright runtime with system Chrome after that failure.
- The plain-browser iOS dev bridge logs expected missing-native-window,
  keyboard, and audio-recorder bridge diagnostics. These are not localization
  regressions and the rendered surface had no framework error overlay.
- A packaged/native macOS menu was not visually inspected in a Tauri window;
  construction, translated labels, and language-change rebuild behavior are
  covered by tests and source review.
- No physical iPhone/iPad run was performed. Safe-area and keyboard behavior
  were not changed structurally, but final native accessibility pronunciation
  remains device evidence.
- A local Git commit was explicitly requested and performed. No push, PR,
  publication, or release was requested or performed.
- A follow-up local Git commit for the `screen` session-detection fix was
  explicitly requested and performed. It was not pushed.

## Current risks

- Locale resources are intentionally centralized but exceed the repository's
  advisory 500-line limit. Split them by stable namespace only if future
  maintenance needs it; do not add speculative abstraction in this change.
- External diagnostic payloads can still be English by contract. Future call
  sites must localize the surrounding state and recovery action without hiding
  the original detail.
- Chrome capture and CLI remain English until a separately approved scope
  establishes their language and persistence contracts.

## Next best action

1. When the current development session is no longer needed, run `./stop.sh`;
   it was not invoked in the final smoke because the user had just started the
   app intentionally.
2. If native-device evidence is required before merge, run the macOS Tauri app
   and one iOS simulator/device pass in both languages, checking the native menu,
   settings persistence after restart, long-label wrapping, safe areas, and
   VoiceOver names.
3. Push the current branch or publish only on explicit request.
