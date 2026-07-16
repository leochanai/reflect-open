# Reflect Session Handoff

Last updated: 2026-07-16
Branch: `main`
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
  content, invokes no generation, mutates no settings, and reports testing,
  success, invalid, or unreachable feedback.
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

## Tooling limitations and unverified items

- No real DeepSeek or Ollama Cloud credential is available, so authenticated
  vendor generation remains unverified; request construction/status handling
  use injected transports.
- No physical iPhone/iPad run has been performed. Native mobile safe-area,
  keyboard, and accessibility pronunciation remain device evidence.
- No disposable real DeepSeek/Ollama Cloud credentials were available; the
  rendered connection journey used a local endpoint and dummy key.

## Current risks

- Locale resources intentionally remain centralized and exceed the advisory
  500-line limit; split only when maintenance warrants it.
- Arbitrary user-approved HTTPS requires broad Tauri HTTPS capability. Runtime
  schema validation and redirect refusal remain mandatory at every outbound AI
  call site.
- Provider model catalogs are vendor-controlled and require routine updates.
- External diagnostic payloads may remain in their source language; surrounding
  state and recovery actions must stay localized.

## Next best action

1. Commit the integration branch, fast-forward `main`, and push both refs.
2. Run native macOS and iOS device/simulator passes in both languages when
   release-level evidence is required.
3. With disposable provider credentials, smoke DeepSeek and Ollama Cloud auth
   plus one response without logging secrets.
