# User Task Fidelity and Product Quality Gates

## Purpose

This document defines the cross-feature conditions for planning, validating,
and declaring Reflect work complete. A green build, a successful IPC call, or a
written file is not enough: the user must complete the intended task from the
real entry and receive a safe, understandable, durable result.

Use [PRODUCT.md](./PRODUCT.md) for product semantics,
[DESIGN.md](./DESIGN.md) for interaction and presentation, and
[ARCHITECTURE.md](./ARCHITECTURE.md) for implementation and validation tools.
This file governs gates, evidence, risk calibration, and completion language.

## Conflict and authority rules

- The user's latest explicit requirement can re-scope work. If it changes
  product, design, architecture, safety, or release behavior, update the
  corresponding authority before declaring completion.
- Product convenience cannot be rewritten by implementation convenience.
- `PRODUCT` decides user meaning and result; `DESIGN` decides interaction
  and presentation; `ARCHITECTURE` decides mechanism; this file decides proof.
- A P0 conflict between sources stops implementation until it is resolved.
- P1/P2 degradation requires a recorded reason, user impact, recovery condition,
  and explicit acceptance when it materially changes the requested result.
- Do not edit a contract after implementation merely to make a known-wrong
  behavior appear compliant.

## P0: semantic correctness and result safety

Any failed P0 blocks completion, merge, or publication.

### Entry, context, and real result

- Every user-visible action has a defined entry, explicit context, intended
  action, durable result, post-action location, and failure recovery.
- Explicit note, date, graph, window, capture, or selection context wins over a
  global default unless [PRODUCT.md](./PRODUCT.md) defines a different rule.
- UI state, navigation state, and durable files must agree. “Looks created here,
  saved elsewhere” is a failure.
- Different concepts keep different interaction models. Internal paths, IDs,
  frontmatter encoding, database rows, Git concepts, and provider payloads are
  not default user inputs.

### Durable user data

- Note and asset mutations preserve the Markdown/file truth defined by
  [ARCHITECTURE.md](./ARCHITECTURE.md).
- Projection rebuild, repair, migration, or deletion must not erase durable
  state that architecture explicitly marks non-rebuildable.
- External edits, unknown metadata, interrupted writes, disk-full behavior, and
  restart recovery must not silently corrupt or discard user content.
- A successful local edit remains successful if indexing, embeddings, sync, or
  a provider later fails.
- Destructive actions are explicit, scoped, and recoverable where the product
  promises recovery. Domain-forbidden actions, including deleting daily notes,
  stay forbidden rather than being added for generic CRUD completeness.

### Privacy, credentials, and outbound boundaries

- `private: true` content never reaches an external content processor,
  including AI, transcription, enrichment, retrieved context, attachments, or
  background tools.
- Privacy is enforced at every outbound call site and shared boundary, not only
  by hiding one UI button.
- A provider failure or missing credential never falls back to another provider
  or broader context silently.
- Credentials remain in OS secure storage and do not enter files, Git, logs,
  fixtures, screenshots, diagnostics, or generated artifacts.
- Backup/sync behavior and external processing remain distinct: private content
  may follow the user's selected file-sync/backup transport, as stated in the
  product contract, but may not be externally processed.

### Sync, conflicts, and lifecycle

- One graph uses iCloud or Git, never both.
- Device-local runtime/index directories do not ride a file-sync transport.
- Local editing never depends on network availability.
- A conflict or partial sync preserves recoverable content before it is marked
  resolved.
- Background, quit, resume, graph switch, secondary-window, and WebView
  lifecycle paths do not write to a stale graph, resurrect deleted content, or
  lose an acknowledged edit.

### Editor and round-trip fidelity

- Markdown parse/edit/serialize preserves supported content and tolerated
  unknown content across reopen.
- Wiki links, frontmatter, attachments, tasks, paste/drop, IME/composition, and
  rename behavior are verified at the appropriate shared layer.
- A UI-only fixture that bakes in known corruption or wrong context cannot be
  used as the product expectation.

## P1: complete and usable tasks

A failed core P1 means the implementation may exist but experience acceptance
is incomplete.

- Information priority is current task/content → necessary input/state → result
  and recovery → related context → diagnostics.
- Core workflows include applicable discover, enter, confirm, cancel, retry,
  recover, reopen, and continue states.
- Empty, loading, saving/processing, success, error, disabled, offline,
  read-only, private-blocked, and conflict states are covered when applicable.
- macOS core workflows remain keyboard reachable and expose visible focus.
- iOS workflows remain touch reachable, safe-area aware, and usable with the
  software keyboard open.
- A current task retains enough space when sidebars, inspectors, drawers,
  overlays, long content, system scrollbars, or larger text are present.
- Sync and recovery language stays in user terms; low-level diagnostics are
  progressive disclosure.
- A fresh install renders the shared macOS/iOS interface in Simplified Chinese;
  switching to English persists and updates React chrome, native menus, dates,
  overlays, status/recovery copy, and accessibility labels without exposing raw
  translation keys.
- Language changes do not rewrite existing Markdown, graph names, paths, or
  other durable user content. Locale-aware app seeds are verified only at their
  creation boundary.
- Provider/model configuration does not dominate the note, composer, result,
  citation, or recovery action.
- Provider model discovery never turns a vendor-controlled catalog into a
  closed allowlist: exact manual identifiers remain usable, and endpoint/key,
  unavailable-model, and unverified-model results remain distinguishable.
- Changes to a shared input or overlay primitive check sibling consumers and
  synthetic edge values rather than validating only the triggering screen.

## P2: visual and platform quality

After P0/P1:

- typography, spacing, color, iconography, motion, and material align with
  [DESIGN.md](./DESIGN.md);
- the interface does not become a generic card wall, marketing page, dense
  admin dashboard, or decorative AI surface;
- complete-window balance, readable measure, actual scroll ownership, and
  overlay placement are evaluated, not only isolated components;
- obvious roughness, instability, or platform mismatch on a core surface is a
  product defect, not optional final polish.

## Risk calibration and verification cost

Verification levels in [ARCHITECTURE.md](./ARCHITECTURE.md) describe cost and
scope. The three tracks below describe what must be proven. They are orthogonal.

- **Lightweight change:** documentation, comments, spelling, or copy that does
  not alter behavior or layout boundaries. Use L0/L1 and the minimum affected
  track. Independent black-box review is normally not applicable.
- **Local behavior change:** one component, local state, converter, or
  non-critical path. Use a focused task contract, targeted tests, adjacent
  states, and affected tracks.
- **Core journey or boundary change:** editor, routing/context, persistence,
  sync, privacy, provider calls, migration, IPC, lifecycle, shared primitives,
  main navigation, or data import/export. Use L2/L3, all applicable tracks, and
  independent black-box review.
- **Target-level delivery or release acceptance:** exercise affected core
  journeys on target platforms with external observable evidence. Unverified
  P0/P1 cannot be called complete.

Every track is recorded as Passed, Failed, Not applicable, or Not verified.
“Not run”, missing environment, and lack of time are Not verified, never Not
applicable.

## Pre-implementation task contract

Before coding a user-visible or high-risk change, record a proportionate
contract:

- entry and trigger;
- explicit context and precedence;
- user goal and user-facing input;
- business action and side effects;
- durable result and post-action UI/navigation;
- cancellation, failure, conflict, retry, and recovery;
- applicable states, platforms, and viewport/input conditions;
- semantic, interaction, and visual evidence;
- adjacent consumers and a counterexample that must remain unchanged.

For a spelling or low-risk documentation change, one sentence covering goal,
expected result, scope, and L0 check is sufficient. Do not force every small
change through a full product audit.

## Three-track validation

### Semantic track

Prove the entry context, domain action, durable truth, post-action result, and
failure safety. For file-backed behavior, inspect the real file/index boundary
as applicable; a mock callback alone is insufficient for a core journey.

### Interaction track

Operate the real or representative running surface. Verify discovery, input,
focus, keyboard/touch behavior, confirm/cancel, feedback, error recovery, and
re-entry. A static screenshot does not prove interaction.

CLI/API work still has an interaction contract: understandable arguments,
output, exit status, errors, and recovery.

### Visual track

Inspect the affected complete workspace at the target viewports and states from
[DESIGN.md](./DESIGN.md). Verify hierarchy, readable measure, scroll ownership,
long content, overlays, focus, platform feel, dark mode, and reduced motion as
applicable. “No overlap” is necessary but not sufficient.

## Independent black-box review

Core journeys, high-risk boundaries, and target-level deliveries require at
least one reviewer or fresh-context agent who did not implement the change.

- The reviewer starts from the product task and expected result, not the
  implementation explanation.
- Use clean data or a documented fixture.
- Start at the true user entry and inspect both the visible result and durable
  truth.
- Cover the normal case, an adjacent case, and a counterexample or known-bad
  behavior.
- Screenshots, logs, tests, and recordings are evidence; the implementer's
  checklist is not independent proof.

## Evidence record

Each Passed claim records:

- task contract or gate;
- environment, graph/fixture, platform, and entry;
- command or reproducible steps;
- expected and actual result;
- inspectable artifact such as a file, test output, log, screenshot, DOM/a11y
  state, or recording;
- uncovered scope and residual risk.

These cannot independently prove completion:

- compilation or app startup;
- unit/snapshot/API tests alone;
- a file write or round trip alone;
- one cropped screenshot;
- an unqualified “smoke tested” or “looks good” statement.

## Stable regression anchors

Use these when their boundary is affected:

- edit Today, background/quit mid-thought, reopen, and inspect the file;
- create/open from a wiki-link context and verify the actual result identity;
- rebuild the projection and verify Markdown plus explicitly durable local state
  survive;
- attempt AI, transcription, capture enrichment, and attachment context with a
  private note and verify no outbound request;
- choose iCloud or Git and verify the other transport cannot concurrently own
  the graph;
- land remote or iCloud changes while an editor is open and verify file, editor,
  index, and navigation converge;
- produce a conflict and verify recoverable versions exist before resolution;
- resize/open sidebars/overlays/keyboard with long content and verify the real
  scroll and focus boundaries;
- exercise the analogous CLI read path when a shared path/frontmatter/schema
  contract changes.

Counterexamples that constrain overreach:

- a README spelling change uses L0 and does not require application smoke tests;
- a CLI-only change marks the visual track Not applicable with a reason, while
  semantic and interaction tracks still apply;
- daily notes remain non-deletable even if generic collection guidance suggests
  full CRUD;
- a local style-only change does not authorize a product or navigation redesign.

## Completion status

- **Passed:** every P0 and applicable core P1 has sufficient evidence; risk-
  appropriate validation and required independent review are complete.
- **Conditionally passed:** P0 passes and only explicitly accepted non-core
  P1/P2 or environment gaps remain, with impact and next action recorded.
- **Failed:** any P0 fails, the core user task cannot be completed naturally, or
  a required P0/P1 remains unverified.

Only Passed, or Conditionally passed after explicit user acceptance, may be
reported as complete. The final report and
[session-handoff.md](../session-handoff.md) separately list verified,
unverified, failed, and residual-risk items.

## Validation record template

```markdown
### User task

- Entry and context:
- User goal:
- User-facing input:
- Required context inheritance:
- Visible/navigation/durable result:
- Failure, cancellation, and recovery:
- Boundary states and platforms:
- Adjacent case and counterexample:

### Evidence

- Semantic track:
- Interaction track:
- Visual track:
- Independent reviewer:
- Uncovered scope:
- Gate conclusion: Passed / Conditionally passed / Failed
```
