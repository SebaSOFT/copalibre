# control-web Specification

## Purpose
Control web operator interface requirements for tournament setup, ruleset overrides, and structure previews.

## Requirements

### Requirement: Compact discipline rules table contains long values without crushing labels
The compact `DisciplineSummary` rules table (`compactRules`) SHALL render each rule row so the rule label remains horizontally readable and the formatted value wraps within the table container bounds without horizontal overflow across desktop and modern high-resolution mobile viewports (≥ 390px logical CSS width).

#### Scenario: Long tiebreaker list in compact rules table
- **WHEN** `DisciplineSummary` renders in `compactRules` mode with a rule whose formatted value exceeds one line (e.g. five localized tiebreaker criteria)
- **THEN** the rule label (`Desempates`) remains readable without vertical single-character wrapping
- **AND** the formatted value wraps inside the row container without overflowing the right border.

### Requirement: Tiebreakers override editor formats string and object comparators
`RulesetFieldControl` for `dotPath === 'tiebreakers'` SHALL render both string tiebreaker codes and structured comparator objects using localized human-readable labels and SHALL NEVER render `[object Object]`.

#### Scenario: Discipline defaults include comparator objects
- **WHEN** an operator opens the `tiebreakers` editor for a discipline whose `defaults.tiebreakers` contains both string codes (e.g. `points`) and comparator objects (e.g. `{ label: { es: 'Promedio de goles', en: 'Goal average' }, statisticCode: 'goal-average' }`)
- **THEN** every inherited entry renders in the ordered tiebreaker badge list with its localized label
- **AND** `[object Object]` does not appear anywhere in the rendered output
- **AND** the `Agregar` button label does not split mid-word across lines.

### Requirement: Double-elimination structure preview separates bracket bands and centers Grand Final
When displaying a double-elimination bracket with `showBracketLabels` enabled, `BracketCanvas` SHALL render bracket band labels (`LLAVE SUPERIOR`, `LLAVE INFERIOR`, `GRAN FINAL`) above each band outside match cards, indicate winners-bracket drops on minor-round losers cards via compact `↓ WB R{n}` badges, and position the Grand Final (`GF-R1`) and conditional Bracket Reset (`GF-R2`) to the right of both branches, vertically centered between Upper Final and Lower Final.

#### Scenario: 8-entrant double-elimination preview in wizard
- **WHEN** an operator selects `double-elimination` in Step 3 of the tournament setup wizard (default 8-entrant preview)
- **THEN** Upper Bracket (3 rounds) and Lower Bracket (4 rounds) render as distinct horizontal bands with headers above their cards and no badge overlapping match slots
- **AND** minor-round losers cards show compact `↓ WB R{n}` drop indicators
- **AND** `GF-R1` and conditional `GF-R2` appear to the right, vertically between Upper Final and Lower Final, connected to both finals.

### Requirement: Bracket canvas renders unclipped connectors and zoom-fitted scroll bounds
`BracketCanvas` SHALL render all connector `<svg>` polylines across every round without container `max-width` clipping and SHALL size the scrollable canvas wrapper proportionally to `zoom` so zooming out leaves no empty ghost scroll area.

#### Scenario: All lower-bracket rounds remain connected at 50% zoom
- **WHEN** an operator views an 8-entrant double-elimination preview at 50% or 100% zoom
- **THEN** all Lower Bracket rounds (`LB-R1` → `LB-R2` → `LB-R3` → `LB-R4`) and Grand Final connectors remain visible without SVG clipping
- **AND** the scroll container matches the scaled canvas dimensions.

### Requirement: Rule canvas conditions, actions, parameters, and summaries are localized and concise
`RuleCanvasEditor` SHALL present every built-in condition and action using concise localized labels in the active UI language (`en`, `es`, `fr`, `de`, `it`, `pt`, `ru`, `zh`), localize known parameter labels, and render localized rule summary sentences without leaking raw `{{param}}` placeholders when inputs are blank.

#### Scenario: Operator opens condition and action dropdowns in Spanish
- **WHEN** the UI locale is `es` and the operator opens the `Condición` or `Acción` selector in `RuleCanvasEditor`
- **THEN** built-in conditions (e.g. `Comparar números`, `Valor en lista`, `Campo registrado`) and actions (e.g. `Enviar notificación`, `Iniciar temporizador`, `Aplicar etiqueta`, `Declarar ganador de serie`) appear as concise Spanish labels rather than English developer descriptions
- **AND** selecting a clause displays localized parameter labels (e.g. `Valor a buscar` instead of `Value to find`)
- **AND** the rule summary header renders in Spanish without raw `{{...}}` mustache placeholders.

#### Scenario: Unknown community-module condition or action falls back gracefully
- **WHEN** `/custom-script-vocabulary` returns an entry whose `type` is not in the built-in catalogue
- **THEN** `RuleCanvasEditor` falls back to the server-provided `description`, parameter `description`, and `phraseTemplate` without throwing or rendering blank options.

### Requirement: Series ruleset override fields render typed controls even when defaults are unset
`RulesetFieldControl` SHALL render typed interactive controls for `series.span`, `series.resolutionClass`, `series.neutralGround`, and `series.standingsAccounting` whenever their field policy permits replacement, even when the discipline's `defaults` omits `series`.

#### Scenario: Operator edits series overrides in wizard Step 3
- **WHEN** an operator opens `Otras reglas` in Step 3 of the tournament setup wizard for a discipline whose `fieldPolicies` allows overriding `series.*` with no `defaults.series`
- **THEN** `series.span` renders a numeric input (minimum 2), `series.resolutionClass` renders a localized selector (`Al mejor de`, `Resultado global`, `Puntos por partido`), `series.neutralGround` renders a checkbox, and `series.standingsAccounting` renders a localized selector (`Por serie`, `Por partido`)
- **AND** none of the four fields display the unsupported-editor fallback message.

#### Scenario: Selected series overrides format cleanly in rules summary
- **WHEN** an operator sets `series.resolutionClass` to `best-of` and `series.standingsAccounting` to `series`
- **THEN** `DisciplineSummary` displays their localized human-readable labels rather than raw enum codes.

### Requirement: Guided winCondition editor edits and compiles standard win-condition scripts
`RulesetFieldControl` for `dotPath === 'winCondition'` SHALL render a guided editor for standard `winConditionScript` rules (`winMatch`, optional `winSegment`, optional `requireMargin`), displaying a localized plain-language summary and compiling changes back into a valid `RuleScript` without requiring raw JSON input.

#### Scenario: Operator updates match target and margin in guided winCondition editor
- **WHEN** an operator edits `winCondition` in Step 3 of the tournament setup wizard for a discipline using a standard `winConditionScript`
- **THEN** the editor populates the current unit, optional target, margin, and any segment rules (e.g. sets and tiebreak)
- **AND** updating any field updates the live localized summary and emits a valid `RuleScript` matching `winConditionScript`.

#### Scenario: Non-standard custom winCondition script is protected from silent overwrite
- **WHEN** a discipline declares a custom `winCondition` script that does not match the guided `winMatch`/`winSegment` shape
- **THEN** the editor displays a localized notice explaining the script is custom and offers an explicit action to replace it with a guided configuration rather than silently discarding it.

### Requirement: Table layouts editor toggles, reorders, and configures default sort on declared tables
`RulesetFieldControl` for `dotPath === 'tableLayouts'` SHALL render the discipline's declared tables with controls to enable/disable each table, reorder tables, and select each table's default sort column and direction, emitting a valid `TableLayoutDefinition[]` override.

#### Scenario: Operator hides a table and changes default sort in tableLayouts editor
- **WHEN** an operator opens `tableLayouts` for a discipline declaring `top-scorers` and `cards`
- **THEN** both tables appear with localized names, column summaries, enable checkboxes, reorder buttons, and default-sort selectors
- **AND** disabling `cards` emits a `TableLayoutDefinition[]` override containing only the enabled tables in the chosen order with their full column definitions preserved.
