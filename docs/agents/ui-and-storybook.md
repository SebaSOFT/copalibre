# UI, Design System, and Component Workbench Guide

Deep-dive reference for UI development, design tokens, Storybook review, atomic composition tiers, and automated UI gates. See [`AGENTS.md`](../../AGENTS.md) for mandatory working rules and core commands.

## Design Tokens and Generated CSS

- **Generated CSS is a build artifact, not a source file.** `packages/design-tokens/generated/copalibre.css` is `.gitignore`d, and every page in `apps/web` imports it directly, so an out-of-date copy serves stale rules rather than failing: a change to `generate/css.ts` then appears to have no effect in the browser. `apps/web`'s `dev` and `build` scripts regenerate it, so a plain `yarn workspace @copalibre/web build` — including the one Playwright's `webServer` runs — is always current. Regenerate it by hand only when running something that bypasses that build:

  ```bash
  yarn workspace @copalibre/design-tokens build:tokens
  ```

  A design-tokens unit test compares the file on disk against `generateCss()` and names this command when they differ, so a stale artifact fails a test instead of quietly rendering last week's stylesheet.

- **Design tokens drift and verified documentation.** `DESIGN.md`'s verified token frontmatter is checked against the token source in `tokens.test.ts`. Refresh verified frontmatter in the same PR when token primitives change:

  ```bash
  yarn workspace @copalibre/design-tokens refresh:design
  ```

  Full descriptive documentation and `.impeccable/design.json` sidecar refresh (`/impeccable document`) follows integration and lands on the next feature branch. The normative-source note under `DESIGN.md`'s H1 is preserved by the refresh mechanism.

- **Token namespace and breakpoints.** Run `yarn workspace @copalibre/design-tokens scan:forbidden` and `yarn workspace @copalibre/design-tokens check:integrity` (the `forbidden-token-scan` CI job runs both). The `--cl-*` custom-property namespace is reserved for declared design tokens, so name a component-local property without that prefix, and keep `@media` widths on declared `--cl-breakpoint-*` tokens (`375px`, `768px`, `1024px`, `1440px`).

## Mechanical Design Checks and Design Review Rules

- **Mechanical design checks.** Run Impeccable detector checks locally, on the files a change touches:

  ```bash
  npx impeccable detect apps/web/src/control/components/ControlShell.tsx
  ```

  Pass paths: with no target it walks the whole repository and takes far longer than a session should wait. On `.astro`, `.tsx` and `.css` sources it runs regex rules only, so contrast and small-text rules need a URL of a running server. Suppression justifications are recorded in `.impeccable/config.json`, each with a reason (`node scripts/check-detector-exceptions.mjs` fails one without), through `impeccable hooks ignore-value <rule> "*" --file <path>`; never silence a whole rule. A scan of a URL (it needs a Chromium: set `IMPECCABLE_BROWSER` to Playwright's) reports element rules and does not honour file-scoped exceptions, so it still shows two patterns `DESIGN.md` documents: `side-tab` on the standings promotion cells (a 4px rail paired with the written band label) and `cramped-padding` on emblem frames (their padding scales with the emblem on purpose).

- **Design review rules.** `DESIGN.md` is the design contract; where a generic design heuristic disagrees with it, `DESIGN.md` wins and the review records "contract holds" instead of changing the design. Four traits are deliberate brand choices, never findings:
  1. The ink ground with a single cyan accent
  2. Tracked uppercase labels
  3. Monospace data labels
  4. Middle-dot meta strings

  Review UI work with the user-level skills `impeccable`, `ui-ux-pro-max` and `frontend-design` (installed under `~/.agents/skills/`) in addition to the detector above.

## The Component Workbench (Storybook)

`yarn workspace @copalibre/web storybook` starts Storybook on port 6006 with every owned library component, the public and TV components, and the generated token style guide. It is a **local review surface**: there is no `build-storybook` script and nothing is hosted, so what it shows is always the checked-out branch. It is not built in CI — nothing automated consumes it.

Stories are grouped by surface first (`Admin/`, `Public/`, `TV/`, `Tokens/`) and the library by tier (`Admin/Atoms`, `Admin/Molecules`, `Admin/Organisms`, `Admin/Templates`), because a component's surface decides what "correct" looks like. Each library component has a `Playground` with every prop adjustable and a `Matrix` putting its variants side by side.

Use the workbench toolbar controls during UI review:

- **Language** — all eight supported languages, rendered from the application's own catalogues. Story text comes from real message descriptors (`ui/story-text.ts`), never literals, so switching to German or Russian shows what a real translation does to the layout. A component whose text is hardcoded stays English under every selection, which is how the workbench makes that visible.
- **Viewport** — 1440px, 768px tablet, and modern high-resolution mobile CSS viewports (**390px–414px**, e.g. `390×844`, `393×873`, `414×896`). German at 390px is the narrowest mobile target for layout review; sub-390px / 188px zoom floors are not a design target.
- **TV background** — story default, neutral, green chroma, bright football field or dark basketball court. Bundled images are preview-only; switching backgrounds leaves discipline, match data and layout mode intact. Opaque kiosk panels still cover the backdrop.

A top-level **Reference index** story lists every supplied reference, the story that renders it, and the production surface consuming it. A row with an empty consumer column is a finding, not an omission: `apps/web/src/reference-index.test.ts` fails if a listed consumer path does not exist, if a listed story title is not declared by any stories file, or if an unconsumed row carries no explanation. Start a UI review there rather than by browsing the sidebar.

Visual review here is a person's job by design: there are no screenshot baselines and no diffing service. The only automated rule is coverage — `scripts/check-ui-ownership.mjs` fails when an owned library component has no sibling `*.stories.tsx`, and derives the list from the tier directories so a newly added component is covered without the check being edited.

Operator screens live under `Admin/Screens`, beside their source as `*.stories.tsx`. Use `Loaded`, `Empty`, `Loading`, and `Failed` for supported states and descriptive names for workflow states. `screen-story-fixtures.ts` shares identities and typed data, not a comprehensive mock API. Each screen declares its own narrow client; an undeclared method throws, while optional capabilities must be explicitly absent. Do not replace production UI with a Storybook-only layout.

Screen coverage is derived dynamically from the filesystem: `scripts/check-ui-ownership.mjs` recursively walks `apps/web/src` across operator, public and TV React surfaces, including nested library tiers and `control/i18n`. Each React surface requires a sibling `*.stories.tsx`, excluding only the declared non-screen categories (routers, providers, fixtures, and deferred). Explicit router/provider/deferred exclusions use paths relative to `apps/web/src`; a page stays exempt by tier, not by file type — an Astro **page** carries no story requirement because `check-atomic-composition.mjs` holds the page tier accountable for its own presentation instead, but an Astro **library** component (atom/molecule/organism/template) is not exempt: it needs a story or, since Storybook cannot render `.astro`, an entry in the preview seam below. See [`docs/SCREEN-STORY-REVIEW.md`](../SCREEN-STORY-REVIEW.md) for fixture boundaries and review findings, [`docs/reviews/owned-control-coverage.md`](../reviews/owned-control-coverage.md) for the current coverage and background review, and [`docs/reviews/operational-surface-compositions.md`](../reviews/operational-surface-compositions.md) for the composition parity pass — including what that pass deliberately leaves unreviewed.

The preview seam, `apps/web/src/preview/AstroPreview.astro` (dev-server only; 404s outside `DEV`), renders a real `.astro` library component through the real Astro renderer at `/__preview/<id>`, framed from Storybook by `components/ui/AstroPreview.tsx`. It exists because Storybook has no Astro renderer — re-creating a server-rendered component's markup in React would only prove an imitation agrees with itself. `PREVIEWABLE` is an allowlisted id set, not an arbitrary-markup endpoint; adding a component means adding its id and a render branch with reference-fixture props (`lib/reference-fixtures.ts`).

## The Five Tiers and Enforcement Scripts

Every UI surface belongs to one of five tiers — **Atom → Molecule → Organism → Template → Page** — and the tier decides what a file may compose and what it must not do itself:

| Tier     | What it is                                                                         | Where it lives                                                                                                                                                                                                                                                                         |
| -------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Atom     | The smallest owned primitive (a button, a badge, an image frame)                   | `control/components/ui/atoms/`, `components/ui/atoms/`                                                                                                                                                                                                                                 |
| Molecule | A few atoms composed with no data access of its own                                | `control/components/ui/molecules/`, `components/ui/molecules/`                                                                                                                                                                                                                         |
| Organism | A larger composition, still presentation-only                                      | `control/components/ui/organisms/`, `components/ui/organisms/`, `components/tv/ui/organisms/`                                                                                                                                                                                          |
| Template | The screen's structural shape — layout only, no fetching                           | `control/components/ui/layouts/` (`ListScreenLayout`, `FormScreenLayout`, `AuthScreenLayout`, `MatchConsoleLayout`); a template's own JSX/props half of a screen also lives as `*Template.tsx` beside its `*Page.tsx` in `control/components/screens/` and `control/components/pages/` |
| Page     | Owns the API client, every fetch/mutation, and composes a Template with the result | `control/components/pages/`, `apps/web/src/pages/` (Astro routes)                                                                                                                                                                                                                      |

**Two scripts enforce this, each with its own registers — do not conflate them:**

- **`scripts/check-ui-ownership.mjs`** asks _does this file compose the owned library instead of reinventing it?_ It flags a raw element the library replaces (`dialog`, `table`, `textarea`, `button`, `input`, `select`, plus form-structure and table-part tags), a hand-written class an owned component already applies (`cl-card`, `cl-badge`, `cl-btn`, `cl-data-table`), and missing story/preview coverage. Its debt lives in `KNOWN_RAW_ELEMENTS` and `KNOWN_HANDWRITTEN_CLASSES`.
- **`scripts/check-atomic-composition.mjs`** asks _is this file honoring its own tier's contract?_ (rules R1–R13: a tier importing above itself, inline layout below the template tier, a raw CSS value outside the token layer, data access below the page tier, literal text outside the message catalogue, an orphaned library member, and more). Its debt lives in nine separate registers (`KNOWN_UNDECLARED_TIER`, `KNOWN_INLINE_LAYOUT`, `KNOWN_RAW_STYLE_VALUES`, `KNOWN_DATA_BELOW_PAGE`, `KNOWN_ORPHANS`, `KNOWN_DUPLICATE_NAMES`, `KNOWN_MULTI_ATOM_OWNERSHIP`, `KNOWN_LITERAL_TEXT`, plus the currently-empty `KNOWN_UPWARD_IMPORTS`/`KNOWN_I18N_BELOW_ORGANISM`/`KNOWN_CASING_VIOLATIONS`/`KNOWN_CATALOGUE_GAPS`/`KNOWN_BANNED_ORNAMENT`), one per rule, because a file can carry unrelated debt against more than one rule at once.

**Ownership is a directory only for the atom tier.** A file inside `ui/atoms` _defines_ the design language; nothing else gets that exemption merely for sharing a `ui/` parent. A molecule, organism, or template under `ui/` is governed exactly like a file outside it — the handful that genuinely _are_ a primitive's own definition (`DataTable.astro`/`data-table.tsx`, `Modal.astro`, `field-set.tsx`, the TV surface's `TvStandingsTable.tsx`) are named individually in `check-ui-ownership.mjs`'s owner-file sets, not exempted by directory. That holds identically for `control/components/ui` (the React library) and `components/ui`/`components/tv/ui` (the server-rendered public and broadcast primitives). A new primitive goes in a `ui/atoms` directory; nothing else needs telling.

Every register keys on the **path** relative to `apps/web/src`, never the file name — `index.astro`, `[match].astro`, `[tournament].astro` and `emblem.ts` each exist more than once. A count may only go down: adding a violation to a listed file fails, so does adding one to an unlisted file, and _removing_ one fails until the recorded number is lowered. Delete an entry at zero. A file recorded as debt always carries a stated reason in a comment above its entry — a genuine library gap (no atom exists yet for the shape), a deferred adoption (the owned component can't yet express what the raw markup does, e.g. a per-row link `DataTable`'s `render` callback can't produce), or historical debt from before the rule existed. None of it is a blanket exemption: the same rule applies to every surface, and a file's entry names exactly what it owes.
