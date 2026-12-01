# organization-dashboard Specification

## Purpose
Gives authenticated organizers a single overview of their organization's tournament activity and a
recent-activity audit trail, as the control application's landing screen.

## Requirements

### Requirement: Dashboard summarizes tournament status counts
The organization dashboard SHALL display counts of active tournaments, pending registrations, and
matches scheduled for the current day.

#### Scenario: Stats reflect current organization state
- **WHEN** an authenticated organizer with two active tournaments and five pending registrations opens the dashboard
- **THEN** the displayed stats show 2 active tournaments and 5 pending registrations

### Requirement: Tournament cards are grouped by lifecycle state
The dashboard SHALL render each tournament as a card indicating whether it is live, upcoming, or a
draft, with a distinct visual treatment per state.

#### Scenario: Draft tournament is visually distinguished
- **WHEN** a tournament has not yet been published
- **THEN** its card renders with the draft visual treatment (muted styling) and a resume-editing action, distinct from live and upcoming cards

### Requirement: Recent activity feed shows audited operational events
The dashboard SHALL display recent organization audit events when activity records exist, rather than rendering an empty placeholder state, with action names localized according to the operator's active locale and actor identifiers presented using the owned badge atom.

#### Scenario: Audit event appears in the feed
- **WHEN** an operator approves a registration
- **THEN** a corresponding entry appears in the organization's recent-activity feed with an actor, timestamp, and event type

#### Scenario: Displaying activity on an active organization
- **WHEN** an authenticated organizer opens the dashboard of an organization with recorded matches, clubs, or registrations
- **THEN** the "Actividad reciente" section SHALL display the latest audit events with human-readable descriptions and timestamps

#### Scenario: Empty state for brand new organization
- **WHEN** an organizer views a newly created organization with zero audit records
- **THEN** the "Actividad reciente" section SHALL display the empty state message

#### Scenario: Operational and match clock audit events are localized
- **WHEN** an audit record with action `segment.clock-adjusted`, `segment.completed`, `segment.created`, `player.enlisted`, `module.installed`, `fixtures.generated`, or `ruleset.compiled` is displayed in the recent activity feed
- **THEN** its primary action description SHALL be localized into the active language (e.g. Spanish "Reloj de segmento ajustado", "Segmento completado") rather than falling back to unlocalized English text.

#### Scenario: Actor identifier composes the owned badge atom
- **WHEN** an audit event row renders the actor identifier
- **THEN** it SHALL compose the owned `<Badge>` primitive atom with neutral/muted styling instead of raw element markup with handwritten CSS classes.

### Requirement: TV devices panel reports heartbeat status
The dashboard SHALL render a TV devices panel reporting the heartbeat status of paired kiosk displays, with status markers composing the owned `<Badge>` atom and unprovisioned states presented using design-token empty state styling.

#### Scenario: Status marker composes the owned badge atom
- **WHEN** a TV display's heartbeat status is rendered
- **THEN** it SHALL compose the owned `<Badge>` atom with the semantic color corresponding to its connection status.

#### Scenario: Unprovisioned TV devices empty state
- **WHEN** no TV displays or kiosks are provisioned for the organization
- **THEN** the empty state SHALL be presented in a styled container consistent with dashboard section empty states.

### Requirement: Dashboard is scoped to the authenticated organizer's organization
The dashboard SHALL only display tournaments and activity belonging to organizations the
authenticated user has a role in.

#### Scenario: Cross-organization data is not visible
- **WHEN** a user with a role only in organization A views the dashboard
- **THEN** no tournament or activity data belonging to organization B is present in the response

### Requirement: The dashboard lists the organization's real tournaments
The control panel dashboard SHALL list the tournaments actually belonging to the signed-in organizer's
organization, read from current backend state. It SHALL NOT render sample or fabricated tournaments
under any condition, including when the organization has none. When the organization has no tournaments,
the dashboard SHALL render an actionable empty state providing clear guidance and a direct call-to-action
button to create the organization's first tournament.

#### Scenario: An organizer sees their own tournaments
- **WHEN** an authorized organizer opens the dashboard
- **THEN** the tournament list shows their organization's tournaments

#### Scenario: An organization with no tournaments shows an empty state
- **WHEN** an organization has no tournaments
- **THEN** the dashboard states that there are none rather than showing sample data, and renders a primary call-to-action button linking to `/control/<organization>/tournaments/new`

### Requirement: An authorized organizer can trigger a statistics rebuild and see its outcome

The control panel SHALL let an authorized organization administrator trigger a statistics rebuild,
optionally scoped to one tournament, after an explicit confirmation, and SHALL report the number of
matches processed. It SHALL state that a rebuild recomputes from recorded events and that matches played
without a recorded roster contribute no player-level figures.

#### Scenario: Triggering a rebuild
- **WHEN** an authorized administrator confirms a rebuild
- **THEN** the rebuild runs and the number of matches processed is reported

#### Scenario: Scoping a rebuild to one tournament
- **WHEN** an administrator selects a single tournament before confirming
- **THEN** only that tournament is rebuilt

#### Scenario: A non-administrator is refused
- **WHEN** a subject without organization-administrator authorization attempts a rebuild
- **THEN** it is refused

#### Scenario: A rebuild is never triggered without confirmation
- **WHEN** an administrator activates the rebuild control
- **THEN** nothing runs until the action is explicitly confirmed

### Requirement: Organization admins see their storage usage
An organization's administration area SHALL display that organization's total stored-object bytes and
object count, human-readable, sourced from the object-storage usage query — read-only, no quota or
enforcement implied.

#### Scenario: An admin sees a human-readable total
- **WHEN** an organization administrator with 38 successfully stored objects totaling 142 MB opens the
  organization's administration area
- **THEN** the storage usage summary reads a human-readable figure equivalent to "142 MB across 38
  files", not a raw byte count

#### Scenario: A non-administrator does not see the organization's storage usage
- **WHEN** a caller without the organization's admin role requests the organization's settings/
  administration view
- **THEN** the storage usage summary is not present, matching the same role gate as the rest of that
  view

### Requirement: Tournament status presentation on the dashboard
The organization dashboard SHALL classify and label each tournament's status as finished, upcoming, or
live, consistent with the same vocabulary used on public-facing surfaces, and SHALL count only genuinely
active tournaments in any "active tournaments" summary figure.

#### Scenario: A finished tournament on the dashboard
- **WHEN** a tournament has completed all its stages with a recorded result
- **THEN** the dashboard SHALL label it as finished, never "PRÓXIMO" (upcoming), and SHALL NOT include it
  in an "active tournaments" count

### Requirement: Summary tiles lay out in a responsive grid
The dashboard's summary tiles (active tournaments, pending registrations, matches today) SHALL lay out
in a responsive grid using available horizontal width at desktop widths, and SHALL stack to a single
column at mobile widths.

#### Scenario: Summary tiles sit in a row at desktop width
- **WHEN** the dashboard is rendered at a desktop viewport width
- **THEN** the three summary tiles render side by side in a single row, not stacked

#### Scenario: Summary tiles stack at mobile width
- **WHEN** the dashboard is rendered at a mobile viewport width
- **THEN** the summary tiles stack in a single column

### Requirement: The tournament section is named and laid out in a grid
The dashboard's tournament section SHALL carry a visible heading naming it, not an accessible label
alone, and its cards SHALL lay out in a responsive grid that uses the available horizontal width rather
than one card per row at every width.

#### Scenario: The section names itself on screen
- **WHEN** an organizer opens the dashboard
- **THEN** a visible heading names the tournament section, in the same treatment as the recent-activity
  and TV-device sections' own headings

#### Scenario: Cards share a row when the width allows
- **WHEN** the dashboard renders three tournaments at a desktop viewport width
- **THEN** more than one card occupies the same row

#### Scenario: Cards stack at mobile width
- **WHEN** the dashboard renders at a mobile viewport width
- **THEN** the cards stack in a single column

### Requirement: A tournament card opens its tournament
Each tournament card SHALL offer a link from its title to that tournament's matches view, so the
dashboard — which is also the organization's tournament listing — is a way into a tournament and not
only a summary of it.

#### Scenario: The card title navigates to the tournament
- **WHEN** an organizer activates a tournament card's title
- **THEN** the control panel navigates to that tournament's matches view

#### Scenario: The link survives a new tab
- **WHEN** an organizer opens a tournament card's title in a new tab or window
- **THEN** it opens that tournament's matches view, because the title is a real link with an `href`, not
  a click handler on a non-link element

### Requirement: A tournament card presents its own actions, ranked by weight
Every action that operates on one tournament SHALL be presented inside that tournament's own card, and
SHALL be ranked rather than presented as a row of equal-weight controls: one primary action, the
tournament's export actions collected behind a single grouped control, and a destructive action
separated from both. Each tournament card SHALL also provide direct navigation shortcuts to view the
tournament on the public site and launch its live TV display.

#### Scenario: Exports are one grouped control, not four buttons
- **WHEN** a tournament card is rendered
- **THEN** its participant, results, standings, and configuration exports are reachable through one
  grouped control on the card, not as four separate controls competing with the card's other actions

#### Scenario: A destructive action is distinguishable from the rest
- **WHEN** a finished tournament's card offers to archive it
- **THEN** that action is visually separated from the card's primary and export actions and carries the
  destructive treatment

#### Scenario: Actions belong to the card, not to the page around it
- **WHEN** the dashboard lists two tournaments
- **THEN** each tournament's actions render within that tournament's own card, so no action sits
  between two cards where the tournament it applies to is ambiguous

#### Scenario: Card provides direct shortcuts to public and TV surfaces
- **WHEN** an operator views a tournament card
- **THEN** the card renders direct shortcut links to the tournament's public overview page and its
  broadcast TV display

### Requirement: A tournament card offers a way to reach its stage list

Each tournament card SHALL offer a way to reach that tournament's hub (its stage list), in addition
to its existing title link to the tournament's matches view — a second entry point, not a
replacement, since the two lead to different destinations an operator reaches for different
reasons.

#### Scenario: Reaching a tournament's stage list from its card
- **WHEN** an operator activates a tournament card's stages action
- **THEN** the control panel navigates to that tournament's hub

#### Scenario: The card's existing title link is unchanged
- **WHEN** an operator activates a tournament card's title
- **THEN** the control panel still navigates to that tournament's matches view, exactly as before

### Requirement: Analytics dashboard layout and tournament overview
The analytics dashboard SHALL compose owned layout and card primitives without inline style definitions and SHALL present a summary matrix of the organization's tournaments alongside high-level KPI cards.

#### Scenario: Analytics cards comply with atomic composition
- **WHEN** an operator views the analytics screen
- **THEN** all metric cards and layout grids are rendered using owned layout primitives and token values, with zero inline CSS style attributes

#### Scenario: Tournaments matrix provides operational status overview
- **WHEN** an operator views the analytics screen for an organization with active or concluded tournaments
- **THEN** a tabular overview lists each tournament with its lifecycle status and operational progress

### Requirement: Dashboard offers an explicit tournament creation action
The organization dashboard and tournaments view SHALL render a prominent, accessible primary action button
allowing authorized operators to navigate directly to the tournament setup wizard.

#### Scenario: Primary create tournament button is visible in tournament section
- **WHEN** an organizer with tournament creation capabilities views the dashboard or tournaments list
- **THEN** the tournament section renders a primary action button labeled "Create tournament" (localized) linking to `/control/<organization>/tournaments/new`

#### Scenario: Activating the create tournament button navigates client-side
- **WHEN** an organizer clicks the "Create tournament" button
- **THEN** the control panel initiates client-side navigation to the tournament creation wizard at `/control/<organization>/tournaments/new` without full page reload

#### Scenario: Operators lacking tournament management permissions do not see the creation action
- **WHEN** a user whose role lacks tournament management capabilities views the dashboard
- **THEN** the tournament creation action button is omitted or hidden

### Requirement: Organization preferences card hierarchy and identification
The organization preferences screen SHALL present its functional sections in a priority sequence based on operational frequency and data importance: Organization Identity first, Storage Usage and unreferenced media second, Statistics Rebuild third, and Personal Access Tokens at the end. When rendered for organization preferences, the screen title SHALL identify the page as "Organización" (or localized equivalent) rather than personal preferences.

#### Scenario: Sections appear in frequency-based priority sequence
- **WHEN** an authenticated operator navigates to organization preferences
- **THEN** the Identity card renders first, followed by Storage Usage, Statistics Rebuild, and Personal Access Tokens at the bottom of the page

#### Scenario: Organization scope heading names organization
- **WHEN** viewing the organization properties screen
- **THEN** the primary page heading displays "Organización" (or the localized equivalent in the active language)

### Requirement: Matches today counts kick-offs on the organization's calendar day

The dashboard SHALL count each tournament's published matches whose scheduled time falls on today's date in the organization's time zone, SHALL show each count on its tournament card and their total as a summary tile, and SHALL show neither while the schedule cannot be read.

#### Scenario: The organization's zone decides the day

- **WHEN** an organization in Buenos Aires has a match scheduled at 23:30 local time
- **THEN** the dashboard counts it as today's match, although that time is already tomorrow in UTC

#### Scenario: A draft placement is not a scheduled match

- **WHEN** a match has a placement today that has not been published
- **THEN** the dashboard does not count it

#### Scenario: An unreadable schedule shows no count, not a zero

- **WHEN** the schedule cannot be read, or the signed-in role may not read it
- **THEN** no tournament card shows a matches-today fact and the dashboard shows no matches-today tile

### Requirement: Analytics exports the whole tournament overview

The analytics header SHALL offer an export that downloads one CSV row for every tournament in the overview, not only the rows of the visible page, with the columns the table shows.

#### Scenario: The export covers every page

- **WHEN** the overview spans two pages and an operator exports it
- **THEN** the file holds a row for every tournament on both pages

### Requirement: The organization screen offers every setting the API updates

The organization screen SHALL offer the organization's name, emblem, primary language and time zone, and SHALL save the changed ones together through its unsaved-changes bar.

#### Scenario: The time zone is changed

- **WHEN** an administrator changes the time zone and saves
- **THEN** the organization's schedules, kick-off times and matches-today count use the new zone

### Requirement: An unreferenced file is identified before it is deleted

The storage section SHALL title its list of unreferenced files, SHALL show each file's type, size and date, and SHALL ask for confirmation before deleting one.

#### Scenario: Deleting an unreferenced file

- **WHEN** an administrator activates Delete on an unreferenced file
- **THEN** a confirmation names the file's type, size and date, and nothing is deleted until it is accepted

### Requirement: The organization screen offers only what a role may use

The organization screen SHALL withhold each section its signed-in role may not use and say which role can.

#### Scenario: A role without settings authority

- **WHEN** a role that cannot update organization settings opens the screen
- **THEN** the identity form is not offered as editable, and the screen names the role that can edit it

### Requirement: The personal preferences screen is its own page

The personal preferences screen SHALL offer the theme control and personal access tokens, and SHALL NOT offer or read the organization's name, emblem, storage or statistics rebuild.

#### Scenario: Opening personal preferences

- **WHEN** a member opens the personal preferences screen
- **THEN** it shows the theme control and the personal access tokens, and no organization identity, storage or statistics section

### Requirement: The theme control belongs to the personal screen

The organization screen SHALL NOT offer the theme control; the personal preferences screen SHALL offer it under a heading, at a width that fits its values.

#### Scenario: The organization screen opens

- **WHEN** the organization screen opens
- **THEN** its first section is Identity and no theme control is on the page

### Requirement: Dark-mode control navigation preserves One Signal Rule restraint and prevents card CTA wrapping
In dark theme, the active sidebar navigation item in `ControlShell` SHALL use the cyan-well surface (`--cl-surface-raised`) with a left Signal Cyan rail and cyan text rather than a full-saturation solid cyan rectangle, reserving solid `#00D4FF` fills for primary actions. Tournament card footer buttons (`ABRIR TORNEO`) SHALL stay single-line (`white-space: nowrap`) at desktop widths, and the tournament search input placeholder SHALL fit without truncation.

#### Scenario: Dashboard dark mode keeps primary CTA hierarchy distinct and single-line
- **WHEN** `DashboardPage` renders in dark mode at `1440×900` in `locale=es`
- **THEN** the active `PANEL` nav item uses `--cl-surface-raised` (not solid `#00D4FF`), `ABRIR TORNEO` matches sibling button height on a single line, and the search input placeholder is not clipped
