# control-web Specification

## Purpose
TBD - created by archiving change 0491-fix-wizard-rules-table-and-tiebreakers-display. Update Purpose after archive.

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
