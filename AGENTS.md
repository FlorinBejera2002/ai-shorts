# Project instructions

## Notion task tracking

Before starting every new project task, create a new ticket on the **Sneep Cut > IT** board in Notion, even when a matching or related ticket already exists. Do not reuse or repurpose an existing ticket for a new task. Keep the newly created ticket's status current as work progresses, and when the task is finished and verified, move that ticket to **Done**.

Exception: requests to create, edit, prepare, or publish reels do not require a Notion ticket. Do not create or update Notion tickets for this reel production workflow unless the user explicitly asks for one. This exception does not apply to software changes to Sneep Cut.

## Working approach

- Treat requests for changes as authorization to implement and verify them. Resolve routine choices from the existing code and task context; ask only when missing information materially changes the outcome. Continue independent, authorized work while awaiting an answer.
- Completion means the requested behavior is implemented, relevant checks have run, and failures caused by the change are addressed. When the task includes running the app, inspect the result and fix issues before handing it back. Report any remaining blocker or skipped verification explicitly.
- Preserve unrelated working-tree changes. Prepare a concrete, reviewable result before requesting any additional approval; do not add approval pauses for routine local edits or checks. Deployment and destructive data operations require authorization for that action.
- For frontend component edits, preserve component-scoped Fast Refresh: changing one component must update that boundary without restarting the frontend container or reloading the whole page. Verify state is preserved when changing reload or development-server behavior.
- Sidebar navigation must preserve the mounted dashboard layout, sidebar, header and their state. Let the router replace only the changing route content; do not key shared containers by pathname or cover the entire layout with a navigation loader. Verify DOM identity and sidebar state when changing navigation.
- Always write clean, readable, well-structured code. Give components clear responsibilities, use descriptive names and explicit interfaces, and reuse shared components for repeated behavior or presentation. Separate UI, state, and data access where it improves clarity; avoid duplicated code, oversized components, and unnecessary abstractions.
- Follow the project's documented architecture and component conventions, and consult the relevant official framework/library documentation when implementing or changing their usage. Keep component boundaries, composition, and file organization consistent with those conventions.
- Give concise updates and a final account of what changed, what was verified, and any remaining limitations. Use plain language and concrete evidence.

## UI corner radii

- The platform's default corner radius is `rounded-md`. Use the shared radius tokens (`--radius-md`, `--radius-sm`) in CSS instead of hard-coded pixel values.
- Keep these component conventions consistent:

  | Element | Radius |
  | --- | --- |
  | Cards, dashboard headers, save bars, upload areas, inputs, buttons and select triggers/popups | `rounded-md` |
  | Brandkit logo/font, colors, subtitles, watermark and preview cards; video preview canvas | `rounded-md` |
  | Inset color swatches, menu items, small text badges and preview-stage interiors | `rounded-sm` |
  | Avatars, circular icons, status dots, slider handles and progress bars | `rounded-full` |

- Reuse the shared `Card` default. Do not add `rounded-lg`, `rounded-xl`, larger radii or pill-shaped text badges as decoration. Preserve a larger radius only for an explicit component-specific design exception or user request, and document that exception here.
- The Calendar view switcher intentionally keeps Rare UI Gooey Nav's `sm` geometry (10px animated segment radius) because the user explicitly requested the reference interaction exactly.
- The Creare clip step navigation no longer uses Gooey Nav. Its pill stepper (`frontend/src/components/story/create-stepper.tsx`) follows the Creare clip exception below, so the former Story Builder Gooey Nav exception does not apply to Creare clip.
- Creare clip (`/dashboard/create`, both the upload and YouTube sources) follows an explicit design exception, requested on 2026-11-20: reproduce the Creare canvas, including 24px cards, 28px dialogs and sheets, 28px dropzone, 14px inputs and 999px pill controls (source switch, stepper, mobile segments, option segments). Keep the palette in the scoped `publishing-theme.module.css` (`.surface`, `data-reference-surface`, `.overlay`) and the radii in `creation-workspace.css` and the Creare component CSS, not the global `rounded-md` convention. Creare clip option tiles and segments use 14px, and the brief description tags use 8px (documented in `frontend/src/components/story/story-options.module.css`); the YouTube path keeps its radii in `frontend/src/components/create/youtube-path.css`.
- The app agent "Ana și Radu" (`frontend/src/components/workspace-agent/`, renamed from Workspace Agent on 2026-11-25) follows the explicit design on the Workspace Agent canvas (https://claude.ai/artifact/Pia1SxtyULG5sN2h8Pqafe). The launcher is a round 60/64px Ana & Radu avatar with a white ring and the speech bubble "Salut! Cu ce te ajutăm?" (radii 20 20 6 20). Run and context cards use 18px, suggestion cards and the composer 16px, preview boxes and rows 14px, and buttons are pills. There is no robot icon and no agent button in any top bar. While the desktop panel is open, the dashboard sidebar collapses to its icon rail.
- Native social post overlays inside publishing previews follow the referenced platform's control geometry, including native Follow/Subscribe radii, at the user's explicit request for faithful platform previews. This exception applies only inside the simulated social post; Sneep Cut's surrounding controls retain the shared radius tokens. See [PLATFORM-PREVIEWS.md](docs/design/publish-complete-2026-10-30/PLATFORM-PREVIEWS.md).
- Publish has an explicit design exception requested on 2026-10-30: reproduce the Claude reference exactly, including 24px desktop / 20px mobile cards, 28px dialogs, pill actions and the reference's other corner radii. Use the scoped Publish theme and component styles; do not replace them with the global `rounded-md` convention. The latest user refinements require a full-row Media chooser without a thumbnail (media appears in the separate preview, on the right on desktop) and form actions in normal flow at the end of the form, without sticky/fixed positioning, using consistent Publish card and button styling. See [Publish reference](docs/design/publish-claude-2026-10-30.md).

- The separate admin console (`admin/`) follows the same Claude reference canvas, requested on 2026-11-24: 24px borderless cards with a soft shadow, 28px sheets, 14px fields, pill buttons and tab segments, Inter/Sora typography, black primary, and the Ana & Radu illustrations for empty, no-results, error, login and suspend states. It is light only (the user rejected dark mode for admin) and keeps the Publish/Settings calm: one title per page, no subtitles or helper text, short labels, few table columns. Its tokens mirror `publishing-theme.module.css` in `admin/src/theme.css`; illustration paths live in `admin/src/components/illustrations.ts`.
- Clips and Scripts follow the same explicit design exception, requested on 2026-10-30: reproduce the Claude reference canvas (pages "Clipuri" and "Scripturi") exactly, including its palette, Inter/Sora typography, 24px cards, 28px dialogs/sheets, pill controls and dark mode. Reuse the scoped tokens in `publishing-theme.module.css` (`.surface`, `.overlay`, `data-reference-surface`) for the page root and every portal; do not fork the palette. See [Clips and Scripts reference](docs/design/clips-scripts-claude-2026-10-30.md).

- Home, dashboard navigation (sidebar, mobile dock, mobile header), Billing, Settings, Feedback (`/dashboard/feedback` and the clip rating on the job done screen), Brand kit, and Create clips follow the same Claude reference canvas, requested on 2026-10-31; dashboard pages reuse `publishing-theme.module.css` (`.surface` + `data-reference-surface`). The public pages (landing, pricing, auth, legal) keep their existing design at the user's request. The upload flow on Create makes clips from one or more uploads; do not call it a "story" in UI copy. The Creare clip upload flow no longer keeps Gooey Nav geometry (see the Creare clip exception under UI corner radii). The Studio editor (`editor/packages/studio`) follows the canvas page *Editor video*: the Tailwind `neutral` scale, `studio-*` and `panel-*` tokens are remapped to the navy palette with a blue accent in `src/styles/tailwind-preset.shared.js`, and `timelineTheme.ts`/`panelTokens.ts` mirror it for inline styles; prefer those tokens over new hex values. See [remaining pages reference](docs/design/reference-pages-claude-2026-10-31.md).

## UI interaction colors

- Black is Sneep Cut's primary brand color. In light mode, use black (through the semantic `foreground` token) for primary actions and selected states; invert it appropriately in dark mode. Blue is not a primary brand color and should not be introduced as a default accent.
- Use a subtle neutral gray (`bg-muted` with normal foreground text) for hover and highlighted states on selects, dropdown menus, secondary controls and similar choices. Do not use blue or the primary brand color for hover decoration.
- Reserve the primary color for selected states, primary actions and keyboard focus indicators where it communicates state or accessibility.
- The Publish reference exception also covers its exact light palette (`#f5f7fb` canvas, white cards, `#152035` text, `#2563eb` primary actions), shadows and Inter/Sora typography. The latest explicit user request requires Publish and every portal to follow the app theme: preserve the reference in light mode and adapt UI surfaces, text, controls and states with scoped dark-mode tokens. Keep these choices scoped to the routes listed above and their portals; the Studio editor uses the reference navy theme (see below).

## Context and skills

- For UI design work, use the approved Sneep Cut references and interaction guidance in [publishing-design.md](docs/design/publishing-design.md). The user selected the minimal New post design with one public text field; use it as the visual baseline for related surfaces.
- Read the files and documentation needed for the current task. Do not load a full repository map or every design and verification document before a small edit.
- Use skills only when their workflow fits the task. User instructions take precedence over skill guidelines. If a skill blocks progress, identify the exact file and instruction and explain why it applies.
- Use the Animations.dev course skills when they are installed locally and the task involves UI motion. Start with `css-animations` for CSS motion or `debug-animation` for an existing glitch, and consult `animation-accessibility` when adding movement. Codex loads the local course copies from `.codex/skills/`.
- Emil Kowalski's public skills are in `.agents/skills/`. If the right skill for a UI task is unclear, consult the [`ask-emil` guide](.agents/skills/ask-emil/SKILL.md) to choose one skill or a short sequence. Use the most relevant guidance from either collection.
- Keep any new repository skill narrowly scoped, with a short description and supporting references loaded only when needed. Avoid duplicating general coding guidance or prescribing a fixed itinerary for every change.
- Use the current setup and verification guides. Historical implementation checklists are not standing workflow requirements; verify assumptions against current code.
- Delegate only when an independent, bounded subtask would save time or improve quality and collaboration tools are available; keep small tasks local.

## Local storage

- Do not retain local release archives or extracted release checkouts. Create release artifacts only when the user requests release work; `scripts/deploy.sh` already uses a temporary directory with cleanup on exit.
- Use `.cache/tmp/` for disposable scratch work and remove each task's scratch directory in `finally` or an exit trap. Keep originals, database backups and valuable results outside this disposable directory. Do not create separate Go build caches per task; reuse `.cache/go-build`.
- After tasks that generate local artifacts, run `node scripts/storage.mjs --check`. Budgets are 512 MiB for known regenerable outputs, 3 GiB for all `.cache`, and 8 GiB for the checkout. These are checks, not hard disk quotas; do not increase them merely to silence growth.
- `make storage` reports usage; `make clean-cache-plan` previews cleanup; `make clean-cache` deletes only allowlisted regenerable outputs. Stop local tests/builds before cleaning. Unknown cache directories, media, databases, models, tools, dependencies and Git history require individual review and are never automatically removed.
- Do not prune Docker volumes, rewrite Git history, or remove vendored regression fixtures to reduce local size. Installed dependencies can be reduced through a reviewed package-manager change, not by deleting arbitrary packages from `node_modules`.

## Verification

- Choose checks that exercise the changed behavior. Add regression coverage for meaningful bugs or behavior changes; do not add tests that merely restate a documentation or trivial edit. After relevant checks pass, expand or repeat them only for a new change, failure, or unresolved concern.
- For local setup and available commands, consult [README.md](README.md) and [Makefile](Makefile) when needed. `make check` is an aggregate check, not a prerequisite for every edit; it does not run Python tests.
- For backend changes, run affected tests with `python -m pytest backend/tests/<path> -q` in the backend environment. For database or browser integration work, consult [frontend-backend-verification.md](docs/frontend-backend-verification.md) for isolated fixtures and prerequisites. Missing dependencies or skipped integration tests do not count as a pass.
- Run and rerun affected tests using mocks or disposable local fixtures without asking at every step. Database integration tests must use the dedicated local `sneepcut_integration_test` database; browser mutations must use an isolated database and synthetic account. Local development database and media volumes are persistent user data, not disposable test fixtures.
