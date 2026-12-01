# control-web/match-scheduling Specification

## Purpose
Gives an authorized organizer a way to assign venues, officials, and times to a stage's fixtures, and to
manage the venues and officials that assignment draws from — the operator-facing surface for the
already-accepted `tournament-engine/resource-scheduling` backend capability.

## Requirements

### Requirement: A schedule builder assigns venue, time, and officials to a stage's fixtures

The control panel SHALL provide a schedule-builder screen, scoped to one stage, showing that stage's
matches alongside the organization's schedules. An organizer SHALL be able to place a match in a
slot of a schedule and assign it officials by hand. The builder SHALL preview the assignment batch
before anything is published, and SHALL publish only on an explicit action, atomically.

#### Scenario: An organizer assigns a fixture a time and venue
- **WHEN** an organizer selects a schedule and places a match in one of its free slots
- **THEN** the match appears in that slot, showing the slot's venue and start time, before anything is
  published

#### Scenario: A conflicting assignment is shown before publish
- **WHEN** an organizer's proposed batch would exceed a venue's capacity, double-book an official, or
  violate a configured rest rule — including against a match of another stage or another tournament
- **THEN** the builder shows the conflict, naming the matches involved, before the organizer can publish

#### Scenario: Publishing is explicit and atomic
- **WHEN** an organizer publishes a batch of assignments
- **THEN** every assignment in the batch takes effect together, or none do, matching the underlying
  schedule API's own all-or-nothing guarantee

#### Scenario: Rescheduling a finalized match is refused
- **WHEN** an organizer attempts to move a match that has already concluded to a different slot
- **THEN** the builder refuses the change and directs the organizer to the audited correction workflow,
  matching the schedule API's own mutation-classification enforcement

#### Scenario: A full slot offers no further placement
- **WHEN** a slot already holds as many matches as its venue's concurrent capacity allows
- **THEN** the builder states that the slot is full rather than accepting a placement the API would refuse

#### Scenario: A placement reads its venue and time from the slot

- **WHEN** an organizer places a match in a slot
- **THEN** the match takes that slot's venue and start time, and the organizer types neither

#### Scenario: The preview names the published matches a batch affects

- **WHEN** an organizer previews a batch that moves or withdraws already-published matches
- **THEN** the preview lists every conflict and every already-published match the batch would
  affect, before anything is published

### Requirement: The list view states an unscheduled entrant's absence explicitly

For the date range the list view is showing, an entrant with no match placed in any slot SHALL be shown
with an explicit indication that they have no scheduled match in that range, rather than being silently
omitted from the list.

#### Scenario: An entrant with nothing scheduled is shown, not omitted
- **WHEN** an entrant has no match placed within the list view's visible date range
- **THEN** that entrant still appears in the list, marked as having no match scheduled in that range

#### Scenario: A scheduled entrant shows their assignment, not the absence marker
- **WHEN** an entrant has a match placed within the visible date range
- **THEN** the list view shows that match's slot time and venue, not an absence marker

### Requirement: Venues and officials are managed from a control-panel screen

The control panel SHALL provide a screen listing an organization's venues, officials, and schedules, and
allowing an authorized organizer to create one, with the fields the underlying API accepts (a venue's
alias, name, capacity, and optional details; an official's display name and roles; a schedule's name,
range, slot length, changeover, and venues).

#### Scenario: Listing and creating a venue
- **WHEN** an authorized organizer opens the resource-management screen
- **THEN** the organization's existing venues, officials, and schedules are listed, and a new venue can be
  created with a name, capacity, and optional details

#### Scenario: Listing and creating an official
- **WHEN** an authorized organizer creates a new official
- **THEN** the official is stored with their display name and declared roles, and appears in the list
  thereafter

#### Scenario: Creating a schedule shows the grid it generates
- **WHEN** an authorized organizer creates a schedule with a range, a slot length, a changeover, and one
  or more venues
- **THEN** the resulting slots are shown, so the organizer sees how many they got and at what times before
  scheduling anything into them

#### Scenario: Reshaping an occupied schedule is refused with its reason
- **WHEN** an organizer edits the range, slot length, or changeover of a schedule whose slots hold matches
- **THEN** the screen refuses the edit and states which slots are occupied, matching the API's own refusal

#### Scenario: A venue or official is available to the schedule builder immediately
- **WHEN** a venue, official, or schedule is created from the management screen
- **THEN** it is available in the schedule builder without any further step

### Requirement: The builder presents each game of a series as its own row
The schedule builder SHALL present every match of a series as its own placeable row, numbered in play
order, each placed in its own slot and carrying its own officials, so that game one and game two of the
same cross can sit in slots at different venues on different days.

#### Scenario: Each game of a series is its own schedulable row
- **WHEN** an organizer opens the schedule builder for a stage declaring a best-of-five series
- **THEN** each fixture presents five rows, numbered in play order, each placeable in its own slot and
  carrying its own officials

#### Scenario: The rows of one series are shown as one cross
- **WHEN** an organizer views a series in the list view
- **THEN** its rows are grouped under the cross they settle, so five rows never read as five unrelated
  matches between the same two entrants

### Requirement: The builder states which games are contingent
The schedule builder SHALL distinguish the matches of a series that will certainly be played from those
that will only be played if the series is still undecided by then, and SHALL state that distinction in
text rather than by color alone. A match anulled by a decided series SHALL be shown as no longer
required, naming the slot it had occupied, rather than disappearing from the view.

#### Scenario: Contingent games are marked before the series starts
- **WHEN** an organizer views an unstarted best-of-five series in the schedule builder
- **THEN** the first three games are marked as certain and games four and five are marked as contingent
  on the series still being alive, in text

#### Scenario: An anulled game states why it will not be played
- **WHEN** an organizer views a best-of-five that was decided in three
- **THEN** games four and five are shown as no longer required, naming the series result that settled it,
  and still naming the slot they had occupied even though it is now free

#### Scenario: Freeing a contingent slot is visible before it is committed
- **WHEN** a series decision would remove the assignments of its remaining games
- **THEN** the organizer sees which slots would be freed, and at which venues and times, before the
  removal is committed

### Requirement: The builder asks for a reason when it changes a published placement

When a batch moves or withdraws a published match, the builder SHALL ask for one batch reason before
publishing, listing those matches. Each listed match SHALL be markable as an exception with one action,
revealing its own reason; several marked matches SHALL take one exception reason together. A batch of
first placements SHALL publish without asking.

#### Scenario: Moving a published match asks why

- **WHEN** an organizer moves a published match to another slot and publishes
- **THEN** the builder asks for a reason, naming that match, and publishes only once one is given

#### Scenario: Marking an exception takes one action

- **WHEN** the reason prompt lists three moved matches and the organizer marks one as an exception
- **THEN** that match shows its own reason field, already focused, while the other two keep the batch
  reason

#### Scenario: Several exceptions share one reason

- **WHEN** the organizer marks two of five listed matches as exceptions together
- **THEN** one reason entered for that selection applies to both

#### Scenario: A reason is picked or typed

- **WHEN** the organizer focuses a reason field
- **THEN** it offers the preset reasons and the organization's recent reasons, filtered as they type,
  and accepts free text when nothing fits

#### Scenario: The prompt works from the keyboard

- **WHEN** the organizer uses only the keyboard in the reason prompt
- **THEN** they can move through the listed matches, toggle an exception, choose or type a reason and
  publish, with focus always visible

#### Scenario: First placements publish directly

- **WHEN** an organizer places only unplaced matches and publishes
- **THEN** the builder publishes without asking for a reason

### Requirement: The builder can withdraw a match from its slot

The schedule builder SHALL let an organizer withdraw a placed match from its slot as part of a batch,
showing the withdrawal in the preview, and SHALL NOT offer withdrawal for a concluded, not-required or
in-progress match.

#### Scenario: Withdrawing frees the slot in the preview

- **WHEN** an organizer withdraws a placed match
- **THEN** the preview shows the match as unscheduled and its slot as free before anything is published

#### Scenario: A live match offers no withdrawal

- **WHEN** an organizer views a match in progress in the builder
- **THEN** no withdrawal or move action is offered for it

### Requirement: The builder reflects a change published by someone else

While the schedule builder is open, a published change to a match it shows, made by another operator,
SHALL be reported in the builder naming the match and the operator. The builder's current preview SHALL
be re-evaluated against the new state before the organizer can publish.

#### Scenario: Two operators edit the same day

- **WHEN** operator A has an unpublished batch moving a match, and operator B publishes a move of another
  match into the slot A's batch uses
- **THEN** A's builder reports B's change and shows the resulting conflict before A can publish

### Requirement: The builder words every schedule conflict in the organization's language

The schedule builder SHALL state each conflict it shows, from a preview, a refused publish or the current
schedule, in the operator's language from the conflict's kind, the matches involved and the venue,
official or entrant concerned. It SHALL NOT display the API's diagnostic text, which is English and may
carry identifiers.

#### Scenario: A previewed rest conflict reads in Spanish

- **WHEN** an organizer working in Spanish previews a batch that leaves a team too little rest
- **THEN** the builder states the conflict in Spanish, naming the team and both matches, with no
  identifier and no English text

#### Scenario: A refused publish lists its conflicts the same way

- **WHEN** a publish is refused because the schedule changed since the preview and now conflicts
- **THEN** the builder lists the conflicts in the operator's language, as a preview would

#### Scenario: A locked match is named in words

- **WHEN** a batch tries to move a match that is finalized or in progress
- **THEN** the builder says that match can no longer be moved and why, in the operator's language

### Requirement: The schedule lists matches, and officials open on demand

The schedule SHALL show one row per match, grouped by day, with its officials as a summary, and SHALL open the
official picker for one match at a time.

#### Scenario: 72 matches

- **WHEN** an operator opens the schedule
- **THEN** no official list shows until a row is edited

#### Scenario: Edit officials

- **WHEN** an operator edits a match
- **THEN** only that match shows the picker

### Requirement: A slot is chosen by day, then by time and venue

The schedule SHALL let an operator choose a match's slot with two chained controls: a day, in the organization's
time zone, then a slot of that day labelled with its start time and venue. Each slot option SHALL show its
occupancy, and a full slot SHALL be disabled and say so in the active language. No slot label SHALL be clipped at
1440, 768 or 390 pixels wide.

#### Scenario: Choosing a slot

- **WHEN** an operator picks a day
- **THEN** the slot control lists only that day's slots, each as `14:30 · Aldo Cantoni` with its occupancy

#### Scenario: Changing the day

- **WHEN** an operator changes the day after choosing a slot of another day
- **THEN** the slot choice is cleared

#### Scenario: A full slot

- **WHEN** a slot holds as many matches as its venue's capacity and is not the match's own
- **THEN** it is disabled and marked full in the active language

#### Scenario: Nothing clips

- **WHEN** the schedule renders on the Panamericano demo at 1440, 768 or 390 pixels wide
- **THEN** every slot control shows its time and venue in full

### Requirement: An organizer can attach a stream link to a match
The schedule builder SHALL let an organizer set, change or clear one stream link per match, from the match's row alongside its officials, as an audited edit. The link SHALL be refused only when it is not an absolute http or https URL of at most 2048 characters; CopaLibre SHALL NOT judge which streaming service is used. The edit is safe: no result, standing or schedule rule reads it.

#### Scenario: Setting a link
- **WHEN** an organizer enters `https://example.org/live/semifinal-1` for a match and saves
- **THEN** the match carries that link, the edit is audited, and the public match page shows a watch link

#### Scenario: An unusable link is refused
- **WHEN** an organizer enters `ftp://example.org/stream` or a relative path
- **THEN** the builder refuses it with a localized message asking for a link that starts with https://, and the match keeps its previous link

#### Scenario: Clearing a link
- **WHEN** an organizer clears the stream link of a match
- **THEN** the public match page no longer shows a watch link

### Requirement: Scheduling and broadcaster screens keep clean list, copy, and CTA layout
`ScheduleBuilderTemplate` SHALL suppress raw browser bullets in unassigned-match lists and keep consistent Rioplatense Spanish voseo (`Asigná`). `BroadcasterStudioTemplate` SHALL place its copy-URL button inline beside the readonly URL field rather than stretching full width.

#### Scenario: Unassigned schedule list renders without raw bullets
- **WHEN** `ScheduleBuilderPage` renders unassigned matches in `locale=es`
- **THEN** match entries show no default browser disc bullets and the helper banner uses consistent voseo (`Asigná`)

### Requirement: Wizard step 1 avoids text clipping and login renders an SSR shell
`TournamentSetupWizard` Step 1 SHALL display the emblem helper note completely above the card footer and center all stepper labels. `GET /control/login` SHALL emit a visible SSR loading shell before client React hydration.

#### Scenario: Wizard step 1 helper copy is fully visible above footer
- **WHEN** `TournamentSetupWizard` renders Step 1 at `1440×900` in `locale=es`
- **THEN** the bottom bounding edge of the emblem helper text lies strictly above the card footer border with zero clipping

#### Scenario: Control login renders visible shell on initial SSR response
- **WHEN** a browser fetches `GET /control/login` before client JS executes
- **THEN** the SSR HTML contains a visible CopaLibre shell/loading indicator rather than an empty grey document
