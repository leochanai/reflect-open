# Reflect Product Design

## Design source and reference DNA

Reflect's design direction is mixed:

- product-driven by a local-first personal writing tool used for sustained
  capture, editing, retrieval, and recovery;
- informed by the established V1 visual DNA in
  `design-system/`, without inheriting V1 product architecture or commercial
  assumptions.

Inherited design mechanisms:

- Inter as the product typeface;
- a cool neutral canvas with restrained indigo emphasis;
- compact, quiet desktop chrome and content-first hierarchy;
- hairline borders, mostly flat surfaces, gentle radii, and shadows limited to
  floating layers;
- thin functional iconography;
- short fades and state washes instead of spring or decorative movement;
- the familiar desktop sidebar/editor relationship.

Not inherited:

- account, sign-in, pricing, subscription, hosted-service, E2EE, web-app,
  Electron, or cross-platform-parity claims;
- V1 brand copy that contradicts [PRODUCT.md](./PRODUCT.md);
- marketing-site glass, glows, or hero composition inside the note-taking app;
- legacy layout combinations that conflict with iOS, safe areas, accessibility,
  or current product tasks.

The marketing visual DNA in `design-system/` is reference material for brand
assets only. It does not create a web-app or marketing-site product requirement.

## Design position

### Chosen theme: a quiet personal memory studio

Reflect should feel like a private place to think: immediate enough for a
fleeting idea, structured enough to recover knowledge later, and calm enough to
stay open all day. The interface is not a dashboard. The note, the current
input, and the next meaningful relationship are the product.

The theme constrains implementation:

- capture and editing get the shortest path and most space;
- navigation is stable and compact rather than promotional;
- related context appears near the note but does not compete with it;
- sync, AI, and diagnostics use progressive disclosure;
- mobile reorders the experience around reachability and the software keyboard
  instead of shrinking the desktop shell.

### Considered alternatives

- **Networked knowledge atlas:** expressive and appropriate for graph
  exploration, but too spatial and decorative for the daily writing default.
- **Personal productivity dashboard:** efficient for status scanning, but it
  overweights cards, counters, and task state relative to memory and prose.
- **Quiet personal memory studio:** selected because it serves both immediate
  capture and long-form thinking while translating cleanly to macOS and iOS.

## Design priorities

- **P0:** core tasks are readable and operable; no lost input, blocked recovery,
  critical truncation, overlap, or inaccessible action.
- **P1:** information architecture, platform behavior, component states,
  resizing, safe areas, and input methods remain coherent.
- **P2:** typography, spacing, color, iconography, motion, and material feel
  express the chosen theme consistently.
- **P3:** decorative polish and non-essential micro-interactions.

P0/P1 always win over visual novelty. Restore polish through better layout,
progressive disclosure, or reduced motion rather than sacrificing the task.

## Platforms, viewports, and input

### macOS

- Default Tauri window: 1300 × 650.
- Compact validation target: 1024 × 650.
- Common validation target: 1300 × 650.
- Wide validation target: 1600 × 1000.
- Input: keyboard and pointer, with menu/shortcut parity for core workflows.
- Modes: light and dark; system scrollbars; reduced motion.

The compact target is a validation viewport, not a declared minimum window
constraint. If the application introduces enforced minimum dimensions, the
Tauri config and this file must change together.

### iOS

- Compact phone validation target: 390 × 844 CSS pixels.
- Large phone validation target: 430 × 932 CSS pixels.
- iPad compatibility target: 768 × 1024 in the current “large phone” posture.
- Input: touch, software keyboard, selection handles, optional hardware
  keyboard.
- Modes: light and dark, portrait first, safe areas, reduced motion, Dynamic
  Type/accessibility text checks where supported by the WebView surface.

Simulator dimensions are representative. Real-device behavior, safe-area
insets, keyboard frames, and native accessibility output have final authority.

### Language and localization

- Simplified Chinese is the default interface language; English is selectable
  from Settings on both macOS and iOS.
- A language change updates navigation, commands, native menus, dates, status,
  recovery copy, overlays, placeholders, and accessibility labels as one
  coherent surface.
- Brand names, provider/model identifiers, repository coordinates, shortcuts,
  and user-authored content remain literal where translation would change
  meaning. Raw provider or OS error detail may remain in its source language,
  but the surrounding state and recovery action are localized.
- Switching language must not rewrite existing Markdown or rename an existing
  graph. New app-seeded content may use the active language at creation time.
- Validate both languages at compact desktop and phone widths. Controls wrap,
  reflow, or widen within their existing hierarchy; critical actions and
  accessible names never rely on truncated text.

## Spatial model

Treat these as separate layout boundaries:

1. **Window/screen:** the complete platform surface.
2. **Workspace:** navigation plus the active task.
3. **Scroll viewport:** the region that owns long-content scrolling.
4. **Readable content column:** the width-limited note or result content.
5. **Overlay layer:** menus, drawers, dialogs, tooltips, and transient status.

### Desktop

- The primary sidebar is approximately 260px and uses the sunken surface.
- The main workspace flexes; the editor prose measure is approximately 46rem
  when centered or semi-width.
- Content-width constraints apply to prose, not to the whole scroll viewport.
  The scrollbar remains at the owning pane edge.
- Secondary/context sidebars may collapse or resize but must leave the editor
  usable at the compact target.
- Traffic-light clearance and drag regions must not steal pointer events from
  navigation or controls.

### Mobile

- Each screen fills the viewport and declares its own scrolling region.
- Safe-area padding belongs to the screen shell or fixed control that needs it,
  not to nested content repeatedly.
- The keyboard-height bridge controls caret visibility and keyboard-adjacent
  controls. Fixed controls must not sit behind the keyboard.
- Tab bars, status pills, audio controls, sheets, and the editor must share a
  consistent bottom-space contract.
- Horizontal carousels must not create unintended document scrolling.

## Information architecture

### Desktop task hierarchy

1. Current note/editor or current primary result.
2. Note identity, date, save/conflict state, and immediate editing actions.
3. Search, backlinks, related notes, tasks, or chat needed to continue.
4. Graph switching, settings, history, and secondary tools.
5. Provider, index, permission, and low-level sync diagnostics.

The desktop shell may expose Today, All Notes, Tasks, search/command palette,
chat, settings, pinned notes, backlinks, and secondary note windows. Adding a
new top-level surface requires a product need that cannot fit the current
capture/edit/retrieve/connect/recover model.

### Mobile task hierarchy

Mobile uses a touch-first stack and focused screens for Today/daily notes,
regular notes, All Notes/search, Tasks, Chat, graph selection, and Settings.
The currently active note or result owns the screen. Desktop sidebars become
navigation, drawers, sheets, or inline groups only when that representation
preserves the task and remains reachable.

### System-state language

Use ordinary product language:

- “Backed up”, “Syncing”, “Needs review”;
- “Keep mine”, “Keep theirs”, “Keep both”;
- “This note is private” and a direct explanation of the blocked external
  action;
- a specific recovery action such as Retry, Open note, Choose graph, or
  Reconnect.

Do not require users to understand commits, branches, WAL files, indexes,
tombstones, manifests, watcher events, or internal provider payloads.

## Core surfaces and states

### Today and note editor

- Goal: capture and develop a thought with the shortest path.
- Primary content: date/title, editor, current selection, and necessary save or
  conflict state.
- Secondary content: backlinks, related notes, formatting, audio, and note
  actions.
- States: new/empty, loading, editable, saving, save failure, private,
  conflict, offline, read-only/blocked, very long note, attachments, and active
  autocomplete.
- Desktop: preserves keyboard flow and readable prose width.
- Mobile: preserves caret visibility, touch selection, safe areas, and
  background/foreground recovery.

### Search, All Notes, and navigation

- Goal: find a real note and continue work.
- Primary content: query/filter input and scannable results.
- States: empty query, loading, no results, results, long titles/snippets,
  index degraded, and keyboard/touch selection.
- Result navigation must land on the selected note and preserve a useful back
  path.

### Backlinks and related context

- Goal: reveal connections without interrupting writing.
- Show source identity and enough snippet context to decide whether to open it.
- Empty state stays quiet; large result sets paginate or virtualize without
  making the editor itself the scroll container.

### Chat and AI actions

- Goal: ask about permitted local context without making the model the center of
  the product.
- The composer, answer, citations, stop/retry, and current context outrank model
  metadata.
- States: no provider, empty history, streaming, stopped, provider failure,
  offline, private-content block, and cited answer.
- Private blocking is explicit and local; the UI never offers a silent provider
  fallback.

### Sync, conflicts, onboarding, and settings

- Goal: choose where the graph lives, understand health, and recover.
- Onboarding prioritizes iCloud, with keep-on-device and Git alternatives
  clearly available.
- A graph never appears to have iCloud and Git enabled simultaneously.
- Settings presents user decisions first. Advanced diagnostics are opt-in.
- Each configured AI provider offers an explicit connection test in its
  management surface. It stays in place while testing and reports success,
  invalid credentials, an unreachable endpoint, a missing selected model, or
  an unverified model without implying that note content was sent or
  configuration was changed.
- Provider setup keeps curated models as quiet recommendations, offers an
  explicit refresh beside the model control, and always accepts an exact custom
  model identifier. Loading, loaded, rejected-key, and unavailable-list states
  stay inline; a failed refresh does not disable manual entry. Desktop uses a
  keyboard-searchable combobox and mobile preserves the same behavior in its
  touch settings sheet.
- Conflict review protects both versions until the user confirms resolution.
- States include first run, no graph, downloading, offline, credential missing,
  sync error, conflict, destructive confirmation, and successful recovery.

### Capture and audio

- Goal: preserve raw input immediately and enrich later.
- Recording/capture state must distinguish capturing, saved locally,
  processing, completed, failed, and retryable.
- Transcription or enrichment failure must not visually imply that the raw
  capture was lost.

## Design system

### Tokens and color

`design-system/tokens/` is the visual-token source. Product code consumes
semantic mappings through `apps/desktop/src/styles/index.css`.

- Canvas: white/near-white light surfaces; deep navy dark surfaces.
- Structure: cool gray sunken, raised, hover, border, and text roles.
- Accent: indigo `#4F46E5` family for selection, primary actions, focus, and
  small moments of identity.
- Destructive: semantic red only for destructive/error meaning.
- Status: use semantic colors plus text/icon/state; color alone is insufficient.
- Marketing purples/glass are not default product-app surfaces.

### Typography

- Inter is the default product family.
- Editor prose is at least 16px and visually outranks chrome.
- Desktop chrome typically uses 12–14px with clear weight and contrast.
- Headings use a stable scale and sentence case.
- Code and shortcut glyphs use the existing mono/system shortcut roles.
- Long localized strings must wrap or reflow; critical labels do not truncate
  without an accessible full value.

### Spacing and material

- Use the existing 4px-based spacing tokens.
- Common controls use gentle radii; cards/panels are reserved for real
  containment, not decoration.
- Hairline borders carry most hierarchy.
- Shadows are for floating layers, not every section.
- Avoid nested cards, thick shadows, large empty hero regions, and decorative
  gradients in the product app.

### Components

- Reuse `apps/desktop/src/components/ui/` before creating a primitive.
- Buttons express one clear verb and support focus, hover/active, disabled, and
  loading behavior where applicable.
- Inputs use the semantic control that matches the concept; internal IDs or
  serialized lists are never the default input model.
- Menus, popovers, dialogs, tooltips, drawers, and selects use the shared
  shadcn/Radix primitives.
- Repeated anchored overlays share positioning, viewport clamping,
  outside-dismiss, Escape, focus restoration, and keyboard navigation.
- Icons are thin, functional, current-color SVGs. Prefer the vendored Reflect
  icons when available; use Lucide for missing concepts at matching weight.
- Lists, not decorative cards, are the default for notes, tasks, search results,
  and settings rows.

## Motion and interaction

- State transitions are generally 100–150ms.
- Prefer fades, color washes, and small opacity/position transitions.
- Do not use bounce or spring as a default product motion.
- Motion explains entry, dismissal, selection, or structural change; it does
  not delay typing, search, navigation, or recovery.
- Respect reduced-motion preferences by removing non-essential movement while
  retaining immediate state feedback.
- Pointer hover never carries information unavailable to keyboard, touch, or
  assistive technology.

## Accessibility

- Meet WCAG AA contrast for body text, controls, focus, and status where the
  WebView rendering stack permits measurement.
- Every core desktop workflow is keyboard reachable with visible focus.
- Focus enters and leaves overlays predictably and returns to the trigger.
- Mobile interactive targets should be at least 44 × 44 CSS pixels unless a
  platform-native compact control provides an equivalent accessible target.
- Inputs have labels; icons have accessible names when they act as controls.
- Lists, headings, dialogs, alerts, progress, and status changes expose
  appropriate semantics.
- Editor work covers IME/composition, paste, undo/redo, selection, dictation,
  and screen-reader behavior proportionate to the changed feature.
- Reduced motion, high text scaling, long content, and dark mode are validation
  states, not optional polish.

## Visual acceptance

For UI changes, capture or inspect the affected real flow at the applicable
targets:

| Platform | Viewport/state | Required checks |
| --- | --- | --- |
| macOS | 1024×650 compact | sidebar/editor remain usable; no clipped primary action; overlay clamping |
| macOS | 1300×650 default | complete workspace hierarchy, content width, scroll ownership |
| macOS | 1600×1000 wide | prose does not become too wide; auxiliary space stays subordinate |
| macOS | light + dark | contrast, focus, selected, hover, disabled, error |
| iOS | 390×844 phone | safe areas, touch targets, keyboard/caret, fixed controls |
| iOS | 430×932 phone | layout does not simply stretch; sheets and long content remain natural |
| iPad | 768×1024 compatibility | current large-phone posture is usable and honestly limited |
| iOS | light + dark + reduced motion | readable states and non-motion feedback |

Core-flow acceptance starts at the true entry and inspects the durable result:

1. launch/open graph → Today → type/link/paste → background/reopen;
2. search or backlink → open result → navigate back;
3. edit on one configured device → sync → inspect on the other → exercise a
   recoverable failure/conflict state when relevant;
4. invoke AI/transcription/capture with permitted content and confirm the
   private-content block separately;
5. resize desktop or open the software keyboard while long content, an overlay,
   and an auxiliary surface are present.

Component stories and cropped screenshots cannot replace the complete workspace.
Acceptance checks the window/screen, workspace, real scroll viewport, readable
column, overlays, focus, and persisted outcome together.

## Change control

This file is the interaction and visual authority. Update it when changing
information architecture, primary navigation, platform posture, layout
boundaries, component states, tokens, motion, accessibility, or visual
acceptance. Product behavior remains governed by [PRODUCT.md](./PRODUCT.md);
implementation remains governed by [ARCHITECTURE.md](./ARCHITECTURE.md).
