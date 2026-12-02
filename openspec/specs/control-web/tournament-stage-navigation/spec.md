# control-web/tournament-stage-navigation Specification

## Purpose
Fills the two reserved-but-unimplemented control-web URL levels — a tournament's bare hub and a
stage's bare hub — with real screens, giving an operator an actual drill-down path from a
tournament to any of its stages and from a stage to its identity and its existing seeding,
zones/groups, standings and schedule tools, instead of requiring a suffixed URL nobody's UI
produces.

## Requirements

### Requirement: Tournament hub lists its stages

The control-web route `/control/{organizationAlias}/tournaments/{tournamentAlias}` (no further
segments) SHALL render a screen listing that tournament's stages, each showing its number, name,
format, and whether it has been seeded, with each stage linking to that stage's hub.

#### Scenario: A tournament with stages shows its stage list
- **WHEN** an operator opens a tournament's hub
- **THEN** every stage the tournament declares is listed with its number, name, format, and seeded
  state

#### Scenario: A listed stage opens its own hub
- **WHEN** an operator activates a listed stage
- **THEN** the control panel navigates to that stage's hub

### Requirement: Stage hub shows the stage's identity

The control-web route
`/control/{organizationAlias}/tournaments/{tournamentAlias}/stages/{stageNumber}` (no further
segments) SHALL render a screen showing that stage's number, current name, and current format.

#### Scenario: Opening a stage's hub shows its current name
- **WHEN** an operator opens a stage's hub
- **THEN** the screen shows that stage's current name, not a blank field, since the hub reads the
  stage back rather than only accepting a new value

### Requirement: A single stage can be read back by number

A stage's number, name, and format SHALL be retrievable by organization alias, tournament alias,
and stage number, independent of any other stage-scoped read (seeding, standings, zones), so a
screen needing only a stage's identity does not depend on fetching an unrelated stage-scoped
resource first.

#### Scenario: A stage's identity is read without a seeding fetch
- **WHEN** the stage hub loads a stage that has no seeding data yet (no fixtures, no zones)
- **THEN** the stage's number, name, and format are still returned

### Requirement: Stage hub owns rename, format-change, and removal

The stage hub SHALL let an operator rename the stage regardless of whether it holds a fixture, and
change its format or remove it only while it holds no fixture, reusing the existing rename,
format-change and removal behavior without altering it. The format-change control SHALL offer the
tournament's discipline-declared formats to choose from, naming the currently-selected format.

#### Scenario: A published stage's name is corrected from its hub
- **WHEN** an operator renames a stage that already holds generated fixtures, from that stage's hub
- **THEN** the rename applies and the stage's fixtures, zones, and groups are unchanged

#### Scenario: A seeded stage's format-change attempt surfaces the refusal reason
- **WHEN** an operator attempts a format change on a stage that already holds fixtures, from that
  stage's hub
- **THEN** the hub shows the reason the API returns, naming that fixtures already exist, unchanged
  from what the API sent

#### Scenario: An unseeded stage's format choices come from its own discipline
- **WHEN** an operator opens an unseeded stage's hub
- **THEN** the format control offers exactly the formats that tournament's discipline descriptor
  declares, with the stage's current format shown as the selected one

#### Scenario: Choosing a format shows what it means
- **WHEN** an operator selects a different format in the stage hub's format control
- **THEN** the hub shows that format's own description before the operator confirms the change

#### Scenario: The hub reuses the authoring behavior

- **WHEN** an operator renames, reformats or removes a stage from its hub
- **THEN** the outcome is the one `control-web/tournament-authoring`'s "An unseeded stage can be
  renamed, reformatted or removed" defines, unchanged

#### Scenario: A format is chosen, not typed

- **WHEN** an operator changes an unseeded stage's format from its hub
- **THEN** the operator picks one of the offered formats and never types a format string from memory

### Requirement: Stage hub links to that stage's other control-web tools

The stage hub SHALL offer links to that stage's seeding, zones-and-groups, standings, and schedule
screens.

#### Scenario: Reaching seeding from the stage hub
- **WHEN** an operator is on a stage's hub
- **THEN** a link to that same stage's seeding screen is present and reachable

### Requirement: A stage's other control-web tools link back to its hub

Each of a stage's seeding, zones-and-groups, standings, and schedule screens SHALL offer a link
back to that stage's hub, so an operator who reaches one of those tools without visiting the hub
first can still rename or remove the stage.

#### Scenario: Reaching the stage hub from zones and groups
- **WHEN** an operator is on a stage's zones-and-groups screen, having navigated there without
  first visiting the stage hub
- **THEN** a link to that stage's hub is present and reachable

### Requirement: Tournament hub surfaces prioritized actions requiring operator attention
The tournament hub (`/control/{organizationAlias}/tournaments/{tournamentAlias}`) SHALL display an attention/quick-actions section whenever operational actions need attention — including live matches in progress, unseeded stages requiring seeding/draw, downstream stages awaiting qualification confirmation, pending registrations, or unscheduled matches — with each item linking directly to the exact control-web screen that resolves it.

#### Scenario: Unseeded stage and pending registrations surface actionable prompts
- **WHEN** an organizer opens the tournament hub for a tournament with 3 pending registrations and an unseeded Stage 2 (`Playoffs`)
- **THEN** the Needs-Attention section displays direct action cards linking to Registration Review and Stage 2 Seeding without hiding the stage list

#### Scenario: Tournament with no urgent actions omits clutter
- **WHEN** all stages are seeded, no registrations are pending, and no matches are live or unscheduled
- **THEN** the tournament hub renders no false-alarm attention cards while preserving stage cards and tournament progress

### Requirement: Tournament hub renders operational stage cards with progress and direct tool links
Each stage on the tournament hub SHALL render as an operational card displaying stage number, name, format, semantic seeding status badge, match resolution progress when available, a context-sensitive primary action (such as `Seed stage` when unseeded), and direct links to the stage's hub, seeding, zones/groups, standings, and schedule screens.

#### Scenario: Stage card exposes direct shortcuts without extra clicks
- **WHEN** an organizer views Stage 1 (`Fase de grupos`, seeded, 12 of 18 matches resolved) on the tournament hub
- **THEN** the card displays its progress (`12 / 18`), semantic seeded badge, and direct links to Stage Hub, Zones, Schedule, Standings, and Matches
