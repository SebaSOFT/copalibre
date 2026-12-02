# registration-review Specification

## Purpose
Lets organizers review, approve, deny, and check in tournament registrations individually or in
bulk, and locks eligibility edits once check-in closes.

## Requirements

### Requirement: Registrations are filterable by status
The registration review screen SHALL let an organizer filter the registrations table by status
(All, Pending, Accepted, Refused).

#### Scenario: Filtering to pending registrations
- **WHEN** an organizer selects the "Pending" filter
- **THEN** only registrations with pending status are shown in the table

### Requirement: Bulk approve/deny applies to selected registrations only
Selecting multiple registrations via row checkboxes and choosing a bulk action SHALL apply that
action only to the selected rows, and SHALL produce one audit entry per affected registration.

#### Scenario: Bulk approve affects only selected rows
- **WHEN** an organizer selects 3 of 10 pending registrations and clicks "Approve"
- **THEN** exactly those 3 registrations become accepted, and the other 7 remain unchanged

#### Scenario: Bulk action is individually audited
- **WHEN** a bulk approve action affects 3 registrations
- **THEN** 3 separate audit entries are recorded, each with the acting organizer, timestamp, and affected registration

### Requirement: Registration detail is available without leaving the list
Expanding a registration row SHALL reveal contact information, team and team-membership detail, and
prior experience without navigating to a separate page. It SHALL NOT present team membership as a
roster, because a roster belongs to one specific match.

#### Scenario: Expanding a row reveals detail
- **WHEN** an organizer expands a registration row
- **THEN** contact email, team-membership detail, and available message/revoke actions are shown inline

### Requirement: Eligibility is locked after check-in closes
Once an entrant has checked in and the tournament's check-in window has closed, the registration
review screen SHALL block further team-membership and eligibility edits for that entrant. This does
not select or alter a match roster.

#### Scenario: Team-membership edit blocked after check-in closes
- **WHEN** an entrant is checked in and the check-in window has closed
- **THEN** attempting to edit that entrant's team membership is rejected with an explanation that eligibility is locked

#### Scenario: Team-membership edit allowed before check-in closes
- **WHEN** the check-in window is still open
- **THEN** an organizer can still edit that entrant's team membership

### Requirement: Registration list is scoped to its tournament
The registration review screen SHALL only display registrations belonging to the tournament being
reviewed.

#### Scenario: Cross-tournament isolation
- **WHEN** an organizer opens registration review for tournament A
- **THEN** no registration belonging to tournament B appears in the list

### Requirement: A team-membership edit reconciles membership to the submitted set
Submitting a team-membership edit for a `team`-kind entrant SHALL reconcile that team's persistent
membership to exactly the submitted set of people: a person named who does not already hold
membership SHALL be added, a person who currently holds membership but is not named SHALL be
removed, and a person named who already holds membership SHALL be left unchanged. Each addition and
each removal SHALL be recorded as its own audited fact, carrying the prior and resulting state.

#### Scenario: Adding and removing in one edit
- **WHEN** a team currently has three members and an organizer submits a set naming two of them plus
  one new person
- **THEN** the new person is added, the member left out is removed, and the two named members already
  present are untouched

#### Scenario: An empty set clears the team's membership
- **WHEN** an organizer submits an empty set for a team with existing members
- **THEN** every current member is removed and none remain

#### Scenario: Re-submitting the current set changes nothing
- **WHEN** an organizer submits exactly the team's current membership
- **THEN** no addition or removal is recorded

### Requirement: A team-membership edit applies only to a team entrant
A team-membership edit submitted against a `person`-kind entrant SHALL be refused; individual
entrants have no team membership to reconcile.

#### Scenario: Refused against an individual entrant
- **WHEN** a team-membership edit is submitted for an entrant registered as a person, not a team
- **THEN** the request is refused with an explanation, and no membership is written

### Requirement: A team-membership edit names a real person in the organization
A team-membership edit naming a person id that does not resolve to a person in the tournament's
organization SHALL be refused before any membership is written.

#### Scenario: Refused for an unknown person id
- **WHEN** the submitted set names a person id that is not a registered person in this organization
- **THEN** the request is refused, and none of the edit's other additions or removals are applied

### Requirement: A successful team-membership edit reports the resulting membership
The response to a successful team-membership edit SHALL include the team's resulting membership —
each member's identity and display name — so the submitting console can show what was actually
recorded without a separate read.

#### Scenario: Response reflects the edit that was just applied
- **WHEN** a team-membership edit adds one person and removes another
- **THEN** the response's membership list includes the added person, excludes the removed one, and
  includes everyone else who was already a member

### Requirement: Entrants needing an abbreviation are visible and resolvable

For a tournament with at least one entrant that has no resolved abbreviation, control-web SHALL show a
list of those entrants, and SHALL let an officer set each one's abbreviation directly, rejecting a
value already taken by another entrant in the same tournament with an inline error rather than a
generic failure.

#### Scenario: No entrant needs an abbreviation
- **WHEN** an officer opens the entrants-needing-abbreviation screen for a tournament where every
  entrant already has one (supplied or derived)
- **THEN** the screen shows an empty state, not an error

#### Scenario: An entrant collided on derivation is listed
- **WHEN** an entrant registered with no abbreviation because its derived candidate was already taken
  in the tournament
- **THEN** that entrant appears on the list until an officer sets one

#### Scenario: Setting a colliding value is rejected inline
- **WHEN** an officer attempts to set an entrant's abbreviation to a value another entrant in the same
  tournament already has
- **THEN** the screen shows the collision inline, naming the conflicting value, and the entrant remains
  on the list

#### Scenario: A successfully set abbreviation removes the entrant from the list
- **WHEN** an officer sets a free, valid abbreviation for a listed entrant
- **THEN** that entrant no longer appears on the list on the next read

### Requirement: A person or team can be registered directly, without a CSV file
The registration-review screen SHALL let an operator register a single new person or team as an
entrant of the tournament, through the same registration path CSV import already uses, without
constructing a file for a single row.

The direct-add action SHALL apply the same alias suggestion, validation and duplicate-recognition rules
CSV import already applies, so a person or team added directly and one later named in an imported file
resolve to the same record rather than producing a duplicate.

#### Scenario: An operator registers a walk-up entrant
- **WHEN** an operator on the registration-review screen adds a new person, naming a display name and
  optionally an alias
- **THEN** the person is registered and appears as a pending or accepted entrant of the tournament,
  through the same path a CSV row would have taken

#### Scenario: A directly added participant is recognized by a later import
- **WHEN** a person added directly is later named again in a CSV file imported into the same
  tournament, matching on natural key or alias
- **THEN** the import recognizes the existing person rather than creating a duplicate

#### Scenario: Direct add validates identically to CSV import
- **WHEN** an operator attempts to register a team whose name produces an alias already claimed by a
  different team in the organization
- **THEN** the attempt is refused on the same terms a colliding CSV row would be

### Requirement: A registered person's or team's identity fields can be edited
The registration-review screen SHALL let an operator edit a registered person's or team's own identity
fields — display name and alias — without withdrawing and re-registering them.

#### Scenario: A misspelled team name is corrected
- **WHEN** an operator edits a registered team's name to correct a misspelling
- **THEN** the team's name is updated and its existing entrant registration, roster and history remain
  attached to the same team

#### Scenario: An edit cannot claim an alias already held
- **WHEN** an operator edits a person's alias to one already claimed by a different person in the
  organization
- **THEN** the edit is refused, naming the collision

### Requirement: A participant identity link can be removed
An admin SHALL be able to remove the identity link binding a participant (person) record to a login
identity, whether that link was created by pre-link or by the participant's own first login. Removal
SHALL be audited with the link's prior state (the linked principal), and SHALL NOT delete the person
record, their registrations, or their roster history.

#### Scenario: Admin unlinks a person linked to the wrong email
- **WHEN** an admin removes the identity link for a person who was pre-linked to the wrong recipient
  email
- **THEN** the person no longer resolves to that login identity, and an audit entry records the removal
  with the link's prior principal

#### Scenario: Unlinking does not affect the person's participation record
- **WHEN** an admin removes a person's identity link
- **THEN** that person's existing registrations, team memberships, and statistics are unchanged

#### Scenario: A person with no identity link cannot be unlinked
- **WHEN** an admin attempts to remove an identity link for a person who has none
- **THEN** the request is refused with an explanation, and no audit entry for a removal is recorded

### Requirement: A person can be re-linked after being unlinked
Removing a participant identity link SHALL leave the person linkable again, through the same pre-link
action, without residue from the removed link.

#### Scenario: Re-link after correcting a mistaken email
- **WHEN** an admin unlinks a person from an incorrect email and then pre-links them to the correct one
- **THEN** the person resolves to the new login identity, and the mistaken link is not restored by any
  later action

### Requirement: A person or team record with no entrant registration can be removed
An admin SHALL be able to remove a `persons` or `teams` record that has never been registered as an
entrant in any tournament, never rostered as a player, carries no participant identity link, and (for a
person) has never submitted a participant report. Removal SHALL be audited with the record's prior state.

#### Scenario: Remove a person added by mistake
- **WHEN** an admin removes a person record that has no entrant registration, roster membership, identity
  link, or report
- **THEN** the record is deleted, and an audit entry records the removal with the person's prior state

#### Scenario: Remove a team added by mistake
- **WHEN** an admin removes a team record that has no entrant registration or roster membership
- **THEN** the record is deleted, and an audit entry records the removal with the team's prior state

#### Scenario: A person registered as an entrant cannot be removed
- **WHEN** an admin attempts to remove a person who is registered as an entrant in any tournament
- **THEN** the request is refused, naming the entrant registration as the reason, and no record is
  deleted

#### Scenario: A person or team rostered on a team cannot be removed
- **WHEN** an admin attempts to remove a person who is a player on any team, or a team that has any
  player on its roster
- **THEN** the request is refused, naming the roster membership as the reason, and no record is deleted

#### Scenario: A person with an identity link cannot be removed
- **WHEN** an admin attempts to remove a person who has a participant identity link
- **THEN** the request is refused, naming the identity link as the reason, directing the admin to unlink
  first, and no record is deleted

#### Scenario: A person who has submitted a report cannot be removed
- **WHEN** an admin attempts to remove a person who has submitted a participant report
- **THEN** the request is refused, naming the report as the reason, and no record is deleted

### Requirement: Team member role selection UI
The roster editing interface SHALL provide a role selector allowing operators to assign player, substitute, coach, or staff roles to team members.

#### Scenario: Assigning a coach role to a team member
- **WHEN** an operator selects "Coach" from the role dropdown for an enrolled person in a club roster
- **THEN** the selection SHALL be saved and visually badged as Coach in the roster view

### Requirement: Entrant abbreviation review section is conditionally displayed
The entrant abbreviation review section SHALL only render when there is at least one entrant in the tournament requiring abbreviation resolution. When zero entrants require an abbreviation, the section SHALL render nothing (`null`).

#### Scenario: No entrants need abbreviation
- **WHEN** all entrants have valid unique abbreviations
- **THEN** no abbreviation review card or alert is rendered on the registration review screen

#### Scenario: Entrants need abbreviation
- **WHEN** one or more entrants lack a unique abbreviation due to collisions
- **THEN** the abbreviation review section renders within the template's listing region with explicit resolve actions

### Requirement: Registration review follows the screen header hierarchy
The registration review screen SHALL maintain the tournament title and breadcrumbs as the top visual header, keeping bulk actions, status filters, and secondary workflows (such as CSV participant imports) enclosed within the template layout structure below the primary title.

#### Scenario: Header crowns the registration review screen
- **WHEN** an operator accesses the registration review screen
- **THEN** the tournament breadcrumb and `<h1>` title appear at the top of the viewport ahead of any tables, toolbars, or modal triggers

### Requirement: Registration statuses render as semantic badges and disabled destructive actions remain legible
`RegistrationReviewTemplate` SHALL render `pending`, `approved`, and `rejected` statuses using the owned badge primitive (distinct semantic tone paired with text label per the Never-Colour-Alone rule), and disabled `RECHAZAR` controls SHALL maintain readable foreground/background contrast in dark mode.

#### Scenario: Registration list displays semantic status badges
- **WHEN** `RegistrationReviewPage` renders pending and accepted registrations in dark mode
- **THEN** each row's status cell renders an owned status badge component with tone-specific visual cue and localized text label
