# Reflect Agent Guide

## Purpose

This file is the entry map for agents working in Reflect. Detailed product,
architecture, design, and quality decisions live in their domain documents.

## Read before changing the repository

Read these in order:

1. [docs/PRODUCT.md](docs/PRODUCT.md)
2. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
3. [docs/DESIGN.md](docs/DESIGN.md) for any UI, interaction, motion,
   accessibility, responsive, macOS, or iOS work
4. [docs/QUALITY-GATES.md](docs/QUALITY-GATES.md)
5. [session-handoff.md](session-handoff.md)

Then read the target file, its direct callers, relevant tests, and the nearest
specialist document or decision record.

Domain authority:

- `PRODUCT` decides users, scope, user meaning, and results.
- `DESIGN` decides information architecture, interaction, and presentation.
- `ARCHITECTURE` decides internal mechanisms, module/data boundaries, and
  verification commands.
- `QUALITY-GATES` decides cross-feature gates, evidence, and completion.
- `session-handoff` records only current evidence, risk, and next actions.

The user's latest explicit requirement can change a contract. When it does,
update the relevant authority instead of making code and documentation disagree.
Stop on unresolved P0 conflicts; do not choose whichever source is easiest to
implement.

## Non-negotiable product and safety boundaries

- Daily notes are the default chronological capture surface.
- Wiki links, backlinks, tags, and search are the organization model; folders
  are storage, not the primary product hierarchy.
- Markdown and normal assets are durable user truth.
- SQLite under `.reflect/` is rebuildable except for the explicitly durable
  `chat_*` history. Rebuild/repair must preserve that history.
- Reflect has no hosted core APIs or required account. Optional providers are
  direct, user-approved connections.
- `private: true` content never goes to AI, transcription, enrichment, or
  other external content processors. Enforce this at every outbound call site.
- Credentials live in OS secure storage, never Markdown, Git, `.reflect/`,
  logs, fixtures, or screenshots.
- One graph uses iCloud or Git, never both. Other arbitrary file-sync folders
  are unsupported.
- The graph folder is the portability/export surface. Do not add a dedicated
  JSON/HTML/ZIP export suite without a product-scope change.
- Core macOS workflows are keyboard reachable; iOS equivalents are touch-first
  and safe-area/keyboard aware.
- Tauri is the shell; do not introduce Electron or a browser-hosted web app.
- The core remains MIT open source.

## Working rules

- Evaluate whether a request fits product goals, safety, architecture, and
  quality before editing. Explain a refusal and safer alternative for harmful
  or incompatible work.
- For non-trivial or high-risk work, state the goal, success criteria, scope,
  assumptions, risks, and simpler alternative before implementation. Ask for
  sign-off when direction changes public APIs, migrations, release behavior,
  security, or broad UX. Direct requests and obvious local fixes may proceed
  once context is understood.
- Make the smallest coherent change that achieves the goal. Do not add
  speculative features, unrelated refactors, compatibility shims, or formatting
  churn.
- Read existing files before editing and follow the nearest stable,
  well-tested conventions.
- Verify factual answers against source and trace behavior to its final output.
  State what remains unverified.
- Diagnose shared-input, schema, configuration, credential, template, helper,
  and call-chain failures horizontally. Fix the common layer when appropriate
  and test synthetic boundary values; do not patch only the reported component.
- Use deterministic tools for counting, filtering, projection, schema checks,
  and mechanical conversion.
- Check `git status` before editing, staging, and handoff. Preserve unrelated
  user changes. Use a dedicated worktree or branch for implementation work.
- Do not commit, push, create a PR, publish, release, upload, or mutate an
  external service unless the user explicitly requests that action.
- Destructive graph/index operations, production resource changes, credential
  changes, migrations with irreversible effects, and release actions require
  explicit approval and a recovery plan.

## User-task contract and verification

For a core or high-risk change, establish before coding:

- entry and explicit context;
- user-facing input and domain action;
- visible, navigation, and durable result;
- cancellation, failure, conflict, retry, and recovery;
- applicable semantic, interaction, and visual tracks;
- adjacent consumers and a counterexample that must remain unchanged.

Select L0-L3 verification from
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), then satisfy the applicable
tracks in [docs/QUALITY-GATES.md](docs/QUALITY-GATES.md). A build or unit test
does not by itself prove a user task. Core/high-risk journeys require
independent black-box review.

Every completed development or audit turn updates
[session-handoff.md](session-handoff.md) with actual commands/evidence,
unverified items, risk, and the next best action. Long-lived rules belong in the
domain documents, not the handoff.

## Common commands

Run from the repository root:

```bash
pnpm dev
pnpm tauri dev
pnpm tauri:dev
pnpm tauri:ios:dev "iPhone 17 Pro"

pnpm check
pnpm test --run path/to/test
pnpm build
```

Before Cargo work that compiles the desktop crate:

```bash
pnpm --filter @reflect/desktop sidecar
cargo test -p reflect-cli
cargo test -p reflect-open
```

Use targeted tests by default. Run broader package/workspace checks when the
risk or request warrants them. Documentation-only work normally uses L0/L1 and
records why runtime smoke tests were not run.

## Repository-specific implementation rules

- Reflect is a pnpm/Turborepo React + TypeScript application in a Tauri/Cargo
  workspace. The macOS and iOS products are platform surfaces of
  `apps/desktop`.
- `packages/core` owns reusable domain logic; `apps/desktop/src/lib`, hooks,
  and providers may own shell/window/lifecycle orchestration; Rust owns guarded
  native capabilities. See the exact boundary in `ARCHITECTURE`.
- Editor behavior may belong to the first-party Meowdown checkout at
  `~/repos/meowdown`. Fix a Meowdown root cause there instead of papering over
  it in Reflect.
- Use strict TypeScript: no `any`/`as any`; validate untrusted boundaries
  with Zod; normalize casing once; use Kysely helper types; document public
  APIs; prefer async/await and focused functional modules.
- Use kebab-case files/directories, named component exports, explicit props
  interfaces, specific React imports, and one focused component per file.
- Check `apps/desktop/src/components/ui/` before creating UI primitives.
  Popovers, menus, dialogs, drawers, tooltips, selects, and other overlays use
  the existing shadcn/Radix primitives.
- Consume design tokens instead of scattering raw visual values. UI work must
  satisfy `docs/DESIGN.md`, including platform viewports, states, focus,
  reduced motion, safe areas, and complete-workspace validation.
- Tauri commands are registered in `apps/desktop/src-tauri/src/lib.rs`;
  frontend calls use `@tauri-apps/api/core`; plugin permissions belong in
  `apps/desktop/src-tauri/capabilities/`.
- Stage sidecars before desktop Cargo compilation. Tauri dev/build commands
  stage them automatically.

## Branch, release, and generated-file rules

- Development branches from `next`; normal PRs target `next`.
- `master` advances only through the stable-release flow.
- If the user explicitly requests a PR, its title uses a conventional-commit
  prefix and describes user behavior.
- Release-please exclusively owns the version in
  `apps/desktop/package.json`, changelogs, and
  `.github/release-please/` manifests. Never hand-edit them.
- Treat `apps/desktop/src-tauri/gen/` as generated. Change source templates
  such as `ios.project.yml` and regenerate when required.
- TestFlight and macOS release helpers are documented in
  `docs/ios-testflight.md` and `docs/macos-distribution.md`. Do not hand-roll
  release/upload flows unless debugging those helpers with explicit approval.

## Completion

Call work complete only when:

- the requested behavior is implemented without unrelated scope;
- applicable P0/P1 gates and risk-appropriate checks have evidence;
- the real result has been inspected for core journeys;
- UI changes pass relevant platform/state/viewport checks;
- product, architecture, design, or gate authorities are updated when their
  contracts changed;
- the handoff records completed, unverified, failed, and residual-risk items;
- no unrequested commit, publication, release, or external mutation occurred.
