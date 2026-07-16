# Reflect Session Handoff

Last updated: 2026-07-16
Branch: `main`
Repository: `https://github.com/leochanai/reflect-open`

## Current task contract

- Entry: macOS Settings → AI Providers → Add provider or a configured provider
  row, and the equivalent iOS Settings add/manage drawers.
- Input: provider, optional Base URL, default model, API key, and whether the
  entry becomes the default.
- Action: normalize and validate the endpoint, make a no-content authenticated
  key probe, store the key in the OS keychain, and persist only provider/model/
  Base URL/key hint in settings. A configured provider can be tested again with
  its saved key and endpoint without changing settings or running generation.
  Actual model calls use the same normalized Base URL and refuse redirects.
- Result: DeepSeek and Ollama Cloud are selectable; a configured custom
  endpoint is visible in the provider row/manage sheet and is used by chat and
  other shared AI call sites. Connection tests expose testing, success, invalid
  key, and unreachable states in place.
- Failure/recovery: unsafe URLs are rejected before probe or key storage; a
  rejected key stores nothing; an unreachable endpoint offers the existing
  second-submit “Save anyway” path; cancel preserves no draft. A failed saved
  connection test is retryable and does not mutate the provider or key.
- Security boundary: HTTPS on arbitrary hosts/ports; cleartext HTTP only for
  exact `localhost` and `127.0.0.1`; reject URL credentials, query, and fragment.
- Adjacent behavior that must remain unchanged: entries without `baseUrl` use
  provider defaults, and official OpenAI continues to use Responses while a
  custom OpenAI-compatible endpoint uses Chat Completions.

## Completed in this session

- [x] Added `deepseek` and `ollama-cloud` to the settings schema and provider
  catalog, with current default endpoints and curated model choices.
- [x] Added the optional normalized `baseUrl` setting and exported its Zod
  policy for both platform UIs.
- [x] Routed DeepSeek, Ollama Cloud, and custom provider endpoints through the
  shared AI SDK model factory; custom OpenAI uses the broadly compatible Chat
  Completions surface.
- [x] Added provider/default-aware key probes. Ollama Cloud uses its
  authenticated no-content `/api/ps` endpoint because its model list is public.
- [x] Prevented AI model and key-validation requests from following redirects;
  the Tauri transport maps Fetch strict redirect mode to `maxRedirections: 0`.
- [x] Added Base URL fields, provider-specific placeholders, safety copy,
  validation, responsive scrolling, persistence, and custom-endpoint display
  to desktop and mobile settings.
- [x] Added per-provider connection tests to desktop rows and the mobile manage
  drawer. They use the saved key/provider/Base URL, reuse the no-content probe,
  prevent duplicate in-flight attempts, and report accessible status feedback
  without mutating settings or invoking generation.
- [x] Expanded the Tauri HTTP scope to arbitrary HTTPS ports plus cleartext
  loopback only; added the two official provider origins to CSP.
- [x] Updated product, architecture, privacy, and porting authorities.
- [x] Preserved unrelated work; only this feature scope is intended for the
  explicitly authorized commit and merge. No release or publication was run.

## Verification

- Task/risk: core provider/persistence/network-permission and cross-platform UI
  change; L2 completed and the macOS L3 settings journey passed. Native iOS L3
  remains unverified.
- Semantic track: **Passed.** Schema, normalization, unsafe-host rejection,
  provider catalog, key-probe routing, redirect refusal, SDK request URL/body,
  keychain/settings separation, and old no-override behavior are covered.
- Interaction track: **Passed on macOS; conditionally passed cross-platform.**
  Desktop and mobile component tests cover discovery, entry, successful add,
  invalid key, unreachable/save-anyway, unsafe HTTP, normalization,
  cancel/focus paths, saved-key connection success/failure, retry, duplicate
  click suppression, and the no-mutation contract. The native macOS dialog was
  also operated without saving: both new providers were discoverable, their
  defaults rendered, remote HTTP produced the inline error, localhost HTTP
  cleared it and showed the custom-endpoint warning, and cancel returned to
  Settings without adding a provider. The latest native bundle exposed a
  keyboard-accessible `Test connection` button on the configured provider row.
- Visual track: **Passed for the exercised macOS light-mode viewport.** The
  native dialog and configured-provider row remained readable at 1232x768 while
  displaying provider, endpoint, validation, warning, and connection-action
  states. Dark mode, reduced motion, narrower macOS sizes, and native iOS
  viewports remain unverified.
- Independent black-box review: **Passed for the implementation review.** A
  fresh-context reviewer found two issues: WHATWG loopback aliases weakened the
  literal-host contract, and Ollama Cloud's cosmetic audio-title fallback was
  not explicit. Raw-authority validation plus alias tests fixed the first;
  comment/test coverage made the intentional low-cost fallback explicit. The
  reviewer rechecked both, reported them closed, and returned no P0/P1/P2. A
  separate connection-test review found three P1s: a mobile late-result race,
  App Review stub-key false success, and misleading Keychain failure copy.
  Attempt invalidation, forced real probing for saved entries, clearer recovery
  copy, and regression tests closed all three; re-review returned Pass with no
  remaining P0/P1/P2.
- Gate conclusion: **Conditionally passed cross-platform.** Implementation,
  L0-L2, independent review, and the exercised macOS L3 journey are green;
  native iOS and the remaining macOS visual-state matrix are the validation
  gaps.

### Commands and evidence

- `pnpm --filter @reflect/core test --run src/settings/schema.test.ts src/ai/provider-catalog.test.ts src/ai/validate-key.test.ts src/ai/language-model.test.ts src/ai/audio-memo-title.test.ts`
  — 5 files, 63 tests passed.
- `pnpm --filter @reflect/desktop test --run src/components/settings/ai-providers-section.test.tsx src/mobile/ai-provider-actions-drawer.test.tsx`
  — 2 files, 28 tests passed, including success, invalid, missing-key,
  unreachable, Keychain failure recovery, forced demo-key probing, retry,
  duplicate-click, late-result invalidation, and no-mutation paths.
- `pnpm --filter @reflect/core test --run src/ai/validate-key.test.ts` — 7 tests
  passed, including the saved-entry forced-probe boundary.
- `pnpm test` — all 5 test tasks passed: core 1,328, desktop 2,037,
  extension 28, db 4, utils 8 (3,405 total).
- `pnpm check` — passed. Existing max-lines warnings remained in
  `graph-provider.tsx` and `indexer.ts`; the touched settings schema is 500 lines
  and introduces no new warning.
- `pnpm build` — passed. Existing Sentry-token and large-chunk warnings remain.
- `pnpm --filter @reflect/desktop tauri info` — configuration parsed; local
  Rust/Xcode/Tauri environment reported healthy (dependency update notices only).
- `pnpm --filter @reflect/desktop sidecar` — both macOS sidecars staged.
- `pnpm --filter @reflect/desktop tauri build --config src-tauri/tauri.dev.conf.json --no-bundle`
  — passed; native release binary built at `target/release/reflect-open`.
- `pnpm --filter @reflect/desktop tauri build --config src-tauri/tauri.dev.conf.json --bundles app`
  — passed; bundled `target/release/bundle/macos/Reflect Dev.app`.
- Native macOS Computer Use smoke — passed at 1232x768 in light mode: the
  provider menu exposed DeepSeek and Ollama Cloud; DeepSeek showed
  `https://api.deepseek.com` / DeepSeek V4 Pro; Ollama Cloud showed
  `https://ollama.com/v1` / GPT-OSS 120B; `http://example.com/v1` was rejected;
  `http://localhost:11434/v1` was accepted with the disclosure warning; the
  dialog was cancelled and no test key/configuration was saved.
- Latest native macOS bundle smoke — the configured DeepSeek row rendered
  `Test connection` without overlap and exposed it as an accessibility button.
  The real saved key was intentionally not transmitted during visual QA.
- In-memory mobile preview — opened the iOS-shaped Settings/add-provider flow,
  entered `http://localhost:18765/v1` and a dummy key, and triggered save against
  a local CORS mock. Chrome focus changed to the user's active tab before the
  post-save/test status could be inspected, so this is not claimed as native or
  end-state evidence.
- The Browser plugin could not run because its bundled `classic-level.node`
  had an invalid local code signature. Native Computer Use and component tests
  supplied the available interaction evidence instead.
- `git diff --check` and JSON parsing with `jq` — passed.

## Unverified

- No real DeepSeek or Ollama Cloud credential was available, so authenticated
  live generation was not run. Request construction and status handling are
  verified with injected transports; official unauthenticated endpoints were
  checked only for routing/auth behavior.
- The saved-provider connection action was not operated on a native iOS build,
  and the mobile browser preview's final success state was not observed. macOS
  dark mode, full keyboard-only traversal, reduced motion, and narrower
  viewports were not exercised.
- No physical iPhone run was performed.

## Current risks

- Provider model catalogs are vendor-controlled and will need routine updates.
- Arbitrary user-approved HTTPS requires a broad Tauri HTTPS capability. The
  settings boundary still validates URLs and AI redirects are disabled, but a
  future webview-compromise threat model may justify a guarded Rust request
  command with runtime per-request URL validation.
- A local Ollama-compatible server ignores the API key but the OpenAI-compatible
  client and existing form require a non-empty value; users can enter the
  conventional placeholder `ollama`.
- Mobile retains its pre-existing curated-model-only picker; desktop continues
  to support a custom model id.

## Next best action

1. Run the add/manage/connection-test drawer journey on an iOS simulator or
   physical iPhone with a disposable localhost-compatible endpoint.
2. With provider-specific test credentials, smoke DeepSeek and Ollama Cloud
   authentication and one generated response without logging request secrets.
3. Exercise macOS dark mode, keyboard-only traversal, reduced motion, and a
   narrower supported viewport.
