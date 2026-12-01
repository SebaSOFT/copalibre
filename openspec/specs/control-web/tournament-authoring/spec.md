# tournament-authoring Specification

## Purpose
Lets organizers create and publish a tournament through a guided wizard that only ever exposes the
supported MVP disciplines and formats, and correctly classifies later edits by mutation impact.

## Requirements

### Requirement: Wizard restricts format selection to MVP formats
The tournament setup wizard SHALL offer only single elimination, double elimination, round robin,
league, round robin single-leg, and round robin home-and-away as selectable formats, and SHALL NOT
advertise or accept any other format.

#### Scenario: Unsupported format is not selectable
- **WHEN** an organizer reaches the Format step of the wizard
- **THEN** the presented format options are exactly the six MVP formats and no others

### Requirement: Format options are constrained by the selected discipline
The Format step SHALL only present formats the selected `DisciplineDescriptor` declares as supported.

#### Scenario: Discipline without a supported format is filtered out
- **WHEN** the selected discipline's descriptor does not declare support for double elimination
- **THEN** double elimination does not appear as a selectable format for that tournament

### Requirement: Tournament creation produces a versioned ruleset
Completing the wizard SHALL create a `TournamentRuleset` referencing a specific versioned
`DisciplineDescriptor`, recording which descriptor version was in effect at creation time.

#### Scenario: Created tournament records its descriptor version
- **WHEN** an organizer completes the wizard against discipline descriptor version 3
- **THEN** the resulting tournament's ruleset records descriptor version 3 as its basis

### Requirement: Edits to a published tournament are mutation-classified
Editing a published tournament's configuration SHALL classify the edit as `safe`,
`requires_rebuild`, or `blocked_after_results`, and SHALL block the edit outright if its
classification is `blocked_after_results` and a valid result already exists. This classification
applies to every configurable field including `region`, `capacity`, and `checkInClosesAt`, not only the
fields the wizard already classified before this change.

#### Scenario: Blocked edit after a result exists
- **WHEN** an organizer attempts an edit classified `blocked_after_results` on a tournament that already has a recorded match result
- **THEN** the wizard/edit UI rejects the edit and states that an authorized correction workflow is required instead

#### Scenario: Safe edit applies without warning
- **WHEN** an organizer edits a field classified `safe`
- **THEN** the change applies without a rebuild warning or blocking dialog

#### Scenario: Capacity reduction below current registrations is a blocked edit
- **WHEN** an organizer attempts to reduce `capacity` below the tournament's current accepted-entrant
  count on a published tournament
- **THEN** the edit is rejected as incoherent with the existing record, stating the current entrant
  count, rather than silently accepted

### Requirement: Public-registration and check-in toggles are explicit tournament settings
The wizard SHALL let the organizer explicitly set whether public registration is open and whether
check-in is required, and SHALL record both as part of the tournament's configuration.

#### Scenario: Check-in requirement is persisted
- **WHEN** an organizer enables "Requires Check-in" during setup
- **THEN** the created tournament's configuration records check-in as required

### Requirement: Wizard captures every field it validates
Any field the wizard validates or lets the organizer set SHALL be included in the tournament-creation
request; the wizard SHALL NOT collect a value, validate it, and then discard it before submission. A
field the wizard presents SHALL also be explained, so that no organizer is asked to supply a value the
surface never told them the meaning of.

#### Scenario: Capacity set in the wizard reaches the created tournament
- **WHEN** an organizer sets a participant capacity during the window step and completes the wizard
- **THEN** the created tournament's configuration records that capacity

#### Scenario: Region set in the wizard reaches the created tournament
- **WHEN** an organizer sets a region during the window step and completes the wizard
- **THEN** the created tournament's configuration records that region

#### Scenario: Every presented decision carries an explanation
- **WHEN** the wizard renders any step
- **THEN** every decision on that step either shows a description or comes from a declaration that
  carries none, and no decision is left unexplained because the surface forgot to ask for one

### Requirement: Wizard offers every field the API already accepts
A field already accepted by the tournament-creation endpoint SHALL be reachable from the wizard; the
wizard SHALL NOT omit a step for a field the API is already prepared to receive. A field the domain
validates and the engine reads SHALL NOT be left unreachable from both the wizard and the endpoint:
a declared, validated, engine-honoured setting that no surface can set is a setting the product does
not have.

#### Scenario: Check-in closing time is configurable in the wizard
- **WHEN** an organizer enables "Requires Check-in" during setup
- **THEN** the wizard offers a field to set when checked-in team memberships stop being editable, and a
  value set there reaches the created tournament's configuration

#### Scenario: A validated engine setting is reachable from the product
- **WHEN** the domain validates a configuration field and the engine changes its behavior according to
  it
- **THEN** that field is accepted by the endpoint and offered by the wizard, so no organizer has to
  write a ruleset by hand to reach behavior the engine already implements

### Requirement: Wizard offers explicit tournament-profile selection

When the selected discipline and format have compatible `TournamentProfile` entries in the
catalogue, the wizard SHALL let the organizer select one explicitly or proceed without one, and a
selected profile's declared stages SHALL be pre-created on the tournament. Selecting a profile SHALL
show a read-only preview of its stages, each stage's format and declared default allocation before
creation, and the preview SHALL NOT be editable from the wizard.

#### Scenario: A multi-stage profile is offered and instantiated
- **WHEN** an organizer selects a discipline and format for which an installed `TournamentProfile`
  declares more than one stage
- **THEN** the wizard offers that profile as a selectable option, and completing the wizard with it
  selected creates a tournament with all of that profile's declared stages already present

#### Scenario: No compatible profile still allows tournament creation
- **WHEN** no installed `TournamentProfile` is compatible with the selected discipline and format
- **THEN** the wizard proceeds without offering a profile selection, producing a single-stage tournament
  as it does today

#### Scenario: Selecting a profile previews its stages and seeding read-only
- **WHEN** an organizer selects an installed profile declaring three stages, each with its own
  allocation default
- **THEN** the wizard shows all three stages, their formats, and their declared allocation defaults,
  with no control to edit any of them from this screen

#### Scenario: An operator who wants a different structure proceeds without a profile
- **WHEN** an organizer wants a stage structure that differs from every installed profile
- **THEN** the organizer proceeds without selecting a profile and authors the stage list directly,
  rather than being offered an in-place edit of a profile's preview

#### Scenario: A different structure

- **WHEN** an operator wants another stage list or allocation for this tournament
- **THEN** they proceed without a profile, or edit the stages after creation through the
  stage-management surface

### Requirement: The wizard offers a per-event rule-authoring step
Step 3 (`Fases y Reglas`) SHALL include a collapsible Advanced section (collapsed by default with an active-rule count badge) hosting the reusable dynamic `GIVEN / WHEN / THEN` (`DADO QUE / CUANDO / ENTONCES`) rule editor (`0488`) where an organizer may define zero or more custom rules attached to published hook points supported by tournament custom scripts, using only hooks and vocabulary the registry-introspection contract lists.

#### Scenario: An organizer composes a rule from listed vocabulary
- **WHEN** an organizer expands the Advanced per-event rules section in Step 3 and builds a rule
- **THEN** every hook, condition, action, named parameter, parameter type, value control, and expression mode offered comes from the registry-introspection contract's declarative definitions
- **AND** frontend contains no independent list of executable vocabulary

#### Scenario: Parameter controls follow backend schemas
- **WHEN** an organizer selects a condition or action
- **THEN** the dynamic rule editor renders its required and optional named parameters inline from their JSON Schemas
- **AND** values that fail those schemas cannot be submitted

#### Scenario: A rule with no conditions is explained before saving
- **WHEN** an organizer authors a rule that declares no conditions
- **THEN** the editor states explicitly that the rule's actions will fire every time the hook is reached, consistent with `rules-engine`'s degenerate-script semantics, rather than saving silently

#### Scenario: Skipping the step is valid
- **WHEN** an organizer completes the wizard without expanding or defining any custom rule
- **THEN** the tournament is created normally with no custom scripts attached

#### Scenario: Advanced per-event rules stay out of the main path until opened
- **WHEN** an organizer opens Step 3 on a new tournament
- **THEN** the Advanced per-event rules section is collapsed by default; expanding it renders the reusable dynamic `DADO QUE / CUANDO / ENTONCES` rule editor and any authored rules are included in the creation request

### Requirement: An invalid rule is refused with the offending reference named
The wizard SHALL surface the same reference-vetting refusal the backend produces when a composed rule
references an unregistered element or a disallowed expression, naming the offending element rather
than a generic failure.

#### Scenario: An unregistered reference is named in the UI
- **WHEN** a composed rule fails backend vetting because of a stale or unregistered element type
- **THEN** the wizard displays which element was rejected and why, using the backend's own refusal
  message rather than a generic error

### Requirement: A stage declares whether its crosses are settled by a series

The authoring surface SHALL let an operator declare, per stage, whether each cross is settled by a
single match or a series, and for a series its parameters. Declaring no series SHALL remain the
default and require no action. The accounting grain SHALL be an explicit control naming what each
choice does to the standings table, preselecting one result per played match, and SHALL NOT be shown
when no series is declared.

#### Scenario: An operator declares a best-of-five play-off stage
- **WHEN** an operator authoring a single-elimination stage declares a five-match series resolved by
  majority
- **THEN** the stage is stored with that declaration, and generating it produces five matches per cross

#### Scenario: An operator declares a two-legged tie
- **WHEN** an operator declares a two-match series resolved on aggregate
- **THEN** the stage is stored with that declaration, and the authoring surface states that sides
  reverse between the two matches

#### Scenario: Declaring nothing leaves the stage as it is today
- **WHEN** an operator authors a stage without touching the series controls
- **THEN** the stage settles every cross by a single match, and the authored configuration is identical
  to what the same inputs produced before series existed

#### Scenario: The accounting grain is offered with the rest of the declaration
- **WHEN** an operator turns on a multi-match series during setup
- **THEN** the surface offers a control choosing between one result per series and one result per
  played match, preselecting one result per played match, with each option describing its effect on the
  standings table

#### Scenario: The chosen grain reaches the stored declaration
- **WHEN** an operator declares a best-of-five counting as one result per series and completes
  authoring
- **THEN** the stored declaration records series-grain accounting, and reopening the stage shows that
  choice

#### Scenario: A stage with no series offers no grain
- **WHEN** an operator authors a stage without declaring a series
- **THEN** no accounting-grain control is shown, and the authored configuration is byte-identical to
  one produced before the control existed

#### Scenario: The series parameters

- **WHEN** an operator declares a series
- **THEN** they set how many matches it spans, which resolution class decides it, whether it is
  played on neutral ground, and whether it counts as one result per series or one per played match

#### Scenario: Why the preselection

- **WHEN** an operator has no view on the grain
- **THEN** the preselected per-match grain is what an undeclared grain has always meant, so they are
  never blocked, and an operator with a view sees what they get

### Requirement: A series declaration is refused where it cannot hold
The authoring surface SHALL refuse a series declaration that the engine cannot generate, naming the
reason, before the stage is stored. This is a refusal for a configuration that would be incoherent, not
a judgement about what a sport usually does.

#### Scenario: A series on a placement stage is refused
- **WHEN** an operator attempts to declare a series on a stage whose format is heats or free-for-all
- **THEN** the declaration is refused, naming that a series settles a cross between two sides and a
  placement match has none

#### Scenario: An even-length best-of series is refused
- **WHEN** an operator declares a `best-of` series spanning an even number of matches
- **THEN** the declaration is refused, naming that no majority exists, and the operator is pointed at
  the aggregate and points-per-leg classes, which an even count does suit

### Requirement: Changing a stage's series declaration is mutation-classified
An edit to a published tournament's series declaration SHALL be classified and reported to the operator
before it is applied, on the same contract every other authoring edit already follows.

#### Scenario: The operator is told what a rebuild would change
- **WHEN** an operator lengthens a series on a published, unstarted stage
- **THEN** the surface reports the change as requiring a rebuild and names how many matches would be
  generated, before the edit is committed

#### Scenario: A blocked series edit names the correction workflow
- **WHEN** an operator attempts to shorten a series after a match of it has been finalized
- **THEN** the edit is refused as blocked after results, directing the operator to the audited
  correction workflow

### Requirement: Every authored decision explains what it does during the competition

Each decision an authoring surface presents SHALL carry a description of what the choice causes
while the competition runs, not what it is called, attached to the field's own declaration so every
surface shows the same one. Each option of a closed set SHALL carry its own description, and a field
whose change is `requires_rebuild` or `blocked_after_results` SHALL say so at authoring time. A
field declaring no description SHALL render as it does today.

#### Scenario: A closed-set decision explains each of its options
- **WHEN** an organizer opens a step offering a series resolution class
- **THEN** each of `best-of`, `aggregate` and `points-per-leg` is shown with a description of how it
  decides the tie, in terms of what happens across the matches rather than in the platform's vocabulary

#### Scenario: A description names execution-time consequence
- **WHEN** an organizer reads the description of a decision that changes how standings are counted
- **THEN** the description states what the standings will do, not what the setting is named

#### Scenario: A hard-to-reverse decision says so before it is made
- **WHEN** an organizer opens a decision whose field policy blocks changing it once a result exists
- **THEN** the description states that the choice cannot be changed after the first result, and names
  the audited correction workflow as the remedy

#### Scenario: The explanation is reachable without a pointer
- **WHEN** an organizer navigates the wizard by keyboard, or on a touch device
- **THEN** every decision's description is reachable and readable without hovering, and is present in
  the accessible name or description of the control it explains

#### Scenario: A field with no declared description is unchanged
- **WHEN** a step renders a field whose declaration carries no description
- **THEN** the control renders exactly as it did before descriptions existed

#### Scenario: Which decisions

- **WHEN** an authoring surface presents a format, resolution class, tiebreak comparator, check-in
  policy, series accounting grain or scoring option
- **THEN** each carries its description

#### Scenario: Why attach to the declaration

- **WHEN** a second surface renders the same field
- **THEN** it shows the same explanation and cannot drift from the first

#### Scenario: Why say it early

- **WHEN** a choice is hard to reverse
- **THEN** the organizer learns so before making it, rather than when refused

### Requirement: A discipline's own decisions are explained in the discipline's words
Where a decision comes from an installed discipline module rather than from the platform, the
description shown SHALL be the module's own declared text in the reader's language, not text the
platform composed on the module's behalf.

#### Scenario: A module-declared option carries the module's explanation
- **WHEN** an organizer authors a tournament in a discipline whose descriptor declares its own formats
  or scoring options with descriptions
- **THEN** the wizard shows those descriptions verbatim from the descriptor

#### Scenario: A module that declares no description degrades quietly
- **WHEN** an installed discipline declares an option without a description
- **THEN** the option is offered with its label alone and no placeholder or apology is rendered

### Requirement: An unseeded stage can be renamed, reformatted or removed
A stage that has no generated fixtures SHALL be renamable, and SHALL be able to have its format changed
or be removed entirely, before it holds any fixture. Once a stage holds a fixture, an attempt to change
its format or remove it SHALL be refused, naming that fixtures already exist and directing the operator
to the seeding workflow that governs fixtures instead.

Renaming an unseeded or a seeded stage SHALL be permitted in either case, since a name carries no
structural consequence.

#### Scenario: An unseeded stage's format is corrected
- **WHEN** an operator changes the format of a stage that has never been seeded
- **THEN** the stage's format is updated, with no fixture to invalidate

#### Scenario: An unseeded stage is removed
- **WHEN** an operator removes a stage that has never been seeded
- **THEN** the stage no longer exists and no fixture, zone or group belonging to it survives it

#### Scenario: A seeded stage's format change is refused
- **WHEN** an operator attempts to change the format of a stage that already holds generated fixtures
- **THEN** the change is refused, naming that fixtures already exist

#### Scenario: A seeded stage cannot be removed
- **WHEN** an operator attempts to remove a stage that already holds generated fixtures
- **THEN** the removal is refused, naming that fixtures already exist

#### Scenario: Renaming carries no structural refusal
- **WHEN** an operator renames a stage, seeded or not
- **THEN** the rename applies, because a name change invalidates nothing a fixture depends on

### Requirement: A published tournament's ruleset overrides are editable and mutation-classified

A tournament's `TournamentRuleset` overrides SHALL be editable after publication, each changed field
classified `safe`, `requires_rebuild`, or `blocked_after_results` before it applies, under the
mutation classification every configuration edit follows. A `blocked_after_results` edit SHALL be
refused once a match result is recorded, directing the operator to the audited correction workflow.
An edit SHALL never discard an override the request did not name.

#### Scenario: A safe ruleset override applies without warning
- **WHEN** an organizer edits a ruleset override field classified `safe`
- **THEN** the edit applies immediately with no rebuild warning

#### Scenario: A requires_rebuild override reports what it invalidates
- **WHEN** an organizer edits a ruleset override field classified `requires_rebuild` on a tournament with generated fixtures
- **THEN** the edit applies and the response names the fixtures the change invalidates

#### Scenario: A blocked ruleset override is refused after results
- **WHEN** an organizer attempts to edit a ruleset override field classified `blocked_after_results` on a tournament that already has a recorded match result
- **THEN** the edit is refused, directing the operator to the audited correction workflow

#### Scenario: Editing one field leaves every other override untouched
- **WHEN** an organizer edits a single ruleset override field
- **THEN** every other field already present in the ruleset's overrides is unchanged in the resulting version

#### Scenario: Which fields are editable

- **WHEN** an operator opens the override editor
- **THEN** every field the installed `DisciplineDescriptor` marks `replaced` or `merged` is
  editable, except custom scripts, which keep their own edit path

### Requirement: An unseeded stage's configuration overrides are editable and mutation-classified
A `StageConfiguration`'s overrides SHALL be editable for as long as the stage holds no generated
fixture, classified `safe`, `requires_rebuild`, or `blocked_after_results` on the same contract the
tournament's ruleset overrides use. Once the stage holds a fixture, an edit attempt SHALL be refused,
naming that fixtures already exist and directing the operator to the seeding workflow that governs
fixtures instead.

#### Scenario: An unseeded stage's configuration override is corrected
- **WHEN** an operator edits a configuration override on a stage that has never been seeded
- **THEN** the override is updated, with no fixture to invalidate

#### Scenario: A seeded stage's configuration edit is refused
- **WHEN** an operator attempts to edit a configuration override on a stage that already holds generated fixtures
- **THEN** the edit is refused, naming that fixtures already exist

### Requirement: A ruleset or stage-configuration edit is previewable before commit
An operator SHALL be able to preview a ruleset-override or stage-configuration edit's classification
and, where applicable, its invalidated fixtures, without applying the edit — on the same request/response
shape the tournament's series-declaration preview already uses.

#### Scenario: A preview reports classification without applying anything
- **WHEN** an operator submits a ruleset-override or stage-configuration edit to the preview endpoint
- **THEN** the response reports the resulting mutation classification and no stored ruleset or stage configuration changes

### Requirement: Featured toggle is an explicit tournament setting
Tournament settings SHALL expose an explicit Featured toggle, editable by an organization admin,
alongside the existing public-registration and check-in toggles. Setting it SHALL be classified a
`safe` mutation.

#### Scenario: An organization admin flags a tournament featured
- **WHEN** an organization admin enables the Featured toggle for a published tournament
- **THEN** the tournament's `featured` value updates to `true` and the mutation is classified `safe`

#### Scenario: A non-admin cannot set the Featured toggle
- **WHEN** a user without the organization-admin role attempts to change the Featured toggle
- **THEN** the request is rejected and the tournament's `featured` value is unchanged

### Requirement: Wizard authors every stage of a tournament in one pass

The tournament setup wizard SHALL let an operator declare the full stage list before creating the
tournament, at least one stage and no maximum, each with its own format from those the discipline
supports. Stages SHALL NOT be reorderable in this pass, and positions SHALL be renumbered to a
contiguous 1-based sequence after any add or remove.

#### Scenario: An operator declares a three-stage tournament
- **WHEN** an operator adds a round-robin stage, then a single-elimination stage, then a second
  single-elimination stage, and completes the wizard
- **THEN** the created tournament has all three stages pre-created in that order, each with its
  declared format

#### Scenario: Removing a middle stage renumbers the remainder
- **WHEN** an operator has declared three stages and removes the second
- **THEN** the remaining two stages are numbered 1 and 2, with no gap

#### Scenario: A single-stage tournament is unaffected
- **WHEN** an operator declares exactly one stage and completes the wizard
- **THEN** the created tournament has one stage, identical to what a tournament created before
  this capability existed would have

#### Scenario: Editing the list

- **WHEN** an operator authors stages
- **THEN** they add, remove or append a stage

#### Scenario: A different order

- **WHEN** an operator wants stages in another order
- **THEN** they remove and re-add stages

### Requirement: Each authored stage declares its own seeding/allocation mode

Each stage declared in the wizard SHALL let the operator choose how its entrants and seed order are
filled: automatic, manual, or weighted. Weighted mode's attribute SHALL be chosen from the
tournament's known entrant-attribute keys, not free text. An allocation mode SHALL NOT be validated
against formats in the wizard; an incompatible combination is refused at submission by the domain's
allocation validation.

#### Scenario: An operator declares automatic allocation for a knockout stage following a group stage
- **WHEN** an operator declares a knockout stage's allocation as automatic
- **THEN** the created stage's configuration records automatic allocation, and once the prior
  stage completes its entrants and seed order come from that stage's qualification cut

#### Scenario: An operator declares weighted allocation by a known attribute
- **WHEN** an operator declares a stage's allocation as weighted by an attribute already recorded
  on this tournament's entrants, with direction "higher-first"
- **THEN** the created stage's configuration records weighted allocation on that attribute and
  direction

#### Scenario: A stage left undeclared defaults to manual
- **WHEN** an operator completes the wizard without choosing an allocation mode for a stage
- **THEN** the stage's configuration declares no allocation, which the seeding surface treats as
  it does today — the operator supplies the order

#### Scenario: An incompatible allocation is refused at submission, not mid-authoring
- **WHEN** an operator submits the wizard with an allocation the domain refuses for that stage's
  configuration
- **THEN** the refusal is reported at submission with the domain's own reason, and the wizard does
  not pre-filter allocation choices while the operator is still authoring

#### Scenario: What each mode means

- **WHEN** an operator picks a mode
- **THEN** automatic takes the prior stage's qualification cut, manual has the operator place
  entrants, and weighted seeds by a numeric attribute with a direction stating whether higher or
  lower values seed first

### Requirement: A ruleset override field renders a typed control, never raw JSON

The ruleset-override editor SHALL render one typed control per configured field, chosen from the
field's `FieldPolicy` and its value's runtime type in the discipline's defaults, instead of a
hand-typed JSON input. A field whose override permission is `inherited` or `forbidden` SHALL NOT be
offered a control.

#### Scenario: A boolean field renders a checkbox
- **WHEN** the editor renders a configured field whose current value is a boolean
- **THEN** it shows a checkbox, not a text field expecting `true`/`false` as typed JSON

#### Scenario: The format field only offers the discipline's declared formats
- **WHEN** the editor renders the `format` field
- **THEN** it offers a selection whose options are exactly the installed discipline's
  `availableFormats`, and no other value can be entered

#### Scenario: A forbidden or inherited field offers no control
- **WHEN** the editor encounters a field whose override permission is `forbidden` or `inherited`
- **THEN** it renders no editable control for that field

#### Scenario: The controls by type

- **WHEN** a field renders
- **THEN** a `boolean` is a checkbox, a `number` a number input, a `string` a text input, and
  `format` a selection constrained to the discipline's `availableFormats`

### Requirement: A merged field's control edits the delta it actually submits, never the resolved value

For a `merged` field, the editor SHALL submit only what the operator changed: for `union-list` and
`append-list`, the items added on top of the inherited value, shown as non-editable context; for
`shallow-object`, the subkeys changed through one independent optional control per inherited subkey.
It SHALL never submit the full resolved list or object.

#### Scenario: A union-list field's control only submits the added items
- **WHEN** an operator adds one item to a `union-list` field's control and saves
- **THEN** the request's override for that field contains only the added item, not the field's full
  inherited list plus the addition

#### Scenario: A shallow-object field's control only submits the changed subkeys
- **WHEN** an operator changes one subkey of a `shallow-object` field's control and saves, leaving
  every other subkey's control untouched
- **THEN** the request's override for that field contains only the changed subkey

### Requirement: A field's shown current value reflects its real merge outcome
Wherever a ruleset override field's current value is displayed — including the plain-language
summary's rules section — it SHALL reflect the field's actual effective value after applying its
declared merge strategy to the stored override and the discipline's default, never the raw stored
override value alone for a `merged` field.

#### Scenario: A union-list field's displayed value includes the inherited items
- **WHEN** a `union-list` field's stored override adds one item to the discipline's inherited list
- **THEN** the value shown for that field includes both the inherited items and the added item, not
  only the added item

#### Scenario: A shallow-object field's displayed value includes untouched subkeys
- **WHEN** a `shallow-object` field's stored override changes only one subkey
- **THEN** the value shown for that field includes every subkey's current value, not only the changed
  one

### Requirement: A field with no declared policy keeps a raw-text fallback
A stored override whose dot-path names no field the installed discipline's `fieldPolicies` declares
(for example, data from a prior descriptor version) SHALL remain editable as raw JSON text, marked as
unrecognized, rather than being hidden or crashing the editor.

#### Scenario: An undeclared field stays editable as text
- **WHEN** a tournament's stored overrides include a dot-path absent from the installed discipline's
  current `fieldPolicies`
- **THEN** the editor still shows it, as a raw-text control, and marks it as not governed by a known
  field policy

### Requirement: The wizard offers a typed control for every discipline-declared ruleset field

For every field the selected discipline declares an override policy for, the creation wizard SHALL
offer a typed control chosen as the post-creation editor chooses one, except a field it already
captures through a dedicated control, which SHALL NOT be offered twice. A field whose override
permission is `inherited` or `forbidden` SHALL NOT be offered a control.

#### Scenario: A discipline-specific field is configurable during creation
- **WHEN** an organizer selects a discipline that declares an override policy for a field beyond
  `format`/`registration.*` (for example a scoring or venue-policy field)
- **THEN** the wizard offers a typed control for that field before the tournament is created, and a
  value set there reaches the created tournament's ruleset

#### Scenario: A field with a dedicated wizard control is not offered twice
- **WHEN** the wizard renders its generic per-field controls for the selected discipline
- **THEN** `format` and every `registration.*` field already captured by the wizard's own dedicated
  controls are excluded from the generic list

#### Scenario: A forbidden or inherited field offers no control during creation
- **WHEN** the wizard encounters a field whose override permission is `forbidden` or `inherited`
- **THEN** it renders no editable control for that field, matching the post-creation editor's
  behavior for the same policy

#### Scenario: How the control is chosen

- **WHEN** the wizard renders a field
- **THEN** it uses the field's override permission, merge strategy and the runtime type of its
  default value

#### Scenario: The dedicated controls

- **WHEN** the wizard renders `format` or a `registration.*` field
- **THEN** only its dedicated control is offered

### Requirement: A rejected creation-time rule override fails tournament creation atomically
If a rule override submitted at tournament-creation time is rejected by the same validation the
post-creation ruleset editor uses (an undeclared field, a `forbidden`/`inherited` permission, or a
shape the field's merge strategy cannot apply), tournament creation SHALL fail entirely — the
tournament, its stages, and its ruleset SHALL NOT be persisted in a partially-configured state.

#### Scenario: An invalid rule override blocks the entire creation
- **WHEN** an organizer submits a tournament-creation request whose rule overrides include a field
  rejected by its declared policy
- **THEN** the request fails and no tournament, stage, or ruleset record is created

### Requirement: A configured custom rule is listed in plain language, not raw registry identifiers

The wizard's list of configured custom rules SHALL render each rule's condition and action through
their vocabulary phrase templates, filled with the operator's chosen values, when both templates are
available. A side with no phrase template SHALL fall back to the `type — description` rendering,
never a blank or broken row.

#### Scenario: A configured rule reads as a sentence
- **WHEN** an operator has configured a custom rule whose selected condition and action both declare
  phrase templates
- **THEN** the rule's row in the configured-rules list shows those templates rendered against the
  values and options the operator chose, not the condition/action type identifiers

#### Scenario: A rule with no declared condition still reads clearly
- **WHEN** an operator has configured a custom rule with no condition selected ("always")
- **THEN** the rule's row shows the existing "always" wording paired with the action's rendered
  phrase template

#### Scenario: A rule referencing an entry with no phrase template still renders
- **WHEN** an operator has configured a custom rule whose condition or action has no phrase template
  declared
- **THEN** that side of the rule's row falls back to its type identifier and description, and the
  row as a whole still renders

#### Scenario: A rule with no condition

- **WHEN** a rule applies always
- **THEN** its "always" condition counts as having a template

### Requirement: Tournament wizard layout, stage format localization, and format-adaptive skeleton preview

The setup wizard SHALL render progress metrics with proper spacing and localize every stage format
identifier. Entrant assignment and schedule slot rows SHALL use constrained, responsive layouts. The
stage structure preview SHALL adapt to the selected format with match-card skeletons
(`cl-match-card--skeleton`), and a group count SHALL come only from explicit group configuration.
Ruleset fields SHALL NOT show raw JSON or literal "null", and tiebreakers SHALL be ordered readable
badges.

#### Scenario: Entrant assignment and schedule slot rows remain constrained
- **WHEN** an operator assigns entrants to zones/groups or assigns fixtures to schedule slots
- **THEN** entrant controls remain within their form container and schedule assignment rows align without stretching the page horizontally

#### Scenario: Stage formats render with localized display names
- **WHEN** an operator reaches the stage setup step of the wizard
- **THEN** the format selector displays translated names (e.g. "Liga", "Todos contra todos", "Eliminación directa") rather than raw programmatic slugs

#### Scenario: Single-elimination format renders bracket tree preview
- **WHEN** an operator selects a single-elimination stage format
- **THEN** the preview renders an elimination bracket tree with matchcard skeletons showing round progression and connectors

#### Scenario: Double-elimination format renders both brackets and finals
- **WHEN** an operator selects a double-elimination stage format
- **THEN** the preview renders upper and lower brackets, the grand final, and a reset final only in the fixture where the lower-bracket winner takes the grand final

#### Scenario: League formats render wrapped matchday grid
- **WHEN** an operator selects a league or round-robin stage format
- **THEN** the preview renders a responsive grid of matchday cards containing matchcard skeletons without horizontal overflow

#### Scenario: Explicit group configuration renders group cards
- **WHEN** an operator sets a group count for a stage
- **THEN** the preview renders exactly that many group cards with slot skeleton placeholders, independently of the stage format slug

#### Scenario: Rules and tiebreakers render cleanly without raw JSON
- **WHEN** an operator reviews stage rules and tiebreakers
- **THEN** tiebreakers display as readable badges, and unconfigured optional fields do not display raw "null" textareas or JSON editor warnings

#### Scenario: The preview by format

- **WHEN** a stage's preview renders
- **THEN** single elimination is a responsive bracket tree showing round progression; double
  elimination shows upper and lower brackets, a grand final and a conditional reset final; league
  and round-robin are wrapped matchday grids with no horizontal overflow; explicit group
  configuration shows that many group cards with entrant slot skeletons

### Requirement: Visual condition-action rule authoring builder

The tournament setup wizard SHALL provide a two-column visual GIVEN/WHEN/THEN builder for custom
stage rules, serializing them into the existing validated ruleset structure. GIVEN SHALL show the
event the system supplies at the `event.recorded` hook as read-only context, and organizers SHALL
NOT author triggers. WHEN SHALL offer guided conditions composed with AND only. THEN SHALL offer the
supported actions.

#### Scenario: Authoring a custom rule through the visual builder
- **WHEN** an operator creates a custom rule in Step 5 of the wizard
- **THEN** conditions are constructed via guided parameter/operator pickers with visual accent cards, and actions are added as a numbered outcome list

#### Scenario: System supplies the GIVEN event context
- **WHEN** a discipline-defined match event is recorded
- **THEN** the system evaluates the attached rule at `event.recorded` and supplies that event as read-only GIVEN context, with no organizer trigger selector

#### Scenario: Visual rule builder serializes to valid ruleset schema
- **WHEN** an operator saves a rule authored in the visual builder
- **THEN** the rule serializes into a standard, validated tournament ruleset structure compatible with engine evaluation

### Requirement: Wizard declares each stage's zones with optional format and series

The setup wizard SHALL let an operator declare, per stage, an ordered list of zones, each with a
name unique and non-empty within the stage, an optional format from the discipline's, and an
optional series, inheriting the stage's when it declares neither; a placement-format zone SHALL NOT
declare a series. The zone section SHALL be collapsed by default, the review step SHALL list zones
with their effective formats, and the wizard SHALL NOT assign entrants to zones.

#### Scenario: An operator plans two knockout zones and a league zone
- **WHEN** an operator declares a `single-elimination` stage with three zones, "Copa Oro" and "Copa Plata" inheriting the format and "Liga" overriding it to `round-robin`, and completes the wizard
- **THEN** the review step lists the three zones with their effective formats
- **AND** the created tournament has the stage with those three zones in that order

#### Scenario: A stage with no zones is unaffected
- **WHEN** an operator declares stages without opening the zone section and completes the wizard
- **THEN** the created tournament has the same stages and no zones, identical to one created before this capability existed

#### Scenario: A duplicate zone name is refused while authoring
- **WHEN** an operator names two zones of one stage "Zona A"
- **THEN** the wizard reports the duplicate and does not allow submission

#### Scenario: The profile wizard does not offer zones
- **WHEN** an operator authors a tournament profile
- **THEN** the stage editor shows no zone section

#### Scenario: Collapsed means unchanged

- **WHEN** a stage declares no zones
- **THEN** it reads and behaves as before

### Requirement: Tournament settings declare a minimum rest between matches

The tournament settings screen SHALL let an authorized organizer set or clear the tournament's minimum
rest between an entrant's matches, in minutes, with a plain-language explanation that it is checked when
matches are scheduled. Saving it SHALL move no match.

#### Scenario: Setting the minimum rest

- **WHEN** an organizer sets the minimum rest to 120 minutes and saves
- **THEN** the setting is stored, the tournament summary states it, and the next schedule preview applies
  it

#### Scenario: Clearing the minimum rest

- **WHEN** an organizer clears the minimum rest and saves
- **THEN** the tournament applies no rest rule from then on

### Requirement: Publishing previews what becomes public

Publishing a tournament SHALL show, before confirmation, which public pages and personal data become
visible, reflecting the tournament's youth-protection setting. The tournament wizard SHALL ask
whether participants include minors, with no preselected answer.

#### Scenario: Publish a youth tournament

- **WHEN** an organizer publishes a tournament marked as including minors, with youth profiles off
- **THEN** the confirmation states that player names appear without photos or profile pages

### Requirement: Setup pages follow their compositions

The unsaved-changes bar SHALL appear only when a form differs from its saved state, and a first plan SHALL save through a plain primary action.

#### Scenario: No plan yet

- **WHEN** an operator opens the promotion plan with none saved
- **THEN** no unsaved-changes bar shows, and a save action is available

#### Scenario: Plan saved

- **WHEN** the operator saves the first plan and the page reads it back
- **THEN** the plain action gives way to the unsaved-changes bar, which stays hidden until an edit differs from the saved plan

### Requirement: Wizard step 1 offers the tournament emblem
The wizard's Identity step (Step 2) SHALL set an optional emblem beside the name, capacity, and youth-privacy fields, and SHALL send the emblem once the tournament exists.

#### Scenario: Emblem picked
- **WHEN** the operator crops an emblem in the Identity step (Step 2) and creates the tournament
- **THEN** the emblem is uploaded to the new tournament after it is created

#### Scenario: Emblem upload fails
- **WHEN** the tournament is created but the emblem upload fails
- **THEN** the tournament is kept and the page says the emblem can be added from the tournament settings

### Requirement: Zone and group cards stay within their composition

The zone select SHALL keep the form width, and each group card SHALL state its matches and venue.

#### Scenario: Group footer

- **WHEN** the matches view names matches for a group
- **THEN** the card shows how many matches it has and the venue, or how many venues when there are several

#### Scenario: Matches unavailable

- **WHEN** the matches view cannot be read
- **THEN** the group cards say nothing about fixtures

### Requirement: Tournament setup wizard guides organizers through four human-first steps
The tournament setup wizard SHALL organize creation into four sequential steps: (1) Discipline and Template/Profile selection, (2) Identity, Emblem, Capacity, Region, and Youth-Privacy declaration, (3) Stage Structure and Collapsible Rules, and (4) Registration Settings and Plain-Language Review. Every field accepted by the tournament-creation API SHALL remain reachable without data loss.

#### Scenario: Organizer creates a tournament following the four-step flow
- **WHEN** an organizer picks a discipline card and optional profile in Step 1, enters a tournament name, capacity of 16 teams, and youth-privacy answer in Step 2, reviews the 16-team stage preview in Step 3, and confirms registration settings in Step 4
- **THEN** Step 3 computes its structure preview immediately from Step 2's capacity, Step 4 displays a complete plain-language summary with edit links per section, and submitting creates the tournament with identical API payload fidelity

### Requirement: Alias auto-generates from tournament name with optional manual override
Step 2 SHALL automatically derive a valid kebab-case URL `alias` as the organizer types the tournament name and display the resulting public URL preview with an explicit `"Edit URL"` control. Once manually edited, further changes to `name` SHALL NOT overwrite the custom `alias`.

#### Scenario: Auto-generated alias tracks name until manually customized
- **WHEN** an organizer types `"Panamericano Clubes 2026"` in Step 2 without editing the URL field
- **THEN** the wizard generates alias `panamericano-clubes-2026` and submits it in the creation payload; if the organizer clicks `"Edit URL"` and sets `pana-2026`, subsequent edits to the name keep `pana-2026`

### Requirement: Discipline rule overrides appear grouped behind a plain-language defaults summary
Step 3 SHALL display a plain-language summary of the selected discipline's active defaults before any override controls, and SHALL present customizable `fieldPolicies` inside a collapsible section grouped by human category (Scoring, Timing & Segments, Tiebreakers, Rosters & Eligibility, Other) showing an active-override count badge.

#### Scenario: Organizer uses defaults without opening raw ruleset fields
- **WHEN** an organizer lands on Step 3 and accepts the discipline defaults shown in the summary
- **THEN** the discipline-rule override panel stays collapsed showing `0` overrides and the organizer can advance directly to Step 4
