# Reflect Session Handoff

Last updated: 2026-07-16
Branch: `codex/ollama-model-discovery`
Repository: `https://github.com/leochanai/reflect-open`

## Current task contract

- The shared macOS/iOS Tauri UI supports `zh-CN` and `en-US`; Simplified
  Chinese is the first-render/schema default and the device-level selection is
  persisted as `settings.appLanguage`.
- Existing Markdown, graph names, paths, and existing welcome notes are never
  rewritten. Only a newly seeded welcome note follows the active language.
- Root `start.sh` / `stop.sh` manage only this checkout's repository-hashed,
  detached `screen` development session and its temporary log.
- AI settings support OpenAI, Anthropic, Google, OpenRouter, DeepSeek, and
  Ollama Cloud, plus an optional custom Base URL. HTTPS is allowed on arbitrary
  hosts/ports; cleartext HTTP is allowed only for exact `localhost` and
  `127.0.0.1`; credentials, query, fragment, and redirects are rejected.
- Configured providers expose a localized connection test on desktop and
  mobile. It uses the saved Keychain key/provider/Base URL, sends no user
  content, invokes no generation, mutates no settings, and reports endpoint/key
  status separately from selected-model availability.
- Ollama accepts a bare host plus documented `/api` Base URLs; the official and
  exact-loopback hosts also accept compatible `/v1` URLs. Authentication uses
  `/api/ps`, live model discovery uses `/api/tags`, and inference resolves to
  `/v1/chat/completions`; remote custom `/v1` and other compatibility paths
  remain unchanged as OpenAI-compatible gateways.
- Provider setup keeps curated model recommendations, can explicitly refresh a
  transient provider catalog, and always accepts an exact custom model ID.
  Desktop and mobile share the same model and save-anyway semantics.
- Chrome capture and CLI localization remain outside the approved i18n scope.

## Completed

- [x] Added the shared typed `i18next` / `react-i18next` layer, `zh-CN` and
  `en-US` resources, locale-aware dates, native-menu rebuilds, persisted
  language controls, localized recovery/accessibility copy, and active-language
  welcome-note seeding.
- [x] Added and smoke-hardened executable root `start.sh` / `stop.sh` helpers
  using a repository-specific detached `screen` session without broad process
  killing.
- [x] Added DeepSeek and Ollama Cloud, normalized custom Base URLs, shared AI
  model/key-probe routing, strict redirect refusal, Tauri HTTP/CSP permissions,
  privacy disclosures, and desktop/mobile provider configuration UI.
- [x] Added localized Base URL validation/disclosure and localized saved-provider
  connection testing while retaining the mobile late-result race guard and the
  forced real probe for a saved App Review stub key.
- [x] Preserved custom Base URLs through OpenAI/Gemini audio transcription, so
  recorded audio and credentials never silently fall back to an official host.
- [x] Bounded provider probes to 15 seconds, invalidated stale/unmounted add-form
  attempts, and locked provider fields/close gestures while a probe or save is
  in flight.
- [x] Installed the plain-browser mobile dev bridge before app-wide providers
  mount, and limited browser `fetch` fallback to the explicit dev harness so
  native provider/GitHub traffic keeps using the Tauri HTTP transport.
- [x] Reconciled the previously separate `codex/i18n-zh` and
  `codex/ai-providers-base-url` histories without rewriting either source branch.
- [x] Replaced Ollama's single-base assumption with operation-specific auth,
  model-list, and inference endpoints, including `/api` ↔ `/v1` resolution for
  official, local-loopback, and nested standard Ollama hosts.
- [x] Added Zod-validated provider model discovery for OpenAI-compatible,
  Anthropic, Gemini, OpenRouter, DeepSeek, and Ollama response shapes; fetched
  catalogs are transient and merge after curated recommendations by exact ID.
- [x] Added live-model refresh, exact custom-model entry, stale-request guards,
  and distinct endpoint/key, model-unavailable, and model-unverified feedback
  to desktop and mobile provider setup and saved-provider testing.
- [x] Closed fresh-review boundary cases: exact manual IDs now win even when a
  catalog entry is a substring match; remote custom `/v1` gateways stay
  OpenAI-compatible; an incomplete Gemini page cannot produce a false
  unavailable result; refresh clears an old save-anyway downgrade.

## Verification

- `pnpm check` passed after conflict resolution. The only findings were the
  existing/advisory `max-lines` warnings for six established large files,
  including the two centralized locale resources.
- `pnpm test -- --reporter=dot` passed after the HTTP transport correction:
  desktop 2,058, core 1,332, extension 28, utils 8, and db 4 tests (3,430
  total).
- `pnpm build` passed. Expected non-blocking output: no Sentry upload token and
  the existing large-chunk advisory.
- `bash -n start.sh stop.sh` passed. `./start.sh` launched the hashed detached
  `reflect-open-dev-536930133` session and the Tauri dev binary; `./stop.sh`
  stopped only that session. The unrelated `ems-deployer-backend` screen
  session remained running.
- Rendered Playwright QA against the real `?platform=ios` dev harness passed:
  desktop first-rendered `zh-CN`; mobile switched `zh-CN → en-US → zh-CN`;
  DeepSeek and Ollama Cloud were visible; remote HTTP was rejected; localhost
  HTTP was accepted; add-provider and localized connection testing completed.
  A local CORS endpoint observed two authenticated `GET /v1/models` probes and
  no note content.
- The repository Browser plugin was attempted first but macOS rejected its
  bundled `classic-level.node` signature; Computer Use also could not attach to
  the native dev window. System Chrome + Playwright was the recorded fallback.
- Independent black-box review found the custom-transcription endpoint gap and
  stale add-form/timeout risks; all were fixed with focused regression tests.
  Its final post-fix review reported no P0-P3 blockers. Probe-stage cancel now
  safely invalidates the attempt; only active Keychain/settings persistence
  briefly blocks close.
- `pnpm --filter @reflect/core test --run ...` passed 40 provider endpoint,
  model-discovery, validation, routing, and catalog tests. The final focused
  desktop regression command passed 15 tests; the independent reviewer reran
  34 Core and 40 Desktop tests.
- `pnpm check` passed after the model-discovery change. The only output was the
  same six advisory `max-lines` warnings already recorded for established
  files.
- `pnpm test -- --reporter=dot` passed across the workspace. A quiet rerun
  confirmed all 1,352 Core tests. Its first concurrent Desktop pass had three
  unrelated timeout/state failures; both failed files then passed alone (6/6),
  and the full Desktop suite passed 231 files / 2,069 tests. Extension, DB, and
  utils remained green. Expected jsdom canvas/native-shell diagnostics remained
  non-failing.
- `pnpm build` passed. Expected non-blocking output remained the missing Sentry
  upload token and existing large-chunk advisory.
- Playwright QA against `http://127.0.0.1:1420/?platform=ios` passed at 390×844
  light and 430×932 dark/reduced-motion. A local CORS provider observed only
  authenticated `/api/tags` and `/api/ps` requests; no `/api/models` or
  generation request occurred. Refresh loaded two models, an exact list-external
  ID survived the combobox, add required explicit save-anyway after the model
  was not found, and the saved-provider test reported valid connection plus
  missing model.
- Independent post-fix review reported no P0-P3 blockers after exercising the
  substring custom-ID, remote `/v1` gateway, Gemini continuation, and stale
  save-anyway cases.

## Tooling limitations and unverified items

- No real DeepSeek or Ollama Cloud credential is available, so authenticated
  vendor generation remains unverified; request construction/status handling
  use injected transports.
- No physical iPhone/iPad run has been performed. Native mobile safe-area,
  keyboard, and accessibility pronunciation remain device evidence.
- No disposable real DeepSeek/Ollama Cloud credentials were available; the
  rendered connection journey used a local endpoint and dummy key.
- Native desktop provider settings were covered by component/integration tests,
  but the plain-browser desktop entry stops at graph onboarding and did not
  provide a rendered desktop dialog. Native macOS visual smoke remains release
  evidence rather than implementation evidence for this turn.

## Current risks

- Locale resources intentionally remain centralized and exceed the advisory
  500-line limit; split only when maintenance warrants it.
- Arbitrary user-approved HTTPS requires broad Tauri HTTPS capability. Runtime
  schema validation and redirect refusal remain mandatory at every outbound AI
  call site.
- Provider model catalogs are vendor-controlled. Live refresh reduces stale
  recommendations, while exact manual entry remains the recovery path for
  pagination, private models, or gateways without a usable list endpoint.
- External diagnostic payloads may remain in their source language; surrounding
  state and recovery actions must stay localized.

## Next best action

1. Run native macOS and iOS device/simulator passes in both languages when
   release-level evidence is required.
2. With disposable provider credentials, smoke Ollama Cloud `/api/ps`,
   `/api/tags`, and one `/v1/chat/completions` response without logging secrets.
3. Commit and publish only when the user explicitly requests Git closeout.
