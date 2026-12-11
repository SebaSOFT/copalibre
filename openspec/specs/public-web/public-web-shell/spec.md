# public-web-shell Specification

## Purpose
Delivers CopaLibre's anonymous, spectator-facing tournament pages as a fast, cacheable, mostly-static
site that stays usable without JavaScript and is indexable only on its intended public routes.

## Requirements

### Requirement: Organization-scoped tournament overview page

The public site SHALL serve a tournament overview page at
`/{organization}/tournaments/{tournament}`, matching the B1 reference layout, rendered per request
from current backend state so that any published tournament reachable through the public-read API is
reachable without a site rebuild. The page and its child match and stage pages SHALL adhere strictly
to the "Broadcast Command Precision" token design system, and the accessible skip link SHALL be
visually hidden until focused.

#### Scenario: Visiting a published tournament's overview
- **WHEN** an anonymous visitor requests `/{organization}/tournaments/{tournament}` for a published tournament
- **THEN** the page renders the tournament's name, discipline, format, standings preview, and a rules download link

#### Scenario: Unpublished tournament is not exposed
- **WHEN** an anonymous visitor requests the overview page for a tournament the organizer has not published
- **THEN** the public site returns a not-found response and exposes no operational data about it

#### Scenario: A newly created tournament is reachable without a rebuild
- **WHEN** an organizer publishes a new tournament after the public site was last built
- **AND** an anonymous visitor requests that tournament's overview page
- **THEN** the page renders that tournament's real data, not a 404 and not another tournament's data

#### Scenario: An unknown organization or tournament alias 404s
- **WHEN** an anonymous visitor requests `/{organization}/tournaments/{tournament}` for an alias pair
  that does not exist
- **THEN** the public site returns a not-found response

#### Scenario: Match and ticker surfaces render with design token classes and no raw bullets
- **WHEN** an anonymous visitor visits the tournament overview or match pages
- **THEN** matches render as styled cards without browser bullet points, and tables render with tabular figures and border styling.

#### Scenario: Accessible skip link is visually hidden until focused
- **WHEN** a sighted visitor views any public page
- **THEN** the skip-to-content link is visually hidden off-screen until keyboard focus navigates to it.

#### Scenario: What the overview shows

- **WHEN** a spectator opens a tournament overview
- **THEN** it shows tournament identity, schedule and format facts, a standings preview, and rules
  access

#### Scenario: Design-system classes, not raw lists

- **WHEN** match lists, tickers and standings render
- **THEN** they use `.cl-card`, `.cl-match-card` and `.cl-data-table` rather than unstyled HTML
  lists

### Requirement: Public pages function without JavaScript
Core public content (tournament identity, schedule, standings, rules) SHALL be present in the
server-rendered HTML and readable with JavaScript disabled; JavaScript SHALL only add live
enhancement (e.g. the score ticker, live standings refresh). Where a standings table's rows are counted
in a unit a spectator cannot see from the numbers alone — a stage whose crosses are series — the unit
SHALL be part of that server-rendered content, on the same terms as the table it qualifies.

#### Scenario: No-JS baseline
- **WHEN** the tournament overview page is requested with JavaScript execution disabled
- **THEN** tournament identity, schedule facts, and the standings preview table are still present in the rendered HTML

#### Scenario: A series stage's standings say what they are counting, with no JavaScript
- **WHEN** the overview page for a tournament whose stage declares a series is requested with
  JavaScript execution disabled
- **THEN** the standings preview names whether a row counts one result per series or one per played
  match, in the server-rendered HTML

#### Scenario: A tournament of single matches is unchanged
- **WHEN** the overview page for a tournament declaring no series is requested
- **THEN** the standings preview carries no unit statement, and the rendered HTML is unchanged from
  before accounting grain existed

### Requirement: Sitemap includes only public canonical routes
The site SHALL generate `sitemap.xml` from public canonical routes only, excluding `/control/**`,
`/tv/**`, and `/events/**`.

#### Scenario: Control and TV routes absent from sitemap
- **WHEN** `sitemap.xml` is generated
- **THEN** it contains no `/control/` or `/tv/` prefixed URL

### Requirement: Control and TV surfaces are non-indexable
`robots.txt` SHALL disallow `/control/**` and `/tv/**`, and pages under those prefixes SHALL carry a
`noindex` directive as a second layer of defense.

#### Scenario: robots.txt disallows control routes
- **WHEN** `robots.txt` is fetched
- **THEN** it contains a `Disallow: /control/` rule

### Requirement: Alias rename preserves inbound links
Renaming an organization or tournament alias SHALL cause the previous scoped path to 301-redirect to
the new canonical scoped path, and a redirect SHALL never resolve into a different organization's
route even if the old alias string collides.

#### Scenario: Old tournament URL redirects after rename
- **WHEN** a tournament's alias is changed from `spring-cup-2026` to `spring-cup-26`
- **AND** a visitor requests the old path `/{organization}/tournaments/spring-cup-2026`
- **THEN** the response is a 301 redirect to `/{organization}/tournaments/spring-cup-26`

#### Scenario: Redirect does not leak across organizations
- **WHEN** organization A previously used alias `spring-cup-2026` and later renamed it
- **AND** organization B independently registers a tournament with alias `spring-cup-2026`
- **THEN** requests to `/{organization-A}/tournaments/spring-cup-2026` redirect only within organization A's scope, never to organization B's tournament

### Requirement: Public routes carry a locale prefix, primary locale excepted

Every public canonical route, the home page included, SHALL be available under a `/{locale}/` prefix
in each supported language with populated content, except English, which SHALL remain unprefixed.
Interface chrome SHALL render in the variant's language; organizer-entered content is never
translated. A route rendered per request SHALL resolve its locale on every request. Switching
languages SHALL replace the locale prefix without duplicated or nested segments.

#### Scenario: English is served unprefixed
- **WHEN** an anonymous visitor requests `/{organization}/tournaments/{tournament}`
- **THEN** the page renders with English interface chrome and no locale prefix in the URL

#### Scenario: A non-primary locale is served under its prefix
- **WHEN** an anonymous visitor requests `/es/{organization}/tournaments/{tournament}` for a tournament that also has an English variant
- **THEN** the page renders the same tournament's data with Spanish interface chrome, and organizer-entered names render identically to the English variant

#### Scenario: The document language attribute matches the served locale
- **WHEN** any public page is requested
- **THEN** its `<html lang>` attribute matches the locale actually served, never a value hardcoded independent of the requested variant

#### Scenario: Non-primary locale home page is served under its prefix
- **WHEN** an anonymous visitor requests `/{locale}` for any supported non-primary locale (e.g. `/es`, `/fr`)
- **THEN** the public site serves the localized home landing page in that locale, and does not treat the locale code as an organization alias

#### Scenario: Switching language replaces locale prefix without segment duplication
- **WHEN** a visitor on a localized route (e.g. `/es/org/tournaments/t1`) selects another language (e.g. French or English)
- **THEN** the target URL cleanly swaps the prefix (e.g. `/fr/org/tournaments/t1` or `/org/tournaments/t1`), never producing duplicated segments like `/es/es/...`

#### Scenario: What chrome and content are

- **WHEN** a localized page renders
- **THEN** navigation, footer, section headings and status labels follow the locale, while
  tournament, participant and organization names stay as entered

#### Scenario: The localized home page

- **WHEN** a visitor opens `/{locale}`
- **THEN** the localized home landing page is served

#### Scenario: Any alias in any locale

- **WHEN** a newly published tournament is visited under a locale prefix
- **THEN** the page is served without being limited to a pre-generated set of locale and alias
  combinations

### Requirement: Sitemap advertises every locale variant of a public route

`sitemap.xml` SHALL include an entry for each locale variant of each public canonical route it
advertises, not only the primary-locale entry.

#### Scenario: A route with two locale variants produces two sitemap entries

- **WHEN** `sitemap.xml` is generated for a public route that has both English and Spanish variants
- **THEN** it contains a `<url>` entry for the unprefixed English path and a separate entry for the
  `/es/`-prefixed path

### Requirement: Public-web chrome is available in all eight supported interface languages

The public-web message catalog SHALL have populated content for every language in the
platform's supported-language contract (English, Spanish, French, Portuguese, Italian, German,
Russian, Mandarin Chinese), not just English and Spanish, with a reachable locale-prefixed static
variant of every public page for each.

#### Scenario: Every supported language has a reachable public-page variant

- **WHEN** the public-web site is built
- **THEN** each of the eight supported languages' variant of every public page builds successfully and
  is reachable — English unprefixed, the other seven under their `/{locale}/` prefix

#### Scenario: Every catalog carries the same key set as the English source

- **WHEN** the public-web message catalogs are inspected
- **THEN** each of the seven non-English catalogs has exactly the same set of message IDs as
  `public-messages.en.ts`, with no empty translation values

### Requirement: Public web surfaces render discipline-tailored table layouts

Public spectator pages SHALL render standings and leaderboards according to the tournament's effective table layout definitions. Each sortable column header's control SHALL expose an accessible name that matches the text visually presented for it — a short column label displayed on screen SHALL NOT be exposed to assistive technology under a different, longer label.

#### Scenario: Public spectator views stage standings
- **WHEN** a public visitor opens a tournament's standings page
- **THEN** the table displays the discipline's declared columns and pre-sorted ranking order, server-rendered from the effective table layout without client-side column filtering

#### Scenario: A column header's accessible name matches its visible label
- **WHEN** a table layout declares both a long header and a short header for a column, and the short header is what renders on screen
- **THEN** the column header control's accessible name is that same short header, not the long one — a screen reader announces what a sighted visitor reads

### Requirement: Per-match public report page

The public site SHALL serve a per-match report page at
`/{organization}/tournaments/{tournament}/stages/{stageNumber}/matches/{matchNumber}`, keyed by the
stage number and a stage-unique 1-based ordinal that no two fixtures of the stage share, rendered
per request from current backend state so that it is reachable without a site rebuild.

#### Scenario: Visiting a finished match's report
- **WHEN** an anonymous visitor requests the report page for a finalized match
- **THEN** the page renders the match header with final score, the officials who were assigned, both
  sides' recorded rosters, and every recorded event in order

#### Scenario: Visiting an upcoming match's report
- **WHEN** an anonymous visitor requests the report page for a scheduled match that has not started
- **THEN** the page renders the header with scheduled date/time and venue and any assigned officials,
  lists each known team side's registered squad, labelled as such, where no match-day roster is
  recorded yet, and shows the event timeline section as not yet available, rather than 404ing or
  omitting the sections from the page entirely

#### Scenario: An unknown stage or match number 404s
- **WHEN** an anonymous visitor requests a stage number or stage-scoped match number that does not
  exist for the given organization/tournament alias pair
- **THEN** the public site returns a not-found response

#### Scenario: An unpublished tournament's match report is not exposed
- **WHEN** an anonymous visitor requests a match report for a tournament the organizer has not
  published
- **THEN** the public site returns a not-found response, matching the existing overview page's
  unpublished-tournament behavior

#### Scenario: A stage with more than one non-series fixture resolves the requested match, not an arbitrary one
- **WHEN** an anonymous visitor requests the report page for one specific match in a stage that has more
  than one fixture carrying the same per-fixture game index (true of every stage where not every
  fixture is a multi-game series — the common case)
- **THEN** the page renders that specific match's own data, never another fixture's data substituted
  for it

#### Scenario: What the report shows

- **WHEN** a spectator opens a match report
- **THEN** it shows the match header (competition, stage and round identity, both entrants with their
  crests when their clubs have one, current score, status, and scheduled date, time and venue when
  scheduled), the assigned officials, each side's roster as recorded or its registered squad before
  one is recorded, and the full event timeline in match order

### Requirement: Officials assigned to a fixture are shown on its match report

The match report page SHALL show every official assigned to that match through its published schedule
assignment, each with their declared role, for a match already played or still upcoming. Officials belong
to the match, so a match played alongside another in the same slot SHALL report only its own.

#### Scenario: An upcoming match's assigned officials are visible before kickoff
- **WHEN** a match has a published assignment naming two officials with roles `referee` and
  `table-official`
- **THEN** the match report for that (not-yet-played) match lists both officials with their roles

#### Scenario: A finished match still shows who officiated it
- **WHEN** a match has been finalized and its assignment named officials
- **THEN** the match report continues to show those officials, unaffected by the match's completed status

#### Scenario: An unpublished schedule shows no officials, distinguishably from none assigned
- **WHEN** a match's assignment exists but has not been published
- **THEN** the match report shows the schedule as not yet published, rather than presenting an empty
  officials list indistinguishably from a published assignment with none assigned

#### Scenario: Two matches sharing a slot report their own officials
- **WHEN** two matches are played in the same slot of one venue, each with its own referee
- **THEN** each match report lists that match's referee only

### Requirement: The event timeline renders labels from the bound discipline descriptor

The match report's event timeline SHALL label each recorded event using the tournament's bound
`DisciplineDescriptor`'s own `EventDefinition.label`, and SHALL group a workflow-linked foul and its
outcome event as one visual unit when the discipline declares that relationship, rendering every other
event individually.

#### Scenario: A goal event is labeled from the discipline descriptor
- **WHEN** the event timeline includes a recorded `goal` event for a discipline that declares
  `label: 'Goal'` on that event definition
- **THEN** the timeline entry displays "Goal", not the raw definition code

#### Scenario: A foul and its declared outcome render as one unit
- **WHEN** the event timeline includes a foul event whose definition declares a `workflow` naming a
  subsequently recorded outcome event as one of its options, and that outcome event is present in the
  same match's log
- **THEN** the two events render together as one visual unit rather than two unrelated timeline entries

#### Scenario: An event with no declared workflow renders individually
- **WHEN** the event timeline includes an event whose definition declares no `workflow`
- **THEN** it renders as its own, independent timeline entry

### Requirement: A public, tournament-wide table route serves any declared table layout across every stage

The public site SHALL serve a tournament-wide table projection for any layout the tournament's
discipline declares, at a public route requiring no admin authentication, mirroring the existing public
stage-scoped table route's reachability guarantee (no site rebuild required, published tournaments
only).

#### Scenario: A public visitor views a tournament-wide leaderboard
- **WHEN** an anonymous visitor requests the public tournament-wide table route for a layout code the
  tournament's discipline declares (e.g. a top-scorers leaderboard)
- **THEN** the response carries every row across every stage of the tournament, in the layout's declared
  columns and default sort, identical in shape to the equivalent admin-only route's response

#### Scenario: An unknown layout code 404s
- **WHEN** an anonymous visitor requests the tournament-wide table route with a layout code the
  tournament's discipline does not declare
- **THEN** the public site returns a not-found response

#### Scenario: An unpublished tournament's tables are not exposed
- **WHEN** an anonymous visitor requests a tournament-wide table for a tournament the organizer has not
  published
- **THEN** the public site returns a not-found response

### Requirement: A table projection may be filtered to one club's entrants

Both the public tournament-wide table route and the existing public stage-scoped table route SHALL
accept an optional `club` query parameter naming a club alias, and the legacy `clubId` parameter;
when either is present, the response SHALL include only rows for entrants resolved to that club,
and SHALL NOT alter the layout's declared columns, sort order, or ranking computation. `club` SHALL
win when both are given.

#### Scenario: Filtering a leaderboard to one club
- **WHEN** a table projection is requested with `club` naming a club fielding three of the
  tournament's registered entrants
- **THEN** the response's rows are limited to those three entrants' players, ranked exactly as they
  would be within the unfiltered table (rank numbers reflect standing in the full table, not
  renumbered within the filtered subset)

#### Scenario: An absent clubId returns every entrant
- **WHEN** a table projection is requested with neither `club` nor `clubId`
- **THEN** the response is unchanged from this route's behavior before the parameter existed

#### Scenario: A clubId matching no entrant returns an empty row set, not an error
- **WHEN** a table projection is requested with a `club` or `clubId` that fields no entrant in this
  tournament
- **THEN** the response carries the layout's columns and an empty `rows` array, rather than a 404 or
  other error

#### Scenario: The legacy identifier still filters
- **WHEN** a client that predates the alias parameter requests a table with `clubId`
- **THEN** the response is filtered to that club exactly as before

### Requirement: Public player profile popup

The public site SHALL serve a per-person competition profile, reachable wherever a player's name is
rendered, with the photo or placeholder in the standard 4:5 framed image. Within the current
published tournament it SHALL expose every effective person-granularity player-ranking layout
through a labeled selector, kept as a query parameter, defaulting to the first such layout, and
showing the player's total and match-by-match tables in the layout's localized labels, values and
zero-value rules.

#### Scenario: Visiting a player's public profile
- **WHEN** an anonymous visitor opens a player's name on a public page
- **THEN** the profile shows the player's display name, nationality flag if set, photo or placeholder
  inside the standard framed presentation, computed age if a birth date is set, their competition
  history, and their career statistic totals

#### Scenario: A player views statistics for the current tournament
- **WHEN** a spectator opens a player profile from a published tournament ranking, for the
  tournament's installed discipline
- **THEN** the tournament-total table shows the same declared columns, values, and presentation
  rules as that discipline's ranking, and the match-by-match table shows a row per finalized match
  with only the layout's collector-kind columns

#### Scenario: A profile selects another declared player layout
- **WHEN** a tournament declares more than one person-granularity player-ranking layout and a
  spectator changes the profile's selected layout
- **THEN** the URL identifies that layout and the profile renders its declared columns without
  combining values from another layout

#### Scenario: A player with no current-tournament roster record has no inferred match rows
- **WHEN** a player profile belongs to the organization but the person has no recorded roster
  appearance in the current tournament
- **THEN** the profile shows the existing identity and career sections with an empty
  tournament-statistics state and does not infer zero-valued match rows

#### Scenario: A player with no career statistics still has a valid profile
- **WHEN** a player's discipline declares no organization-granularity collector, or the player has none
  accumulated yet
- **THEN** the profile renders with an empty career-statistics section rather than an error

#### Scenario: Career totals are grouped by discipline
- **WHEN** a player has competed in tournaments under two different disciplines within the same
  organization
- **THEN** each discipline's career totals are shown separately, never combined into one number

#### Scenario: An unknown person 404s
- **WHEN** an anonymous visitor requests a profile for a person id that does not exist, or that
  belongs to a different organization than the requested public path
- **THEN** the public site returns a not-found response

#### Scenario: What the profile shows

- **WHEN** a spectator opens a player's profile
- **THEN** it shows display name, nationality flag, photo or placeholder, computed age when set,
  competition history (every tournament and team within the person's organization), and career
  statistic totals across tournaments, per discipline

#### Scenario: The two tables

- **WHEN** a layout is selected
- **THEN** the total table shows every declared column, including composite and computed ones, and
  the match table shows only collector columns for finalized matches where the player is on a
  recorded roster, ordered by stage and match number, because composite and computed columns depend
  on more than one match

#### Scenario: A ranking opens its own layout

- **WHEN** a spectator follows a player link from a ranking
- **THEN** the profile opens with that ranking's layout selected, when it exists

### Requirement: Organization-scoped tournament listing page

The public site SHALL serve an organization page at `/{organization}`, reachable without knowing a
tournament alias and rendered per request, with a Live section before a Featured section, every
published tournament and the club grid. Every emblem or placeholder SHALL render in the standard 4:5
framed image. Reserved system prefixes SHALL NOT be treated as organization aliases, and the former
path `/{organization}/tournaments` SHALL NOT be served.

#### Scenario: Visiting an organization's tournament listing
- **WHEN** an anonymous visitor requests `/{organization}`
- **THEN** the page shows the organization's name and emblem, inside the standard framed presentation,
  and lists every published tournament for that organization, with name, discipline, status, and
  season/dates for each

#### Scenario: An unpublished tournament is not listed
- **WHEN** an organization has both published and unpublished tournaments
- **THEN** the listing includes only the published ones

#### Scenario: An unknown organization 404s
- **WHEN** an anonymous visitor requests the page for an organization alias that does not exist
- **THEN** the public site returns a not-found response

#### Scenario: The former listing path is no longer served
- **WHEN** an anonymous visitor requests `/{organization}/tournaments`
- **THEN** the public site returns a not-found response

#### Scenario: The Live section lists every currently-live tournament
- **WHEN** an organization has more than one tournament with status `live`
- **THEN** the Live section lists all of them, and it renders before the Featured section

#### Scenario: The Featured section prefers organizer-flagged tournaments
- **WHEN** an organization has at least one tournament with `featured: true`
- **THEN** the Featured section shows the flagged tournament(s), most-recently-flagged first when more
  than one, rather than the automatic live-or-most-recent computation

#### Scenario: The featured block names the live tournament
- **WHEN** an organization has no tournament flagged `featured` and has a tournament whose status is
  `live`
- **THEN** the Featured section names that tournament

#### Scenario: The featured block falls back to the most recent tournament
- **WHEN** an organization has no tournament flagged `featured` and no live tournament
- **THEN** the Featured section names its most recent tournament by date

#### Scenario: An organization with no tournaments shows no featured block
- **WHEN** an organization has no published tournaments
- **THEN** no Live or Featured section is rendered, and the listing is empty rather than an error

#### Scenario: The club grid shows the organization's clubs
- **WHEN** an organization has registered clubs
- **THEN** the page shows each club with its name, abbreviation, and emblem inside the standard framed
  presentation, rendering a placeholder for a club with no emblem, inside the same presentation

#### Scenario: An organization with no emblem shows a placeholder
- **WHEN** an organization has no emblem
- **THEN** the header renders a placeholder, inside the standard framed presentation, rather than a
  broken image or an empty gap

#### Scenario: Reserved system route prefixes are not treated as organization aliases
- **WHEN** a request arrives for a top-level path matching a reserved system prefix (`organizations`, `objects`, `control`, `tv`, `events`, `api`, `docs`)
- **THEN** the organization-scoped route handler aborts without issuing backend organization queries or rendering an organization-not-found error page

#### Scenario: What the page shows

- **WHEN** a spectator opens an organization page
- **THEN** it shows the organization's name and emblem, a Live section of every currently-live
  tournament, a Featured section of organizer-flagged tournaments (or the live-or-most-recent
  fallback when none are flagged), every published tournament with name, discipline, status and
  season or dates, and a grid of the organization's clubs

#### Scenario: The reserved prefixes

- **WHEN** a request path starts with `organizations`, `objects`, `control`, `tv`, `events`, `api`
  or `docs`
- **THEN** it is not processed as a public organization listing

### Requirement: A finished tournament's listing card shows its winner and runner-up, per zone

A finished tournament's entry on the listing page SHALL show its champion and runner-up, one pair per
zone of its terminal phase — a single, unlabeled pair when the terminal phase has only the implicit
default zone, and one labeled pair per zone when it declares more than one. Winner/runner-up SHALL be
determined from the zone's own final match result (duel formats) or final standings (placement
formats), not a separately stored value.

#### Scenario: A single-zone tournament shows one winner pair
- **WHEN** a finished tournament's terminal phase has only the implicit default zone
- **THEN** the listing card shows exactly one champion and one runner-up, unlabeled

#### Scenario: A multi-zone terminal phase shows every zone's own winner
- **WHEN** a finished tournament's terminal phase declares two zones (e.g. "Copa Oro" and
  "Copa Plata")
- **THEN** the listing card shows two labeled champion/runner-up pairs, one per zone

#### Scenario: A duel-format zone's winner comes from its final match
- **WHEN** a zone's terminal round is a single-elimination final with a recorded result
- **THEN** the winning entrant is shown as champion and the losing entrant as runner-up

#### Scenario: A placement-format zone's winner comes from its final standings
- **WHEN** a zone's format is round-robin or league
- **THEN** the entrant ranked first in that zone's final standings is shown as champion and the entrant
  ranked second as runner-up

#### Scenario: An unfinished tournament shows no winner
- **WHEN** a tournament's status is not `finished`
- **THEN** its listing card shows no champion or runner-up, regardless of how far its terminal phase has
  progressed

### Requirement: A table projection's club filter is reachable from the page and addressable in the URL

The public table surfaces SHALL provide a control that applies the club filter. The control SHALL
offer every club fielding an entrant in the tournament, and SHALL carry the selected club in the page
URL as `club={clubAlias}`, never as an identifier. Where a club emblem is shown beside a row,
activating it SHALL apply that club's filter. Selecting all clubs SHALL clear the filter. A page URL
with the legacy `clubId` SHALL redirect to its `club` form.

#### Scenario: Filtering a leaderboard from the page
- **WHEN** a visitor selects a club on a public table view
- **THEN** the table shows only that club's rows, and the page URL carries `club=` with the club's
  alias

#### Scenario: Every club is offered
- **WHEN** a visitor opens the club filter of a tournament whose clubs include one whose alias was
  backfilled on upgrade
- **THEN** that club is offered like every other club

#### Scenario: A linked filtered table renders filtered
- **WHEN** a visitor opens a public table URL that names a club
- **THEN** the table renders filtered to that club without further interaction

#### Scenario: Activating a club emblem filters to that club
- **WHEN** a visitor activates a club emblem shown beside a table row
- **THEN** the table filters to that club

#### Scenario: Clearing the filter restores every entrant
- **WHEN** a visitor selects all clubs
- **THEN** the table shows every row, and the URL no longer names a club

#### Scenario: Rank numbers are whole-table ranks under a filter
- **WHEN** a table is filtered to one club
- **THEN** each row's rank number is its standing in the full table, not renumbered within the filtered
  subset

#### Scenario: A club with no entrants renders an empty state
- **WHEN** a visitor filters to a club fielding no entrant in this tournament
- **THEN** the page shows an explicit empty state rather than an error

#### Scenario: A legacy filtered link
- **WHEN** a visitor opens a table page with `clubId` naming a club
- **THEN** the site answers a permanent redirect to the same page with `club={clubAlias}` in place of
  `clubId`, keeping every other query parameter

#### Scenario: A legacy link to a club without an alias
- **WHEN** a legacy `clubId` link was shared while its club had no alias, and the upgrade has since
  backfilled one
- **THEN** the site answers a permanent redirect to the same page with `club={backfilledAlias}` in place
  of `clubId`, keeping every other query parameter

#### Scenario: The CSV export names the club by alias
- **WHEN** a filtered table offers its CSV download
- **THEN** the download link carries `club={clubAlias}` and no club identifier

### Requirement: The public site root is a real, indexable landing page

The public site SHALL serve real content at `/` reflecting the installation's actual data rather
than a static placeholder, and SHALL render an inviting orientation hub when no organization is
published. The root SHALL stay listed in `sitemap.xml` and allowed in `robots.txt` only while it
serves real content.

#### Scenario: The homepage reflects real installation data
- **WHEN** an anonymous visitor requests `/`
- **THEN** the rendered page shows content derived from the installation's actual organizations, not a
  static "under construction" placeholder

#### Scenario: A fresh installation with no published organizations still renders usably
- **WHEN** an anonymous visitor requests `/` on an installation with zero published organizations
- **THEN** the page renders a real empty state, not an error and not placeholder copy implying the
  feature is unbuilt

#### Scenario: A fresh installation with no published organizations renders an inviting orientation hub
- **WHEN** an anonymous visitor requests `/` on an installation with zero published organizations
- **THEN** the page renders a structured orientation experience with a hero header, platform capability badges, direct action pathways for operators to launch the Control Panel, and developer links to documentation

#### Scenario: The content with organizations

- **WHEN** organizations are published
- **THEN** the root shows an organization directory or equivalent landing content

#### Scenario: The orientation hub

- **WHEN** no organization is published
- **THEN** the root shows a hero, the tactical coordinate ground (`.cl-tactical-grid`), platform
  provenance badges, a pathway for organizers to the Control Panel (`/control/`), one for developers
  and evaluators to `/help/`, and guidance for spectators

### Requirement: Public pages carry Open Graph, Twitter Card, and structured data
Every public canonical page SHALL emit Open Graph (`og:title`, `og:description`, `og:type`, `og:url`,
`og:image` when a discipline or organization image is available) and Twitter Card meta tags, and SHALL
emit JSON-LD structured data appropriate to the page (`SportsEvent` for a tournament or match page,
`SportsOrganization` for an organization page) describing the same data already present in the
server-rendered HTML.

#### Scenario: A tournament overview page carries Open Graph tags
- **WHEN** an anonymous visitor requests a tournament overview page
- **THEN** the response head includes `og:title`, `og:description`, `og:type`, and `og:url` matching the
  page's own title, description, and canonical URL

#### Scenario: A tournament page carries SportsEvent structured data
- **WHEN** an anonymous visitor requests a tournament overview page
- **THEN** the response includes a `application/ld+json` script tag whose `@type` is `SportsEvent` and
  whose `name`, `startDate` (when known), and `url` match the page's own rendered content

#### Scenario: A page with no discipline or organization image omits og:image
- **WHEN** a public page renders for a tournament whose discipline declares no `images`
- **THEN** the response omits `og:image` rather than emitting a broken or placeholder image reference

### Requirement: Public pages declare locale alternates
Every public canonical page SHALL emit a `<link rel="alternate" hreflang="…">` entry for each locale
variant that exists for that page (per the "Public routes carry a locale prefix" requirement), plus one
`hreflang="x-default"` entry pointing at the primary-locale (English) URL.

#### Scenario: A page with two locale variants declares two alternates plus x-default
- **WHEN** a public page that has both English and Spanish variants is requested in either locale
- **THEN** the response head includes `hreflang="en"` and `hreflang="es"` alternate links plus one
  `hreflang="x-default"` link, all pointing at their respective canonical URLs

### Requirement: A locale variant's canonical URL includes its own locale prefix
A public page's `canonical` link SHALL always point at the URL of the variant actually being served,
including its locale prefix when the served locale is not the primary locale. A locale variant SHALL
NOT canonicalize to a different locale's URL.

#### Scenario: A non-primary locale variant canonicalizes to itself
- **WHEN** an anonymous visitor requests a public page under a non-primary locale prefix (e.g. `/es/…`)
- **THEN** the page's `canonical` link points at that same `/es/…` URL, not the unprefixed English URL

#### Scenario: The primary locale still canonicalizes unprefixed
- **WHEN** an anonymous visitor requests a public page with no locale prefix
- **THEN** the page's `canonical` link points at the unprefixed URL, unchanged from existing behavior

### Requirement: The sitemap enumerates all published organizations and tournaments

`sitemap.xml` SHALL enumerate published organizations, their aliased clubs, published tournaments, and participating aliased tournament clubs from an aggregated public catalog query rather than a fixed list. Each listed dynamic route SHALL appear in all eight supported locales and carry a `<lastmod>` timestamp derived from catalog entity updates. Individual stages, matches, live boards, and player profiles SHALL remain absent from `sitemap.xml`.

#### Scenario: A newly published tournament appears in the sitemap without a code change

- **WHEN** an organizer publishes a new tournament
- **AND** `sitemap.xml` is subsequently generated after cache expiry
- **THEN** the new tournament's canonical route and all seven non-primary locale variants appear in the sitemap with a `<lastmod>` timestamp, with no source-code change required

#### Scenario: An organization with no published tournaments is still listed

- **WHEN** an organization exists but has not yet published any tournament
- **THEN** the organization's own canonical route and locale variants still appear in the sitemap

#### Scenario: A draft tournament is absent from the sitemap

- **WHEN** an organization has both published and draft tournaments
- **THEN** only the published tournament's routes appear in the sitemap

#### Scenario: Stage and match subroutes are omitted from the sitemap

- **WHEN** a published tournament has stages, scheduled matches, live matches, and player profiles
- **THEN** `sitemap.xml` includes the tournament landing and its club routes but contains no `/stages/`, `/matches`, `/live`, or `/players/` URLs

### Requirement: Internal navigation stays within the current locale
Every internal link a public page renders for site-wide navigation (including the brand/logo link)
SHALL resolve within the locale the current page is being served under, rather than always pointing at
the unprefixed primary-locale URL.

#### Scenario: The brand link stays in the visitor's locale
- **WHEN** an anonymous visitor on a non-primary-locale page (e.g. `/es/…`) activates the brand/logo
  link
- **THEN** it navigates to that same locale's site root (`/es/`), not the unprefixed English root

#### Scenario: The brand link is unchanged for the primary locale
- **WHEN** an anonymous visitor on an unprefixed (English) page activates the brand/logo link
- **THEN** it navigates to the unprefixed site root, unchanged from existing behavior

### Requirement: The 404 page offers a way back into the site
The public site's not-found page SHALL include a working link back to a reachable page (at minimum the
current locale's site root), and SHALL render its language and copy in the locale resolved from the
requested path, on the same terms as any other public page.

#### Scenario: A missing page offers a way home
- **WHEN** an anonymous visitor requests a public path that does not resolve to any page
- **THEN** the rendered not-found page includes a link that leads to a working page

#### Scenario: The not-found page matches the requested locale
- **WHEN** an anonymous visitor requests an unresolved path under a non-primary locale prefix (e.g.
  `/es/some-missing-page`)
- **THEN** the not-found page's `<html lang>` and copy render in that locale, not a different hardcoded
  language

### Requirement: Product Landing Showcase Reflects Full Format and Tiebreak Capabilities
The public product showcase page for CopaLibre on `sebasoft.app` SHALL accurately describe all 12 supported tournament formats (8 duel formats, 4 placement formats) and all tiebreaker evaluation models (scopes, strength of schedule, cumulative progression, forfeits, and deterministic random).

#### Scenario: Public product page lists all supported formats
- **WHEN** a visitor reads the product capabilities on `sebasoft.app/products/copalibre`
- **THEN** the format specification enumerates Single Elimination, Double Elimination, GSL Bracket Groups, Gauntlet Stepladder, Round Robin, League, Swiss System, Custom DAG Brackets, Simple FFA, Heats, FFA Brackets, and FFA League

#### Scenario: Visual telemetry displays Buchholz and recursive H2H traces
- **WHEN** viewing the architectural telemetry section
- **THEN** the JSON decision trace demonstrates Strength of Schedule (Buchholz / Median-Buchholz) and recursive Head-to-Head comparator steps with cryptographic SHA-256 audit proofs

### Requirement: Organization home tournament status sections
The organization home page SHALL present tournaments grouped by their real status (Live, Upcoming,
Final), using the same status determination as the tournament's own overview page, and SHALL include a
Final section for finished tournaments rather than omitting one. A tournament card SHALL name its
matches being played, with their score, and SHALL offer the live page as its primary action only
while a match is being played.

#### Scenario: A finished tournament on organization home
- **WHEN** a tournament has completed all its stages with a recorded result
- **THEN** organization home SHALL list it under a Final section and SHALL NOT badge it "LIVE"

#### Scenario: A match is being played

- **WHEN** a tournament in progress has one match in progress
- **THEN** its card shows both sides and the current score, and "En vivo" is the card's primary action

#### Scenario: Nothing is being played right now

- **WHEN** a tournament is in progress and none of its matches is
- **THEN** its card shows no live match and no live button

### Requirement: Champion presentation for a finished tournament
A finished tournament SHALL receive a visually distinct champion presentation, not an ordinary
standings-table row.

#### Scenario: Viewing a finished tournament's overview
- **WHEN** a visitor views the overview page of a tournament that has crowned a champion
- **THEN** the champion (club emblem and name) SHALL be presented with distinct visual emphasis, not
  merely as rank 1 of the standings table

### Requirement: Tournament overview inline match list styling
The tournament overview page's inline match list SHALL use the same styled match-card component as the
dedicated matches page, not an unstyled list.

#### Scenario: Viewing the tournament overview's match section
- **WHEN** a visitor views a tournament overview page's inline list of matches
- **THEN** each match SHALL render using the `.cl-match-card` treatment, consistent with the dedicated
  matches page

### Requirement: Public-web shell renders a styled brand lockup
Every public-web page sharing the site shell SHALL render the CopaLibre mark and wordmark as one
styled `Logo` unit. The wordmark SHALL NOT render as a bare, default-styled link relying on browser
link-blue as its only visual treatment.

#### Scenario: The shell header renders a lockup, not a bare link
- **WHEN** any public page using the shared shell is rendered
- **THEN** the mark and wordmark appear as one styled unit, with no default browser link-blue text
  visible

### Requirement: Public-web CTAs implement the accepted CTA treatments

Every primary and secondary call-to-action on a public-web page SHALL be rendered by an owned
public-web Button component sharing the Control-web Button atom's `.cl-btn` token classes, variant
treatments and chamfered geometry. The button SHALL keep its label and icon optically centered both
ways, as a `<button>` or an `<a>`, and a CTA SHALL NOT carry hand-written, non-token color values.

#### Scenario: Primary and secondary public CTAs are visually distinct
- **WHEN** a public tournament card renders a primary action alongside a secondary one
- **THEN** their fill colors are visually distinct, each resolved from a design token rather than a
  hand-written hex value, and each meets the documented contrast contract

#### Scenario: Primary and secondary public CTAs are vertically centered
- **WHEN** a public CTA renders as a button or anchor link
- **THEN** its label text is vertically and horizontally centered with balanced internal padding, without sagging or top-heavy clipping

#### Scenario: The variant treatments

- **WHEN** a CTA renders
- **THEN** the primary is `state-live` with dark text and the secondary is raised neutral with a
  muted border, as `control-web/admin-interface-components` requires of the Control-web atom

#### Scenario: How centering is enforced

- **WHEN** a CTA renders
- **THEN** it uses `display: inline-flex; align-items: center; justify-content: center;`

### Requirement: Public tabular data renders through a shared Table component
Every tabular data view on a public-web page — tournament standings, per-match rosters, and the match
event timeline — SHALL render through a shared Table component providing a visible header row, muted
row borders, `tabular-nums` alignment on numeric columns, and a horizontal-scroll affordance rather
than page overflow when the table is wider than the viewport.

#### Scenario: Standings render with a visible header and aligned figures
- **WHEN** a visitor opens a tournament's standings
- **THEN** the table shows a visible header row and every numeric column (GP, W, L, PTS, etc.) aligns
  using tabular figures

#### Scenario: A wide table scrolls within itself at 375px
- **WHEN** a public table wider than 375px is viewed at that width
- **THEN** the table scrolls horizontally within its own container and the surrounding page does not
  overflow horizontally

#### Scenario: Match rosters and event timeline use the same table treatment
- **WHEN** a visitor opens a match report page
- **THEN** the roster tables and the event timeline render through the same Table component as
  standings, not as unstyled text columns

### Requirement: Public pages render a discipline-appropriate backdrop
A public-web page's backdrop presentation SHALL be consistent with its tournament's declared
discipline. A page SHALL NOT render another discipline's hardcoded iconography, and a discipline with
no dedicated backdrop treatment SHALL render a neutral fallback rather than a mismatched one.

#### Scenario: A basketball tournament never shows football iconography
- **WHEN** a public page is rendered for a tournament whose discipline is basketball
- **THEN** no football-specific backdrop asset (pitch markings, goal, ball) is rendered

#### Scenario: A discipline with no imagery renders a deliberate neutral ground
- **WHEN** a public page is rendered for a tournament whose discipline ships no background imagery
- **THEN** the page renders an explicit token-drawn neutral ground rather than no backdrop at all, and
  never another discipline's imagery

### Requirement: Public tournament pages present a tournament ticker
A public tournament page SHALL present a ticker carrying that tournament's live and most recently
finished matches, its leaders, and its next scheduled matches. Live matches SHALL come first, each
with its current score. Statistic-bearing items SHALL read from the tournament's declared discipline
rather than a hardcoded metric, and an item kind with no data for that tournament SHALL be omitted
rather than rendered empty.

#### Scenario: A live tournament's ticker carries current results
- **WHEN** a visitor opens a tournament page while a match is live
- **THEN** the ticker includes that match with its current score

#### Scenario: Live matches lead the ticker

- **WHEN** a tournament has one live match and dozens of finished ones
- **THEN** the live match is the ticker's first item, with its score and not "vs"

#### Scenario: Every format yields a leader item
- **WHEN** the ticker renders for a tournament whose format has no group phase
- **THEN** a leader item still appears, naming the stage's top-ranked entrant

#### Scenario: A discipline declaring no player ranking shows no top-performer items
- **WHEN** the ticker renders for a tournament whose discipline declares no player-ranking layout
- **THEN** no top-performer item appears, and the remaining item kinds render normally

#### Scenario: Reduced motion stops the scroll without hiding content
- **WHEN** a visitor whose system requests reduced motion opens the page
- **THEN** the ticker does not scroll continuously, and every item still becomes readable

### Requirement: Every surface is held to the component library

The ownership rule SHALL apply to every surface the application renders. A file on any surface SHALL
NOT use a raw element the owned library replaces, and SHALL NOT hand-write a class an owned
component applies, under the same recorded, one-directional backlog as the operator surface. The
check SHALL read every file format these surfaces are written in.

#### Scenario: A public page bypasses an owned component
- **WHEN** a public page or layout writes a class an owned component applies, or uses a raw element the
  library replaces
- **THEN** the ownership check reports it, exactly as it does for an operator screen

#### Scenario: A broadcast overlay is held to the same rule
- **WHEN** a broadcast surface uses a raw governed element
- **THEN** the ownership check reports it, because a surface's audience does not change what owns its
  markup

#### Scenario: A pattern with no server-renderable component is a library gap, not debt
- **WHEN** a surface writes an owned component's class because no component exists that surface can
  compose
- **THEN** it is recorded as a missing library member rather than entered in the backlog, because a
  recorded count that nobody is able to lower defeats the ratchet

#### Scenario: A surface's own file format is not an exemption
- **WHEN** a surface is written in a format the check did not previously read
- **THEN** its violations are reported, because being unreadable by the tool was never a decision that
  the rule did not apply

#### Scenario: The surfaces

- **WHEN** the check runs
- **THEN** it covers the operator panel, the public site and the broadcast overlays

### Requirement: Public document chrome and presentation are token-backed
Public Astro document chrome, navigation, cards, badges, and image presentation SHALL resolve their
colour, typography, spacing, border, and motion values from declared CopaLibre tokens. This requirement
governs what a public style may reference, not where the component that declares it lives; the owned
public UI tier is established by the operational surface parity work.

#### Scenario: A public page declares presentation styling
- **WHEN** a public page or layout declares a card, badge, or image treatment
- **THEN** every colour, border, radius, and transition value resolves to a declared token, and any raw
  colour is rejected unless it is a registered image-derived overlay exception

### Requirement: Reusable public presentation is owned by a public UI tier
Reusable public Astro cards, badges, image frames, headers, and navigation patterns SHALL live in an
owned public UI tier that pages and layouts compose, rather than being redefined per page.
Document-specific styling MAY remain local when it does not define reusable component behavior.
Components moved into that tier SHALL continue to resolve every value through declared CopaLibre tokens.

#### Scenario: A public pattern is used by more than one route
- **WHEN** a card, badge, or image treatment appears on more than one public route
- **THEN** those routes compose the owned public component rather than redeclaring its colour and layout
  rules

#### Scenario: A component is relocated into the public tier
- **WHEN** an existing public component moves into the owned tier
- **THEN** its rendered output is unchanged and it introduces no undeclared token or unapproved raw
  colour

### Requirement: Standardized Tournament Progress Spacing
The tournament progress component SHALL enforce a minimum top margin of `--space-6` (24px) separating
it from the hero banner.

#### Scenario: Progress bar spacing
- **WHEN** the tournament progress bar is rendered
- **THEN** it maintains at least 24px vertical separation from the preceding section

### Requirement: Per-zone winner resolution is isolated and never guesses an ambiguous final
Resolving a finished tournament's per-zone champion/runner-up SHALL treat each zone of the terminal
stage independently: a failure or an ambiguous terminal round for one zone SHALL NOT prevent the other
zones of the same tournament from resolving. A zone's terminal round that contains more than one
finalized match SHALL be reported as unresolved for that zone rather than resolved from an arbitrarily
chosen match among them.

#### Scenario: One zone's ambiguous terminal round does not affect the others
- **WHEN** a finished tournament's terminal stage has multiple zones, and exactly one zone's terminal
  round contains more than one finalized match while the other zones' terminal rounds each contain
  exactly one
- **THEN** the ambiguous zone is omitted from the results and every other zone's champion/runner-up is
  still returned

#### Scenario: A single-match terminal round resolves normally
- **WHEN** a zone's terminal round contains exactly one finalized match
- **THEN** that match's result determines the zone's champion and runner-up, unchanged from today's
  behavior

### Requirement: Emblem images fall back on a client-side load failure
Every surface rendering a club, organization, or person emblem/photo through the shared emblem atoms
SHALL fall back to the existing placeholder graphic when the image fails to load in the browser, not
only when no image reference is on record.

#### Scenario: A recorded emblem whose image request fails still shows a placeholder
- **WHEN** an entity has an emblem/photo object recorded, but the browser's request for that image
  fails or errors
- **THEN** the UI shows the same placeholder graphic used when no emblem is recorded, never a
  broken-image icon

### Requirement: Zone-Scoped Public Bracket Presentation
The public stage bracket view SHALL render an independent bracket diagram for every zone ($1..Z$)
defined in an elimination stage, each showing only that zone's own matches, participants, and
resolved status — never a match dropped to a placeholder because another zone's fixture happens to
share the same round and position.

#### Scenario: Displaying Z zones in an elimination stage
- **WHEN** a spectator views an elimination stage with $Z > 1$ zones
- **THEN** the view renders $Z$ distinct bracket diagrams, each with a zone heading and containing only
  that zone's matches, with real entrant names, scores, and match status (not "TBD" placeholders caused
  by a collision with another zone's fixture at the same round/position)

#### Scenario: A single-zone or un-zoned stage is unaffected
- **WHEN** a spectator views an elimination stage with exactly one zone (or none declared)
- **THEN** the view renders exactly one bracket diagram, with no zone heading and no jump-list, matching
  today's behavior

### Requirement: Bracket Entrant Club Emblem Display
Bracket entrant slots resolved to a real entrant SHALL display that entrant's club emblem, when one is
on record, alongside the team name and abbreviation — the same emblem-or-placeholder treatment already
used by the standings table and tournament hero.

#### Scenario: An entrant with a recorded club emblem
- **WHEN** a bracket cross's slot resolves to an entrant whose club has an emblem on record
- **THEN** the slot displays that emblem image beside the entrant's name

#### Scenario: An entrant with no recorded club emblem
- **WHEN** a bracket cross's slot resolves to an entrant with no emblem on record (or is not yet
  resolved)
- **THEN** the slot displays the existing placeholder graphic, never a broken-image icon or empty gap

### Requirement: Independent Per-Zone Champion Highlight
Each zone's own completed bracket SHALL highlight that zone's own champion, independently of every
other zone's completion state, using the existing single-match-terminal-round rule (a zone whose
deepest round holds more than one match is not marked, consistent with the tournament overview's
winner-resolution behavior).

#### Scenario: One zone completes before the others
- **WHEN** one zone's terminal round has finalized to a single match while the tournament's other zones
  have not yet finished
- **THEN** that zone's bracket highlights its own champion, and every other zone's bracket renders
  unaffected by that zone's completion

### Requirement: Structured-data injection is safe against script-breakout
Any admin-set text (organization name, tournament name, or other free-text field) rendered inside a
public page's JSON-LD structured-data `<script>` tag SHALL be escaped so it cannot terminate that
`<script>` tag early, regardless of its content.

#### Scenario: An organization name containing a script-closing sequence cannot execute
- **WHEN** an organization's name contains the literal text `</script>` followed by markup
- **THEN** that organization's public page renders the name as inert JSON-LD text data, and no
  script derived from it executes in a visitor's browser

#### Scenario: Ordinary organization and tournament names render unaffected
- **WHEN** an organization or tournament name contains no script-breakout sequence
- **THEN** the public page's structured data renders exactly as before, byte-for-byte equivalent for
  any name that needed no escaping

### Requirement: Public pages carry baseline security response headers
Every response the public site serves, prerendered or server-rendered, SHALL include `X-Content-Type-Options: nosniff`,
`X-Frame-Options: SAMEORIGIN`, and `Referrer-Policy: strict-origin-when-cross-origin`.

#### Scenario: A visitor requests any public page
- **WHEN** an anonymous visitor requests any public route, prerendered or server-rendered
- **THEN** the response includes `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and
  `Referrer-Policy: strict-origin-when-cross-origin`

#### Scenario: Control previews a TV overlay
- **WHEN** the Broadcaster Studio frames a server-rendered TV overlay URL of the same origin
- **THEN** the overlay renders inside the frame

### Requirement: The public overview's ruleset section shows the tournament's effective configuration
The tournament overview page's ruleset section SHALL show each field's effective value — the
discipline's default combined with the tournament's overrides per the field's merge strategy —
never the raw stored override delta.

#### Scenario: A merged-strategy field's public display matches its effective value
- **WHEN** the overview page renders a ruleset field whose override permission is `merged` and the
  tournament has submitted an addition to it
- **THEN** the displayed value is the discipline's inherited value combined with the addition, not
  the addition alone

### Requirement: The public overview's ruleset section is localized
The tournament overview page's ruleset section SHALL render each field's label and value in the
page's served locale, using the field's own declared label where one exists, rather than a
hardcoded English-only formatting of the field's raw dot-path or stored value.

#### Scenario: A non-English locale shows localized rule labels and values
- **WHEN** the overview page is requested in a supported locale other than English
- **THEN** the ruleset section's field labels and boolean/enum values are rendered in that locale,
  not in English

### Requirement: Not found error page adheres to design tokens and provides return navigation
The public 404 Page Not Found error page SHALL resolve its presentation through declared CopaLibre
design tokens, rendering on a dark ink background (`#0A0E1A`) with an instrument-grade chamfered
card, clear localized error copy, and an accessible call-to-action control linking back to the home
directory. It SHALL NOT render as an unstyled, pure-white browser document.

#### Scenario: Sighted visitor navigates to non-existent route
- **WHEN** a visitor navigates to an unmatched public route
- **THEN** the rendered 404 page presents the dark surface palette, brand header, centered chamfered
  error panel, and a primary return button
- **AND** the document background is not pure white `#ffffff`

#### Scenario: Control SPA routing fallback remains intact
- **WHEN** a visitor directly accesses a `/control/**` deep link on a static host serving `404.html`
- **THEN** `ControlOrNotFound` hides the static error card and mounts the control application
  seamlessly

### Requirement: Public-web header layout and interaction integrity

The public-web header (`.cl-public-header`) SHALL attach flush to the top of the viewport with no
margin or padding leaking from the document body. The language popover
(`.cl-public-header__locale-list`) SHALL size to its content (`min-width: max-content`,
`white-space: nowrap`) so endonyms never break. The header navigation SHALL focus on public
spectator destinations, omitting operator help and API Reference links.

#### Scenario: Public header attaches flush to top edge
- **WHEN** any public page is rendered
- **THEN** the header sticks directly to the top edge of the viewport with 0px top margin gap

#### Scenario: Language popover displays complete endonyms
- **WHEN** a visitor activates the language selector in the public header
- **THEN** the dropdown menu expands to accommodate the full width of all language endonyms, without breaking words across multiple lines

#### Scenario: Header navigation links are streamlined to core destinations
- **WHEN** the public header renders on any public page
- **THEN** its primary navigation links focus on public spectator destinations ("Home" and language selection) without exposing operator-facing "Help" or "API Reference" navigation links

### Requirement: Every public image URL resolves without gateway-specific routing
Every image URL a public page builds, including the discipline backdrop, SHALL resolve through the web application's own origin on a deployment that runs only the web application and the API, and SHALL resolve unchanged behind the Docker Compose gateway and the Kubernetes ingress.

#### Scenario: The backdrop loads on a bare web process
- **WHEN** a tournament page for a tournament of a discipline with background images is opened on the web application with no gateway in front
- **THEN** the backdrop image request returns an image and the page shows it

#### Scenario: A gateway keeps working
- **WHEN** the same page is opened behind a gateway that forwards `/objects` to the API
- **THEN** the backdrop request returns the same image

### Requirement: A tournament listing card stays legible at any width
A tournament listing card on the organization page SHALL lay its winners out by the card's own available width: side by side only while each winner's name has room to be read without breaking inside a word, and stacked vertically otherwise. A card SHALL NOT be wider than half of the page content area, and the grid SHALL adapt to the number of cards. A tournament name SHALL wrap to two lines before it is truncated.

#### Scenario: A narrow card stacks its winners
- **WHEN** a card is narrower than two readable winner columns
- **THEN** each winner renders on its own row with its emblem, role and full name
- **AND** no name breaks inside a word

#### Scenario: A single card is not stretched
- **WHEN** an organization lists one finished tournament
- **THEN** its card is at most half the width of the page content area

#### Scenario: A wide card keeps columns
- **WHEN** a card has room for readable columns
- **THEN** its winners render side by side

### Requirement: Public pages below the organization carry a localized breadcrumb
Every public page below the organization page — tournament, matches, live, stage and match — SHALL render one breadcrumb landmark listing its ancestors from the organization down in containment order (organization, tournament, stage, match), each ancestor a link within the current locale and the current page plain text marked as current. Labels SHALL be localized and use the organization, tournament display, stage and zone names. A wrapped line SHALL NOT start with a separator.

#### Scenario: A match page links back up
- **WHEN** a viewer opens a match page
- **THEN** the breadcrumb links to the organization, the tournament and the stage in that order, and marks the match as current

#### Scenario: The schedule is not an ancestor of a stage
- **WHEN** a viewer opens a stage page
- **THEN** the breadcrumb reads organization › tournament › stage, with no schedule item between the tournament and the stage

#### Scenario: The tournament crumb matches the page title
- **WHEN** a tournament has a season name that its page title shows
- **THEN** the tournament crumb shows the same name with the season

#### Scenario: Links keep the locale
- **WHEN** the page is shown in Spanish
- **THEN** every breadcrumb link points to the Spanish route

#### Scenario: Narrow viewports collapse the middle
- **WHEN** the viewport is narrow
- **THEN** the first and last two items remain visible and the rest collapse behind an ellipsis link

#### Scenario: A wrapped breadcrumb starts with a label
- **WHEN** the breadcrumb wraps onto a second line at a desktop width
- **THEN** the second line starts with a crumb label, never with a separator

### Requirement: Public tables draw a subtle vertical rule between columns
Every public table SHALL draw a low-contrast vertical rule on the left edge of each column from the second onward, taken from a design token defined for every theme the site ships.

#### Scenario: Rules start at the second column
- **WHEN** a public table renders
- **THEN** every column except the first has a left rule and the first has none

#### Scenario: The rule is quieter than the text
- **WHEN** a public table renders
- **THEN** the rule is visible and lower in contrast than the row rule

### Requirement: One fixed, subtle, blurred discipline backdrop serves the whole public page
A public page inside a tournament SHALL draw the tournament discipline's background image at most once, behind the whole information column rather than behind one section, at 6 % opacity and blurred. The image SHALL stay fixed to the viewport while the page scrolls and SHALL cover the viewport on desktop and phone widths. No section of the page, including the tournament hero, SHALL draw a second copy of the discipline image.

#### Scenario: The backdrop is faint and soft
- **WHEN** a public page renders for a discipline that declares background imagery
- **THEN** the page's backdrop image is rendered at 6 % opacity with a blur applied, and no transparent edge of the blur shows inside the viewport

#### Scenario: Every public page of a tournament has it
- **WHEN** a viewer opens a tournament's overview, matches, live, stage, match report or player page
- **THEN** each shows the same single backdrop treatment

#### Scenario: The backdrop does not scroll
- **WHEN** a viewer scrolls a long public page
- **THEN** the backdrop stays in place relative to the viewport and the content moves over it

#### Scenario: Only one discipline image exists on the page
- **WHEN** the tournament overview renders for a discipline that declares background imagery
- **THEN** exactly one discipline background image is in the document and the hero section contains none

#### Scenario: The hero stays legible without its own image
- **WHEN** the tournament overview renders
- **THEN** the hero's title, emblem and live-count remain legible over the page backdrop at desktop and phone widths

### Requirement: Public overviews lead with the tournament's current state

A public tournament overview SHALL open with a hero panel holding a breadcrumb, a title and fact chips
from the read model. It SHALL then show a now strip of live matches, then delayed matches, then the next
match only when none is live, for a tournament in progress, or an honour board per placement tier for a
completed one. Its upcoming and latest lists SHALL group their matches by day. It SHALL render
completely without JavaScript.

#### Scenario: In-progress overview

- **WHEN** a spectator opens an in-progress tournament at 375px
- **THEN** the first content after the hero is the now strip, with the live match first

#### Scenario: The now strip holds no finished match

- **WHEN** one match is live and the latest match is final
- **THEN** the now strip shows the live match, and the final appears first under the latest results instead

#### Scenario: Completed overview

- **WHEN** a spectator opens a completed tournament with Gold, Silver and Bronze cups
- **THEN** an honour-board card per cup shows the champion, runner-up and third place before the
  standings

#### Scenario: Without JavaScript

- **WHEN** the overview loads with JavaScript disabled
- **THEN** the hero, the lead section and the standings render completely

### Requirement: Public reading pages use reading-page casing

On public pages, only display and headline levels SHALL be uppercase. Entrant names, card titles and
long-form subheadings SHALL render in sentence case. Control and TV keep their uppercase titles.

#### Scenario: Entrant names on public and control

- **WHEN** the same entrant name renders on a public match card and on a control match card
- **THEN** it computes `text-transform: none` on public, and uppercase on control

### Requirement: Public pages show no fabricated chrome

Public pages SHALL show no telemetry strip, no footer link to a service that does not exist, and no
fact that the read model does not provide. The 404 page SHALL be a centred panel with "404", "Page not
found" and two actions.

#### Scenario: 404

- **WHEN** a missing public route is requested
- **THEN** a centred panel shows "404", "Page not found", "Return to tournaments" and "View live
  matches", with no telemetry or trace text

### Requirement: Public typography applies documented line-height roles

Public reading pages SHALL apply the line-height value declared for each typography role in
`DESIGN.md`, including body, headings, labels and figures.

#### Scenario: Mixed-size content

- **WHEN** a public match card combines a heading, a state label and score figures
- **THEN** each element computes the line-height assigned to its typography role

### Requirement: Public markup passes the accessibility rules

Public pages SHALL use valid list, description-list and ARIA semantics.

#### Scenario: axe on public routes

- **WHEN** axe runs on home, overview and stage
- **THEN** it reports no critical or serious semantic violation

### Requirement: Unknown paths show the page-not-found composition

A path of more than one unknown segment SHALL show the adopted 404 page.

#### Scenario: Deep unknown path

- **WHEN** a visitor opens `/es/a/b/c`
- **THEN** the page shows 404 and its two actions

#### Scenario: Unknown organization

- **WHEN** a visitor opens `/es/nope`
- **THEN** the page says the organization was not found

#### Scenario: Unknown prefix before a tournament path

- **WHEN** a visitor opens `/es/nope/{org}/tournaments/{tournament}` for a tournament that exists
- **THEN** the page shows 404 and its two actions

### Requirement: Public tournament cards name the discipline in the page language

A public tournament card on the organization page or the site home SHALL show the tournament's discipline by its localized name in the page language through the supported-language fallback chain, the same name the tournament overview shows.

#### Scenario: A Spanish organization page

- **WHEN** a Spanish organization page lists a rink hockey tournament whose discipline is named "Hockey sobre patines" in Spanish
- **THEN** the card reads "Hockey sobre patines", not "Rink Hockey"

### Requirement: A tournament listing card states its stage and schedule window

An in-progress or upcoming tournament's listing card SHALL show its first and last match days in the organization's time zone, its venue count, and, while in progress, the name of the stage in play and its played and total match counts. A field the tournament lacks SHALL be omitted, never shown empty.

#### Scenario: In progress

- **WHEN** a tournament with matches from 18 to 24 November at seven venues is in its cup stage with 48 of 72 matches played
- **THEN** its card shows 18–24 November, seven venues, the cup stage's name and 48 of 72 matches

#### Scenario: No schedule yet

- **WHEN** an upcoming tournament has no scheduled match
- **THEN** its card shows no date range and no progress

### Requirement: The tournament ticker lists matches in time order

The tournament ticker SHALL list live matches first, then delayed matches, then upcoming matches by ascending kickoff, then finished matches by descending kickoff, on public and TV surfaces alike.

#### Scenario: Results from several days

- **WHEN** the tournament has finals on 18 and 22 November and fixtures on 23 and 24 November
- **THEN** the ticker lists the 23 November fixtures before the 24 November ones, then the 22 November finals before the 18 November ones

### Requirement: The player profile header names the player's club and number

Within a published tournament, a player's public profile header SHALL name the club the player
represents in that tournament, linked to that club's public page when one is served, and SHALL show
the shirt number from the player's most recent finalized match roster in that tournament when a
roster records one.

#### Scenario: A player with recorded rosters
- **WHEN** a spectator opens the profile of a player whose latest finalized roster in the tournament
  gives number 3 for Club Hispano
- **THEN** the header shows "Club Hispano" and number 3

#### Scenario: No recorded number
- **WHEN** no finalized roster of the tournament gives the player a number
- **THEN** the header shows the club and no number, with no placeholder such as "—"

### Requirement: The player profile shows the player's next match

A player's public profile SHALL show the next live or scheduled match of the entrant the player
represents in the current tournament, with its date and time in the organization's time zone, the
opponent or the undecided side's source, the venue when assigned, and a link to its report. It SHALL
show nothing in that place when no such match exists.

#### Scenario: A semi-final is scheduled
- **WHEN** the player's club has a scheduled semi-final against Lomas de Rivadavia
- **THEN** the profile shows that match as the next match, linked to its report

#### Scenario: The club is out of the tournament
- **WHEN** the player's entrant has no live or scheduled match left
- **THEN** the profile shows no next-match block

### Requirement: Each profile match row identifies its match

Each row of a player's match-by-match table SHALL show the match's date, opponent and final score,
and SHALL link to that match's public report.

#### Scenario: Reading a group game row
- **WHEN** a spectator reads a row of the match-by-match table
- **THEN** it shows the date, the opponent and the score, and following it opens that match's report

### Requirement: Career totals keep zero-valued statistics

A player's career totals SHALL list every organization-granularity statistic the discipline
declares, in declaration order, showing 0 for one the player has not recorded.

#### Scenario: A player who has not scored
- **WHEN** a spectator opens the profile of a player with 4 appearances and no goal
- **THEN** the career totals show both "Goles 0" and "Partidos jugados 4"

### Requirement: Ticker top-performer items name the person

A tournament ticker's top-performer item SHALL name the ranked person and carry the person's entrant
abbreviation as secondary text, falling back to the entrant name only when the row carries no person
name.

#### Scenario: Top scorer item
- **WHEN** the ticker renders the top scorer, Mateo Moreno of Casa de Italia with 10 goals
- **THEN** the item reads Mateo Moreno with 10 goals and "CIT" as secondary text, not "Casa de Italia"

### Requirement: Team names link to their club page

A team name SHALL link to its club's page in that tournament on these public surfaces:
- standings tables;
- regular match cards;
- schedule tables;
- the match report's scoreboard and roster headings;
- the overview's standings preview.

A team with no club SHALL be shown as plain text.

#### Scenario: From a standings row
- **WHEN** a visitor activates "Club Hispano" in the standings table
- **THEN** Club Hispano's club page for that tournament opens

#### Scenario: A match card keeps its report link
- **WHEN** a visitor activates the match title of a regular card that also links its team names
- **THEN** the match report opens, and each team name still opens its own club page

#### Scenario: A team without a club
- **WHEN** a team belongs to no club
- **THEN** its name is shown as text with no link styling

#### Scenario: A club without an alias
- **WHEN** a team's club reaches the page without an alias, which the API contract no longer allows
- **THEN** its name is shown as text with no link styling rather than failing the page

### Requirement: The tournament's teams tab opens the club index

The public tournament navigation's teams tab SHALL open the tournament's club index page and SHALL be
marked active on the club index and on every club page.

#### Scenario: Teams tab
- **WHEN** a visitor activates "Equipos" on a tournament page
- **THEN** the club index opens and "Equipos" is the active tab

### Requirement: Organization club cards link to the club's current tournament page

On the organization page, a club card SHALL link to the club's page in the organization's in-progress
published tournament that has an entrant from that club, and a club with no such tournament SHALL be
shown without card affordance.

#### Scenario: A club playing now
- **WHEN** a visitor activates Club Hispano's card on the organization page while the Panamericano is
  in progress
- **THEN** Club Hispano's page in that tournament opens

#### Scenario: A club not playing
- **WHEN** a club has no entrant in any in-progress published tournament
- **THEN** its entry shows crest and name with no border, hover state or link

### Requirement: Club alias rename preserves inbound club links
A public club page requested by an alias the club previously held SHALL answer `301` to the same path
with the club's current alias, keeping the locale prefix and the query string. A `club` filter
parameter naming a former alias SHALL answer `301` to the same page with the current alias. Resolution
SHALL stay within the requesting organization.

#### Scenario: Old club page URL redirects after rename
- **WHEN** a club's alias is changed from `club-hispano` to `hispano`
- **AND** a visitor requests `/es/{organization}/tournaments/{tournament}/clubs/club-hispano`
- **THEN** the response is a 301 redirect to `/es/{organization}/tournaments/{tournament}/clubs/hispano`

#### Scenario: Old club filter redirects after rename
- **WHEN** a club's alias is changed from `club-hispano` to `hispano`
- **AND** a visitor requests `/{organization}/tournaments/{tournament}/matches?club=club-hispano&state=final`
- **THEN** the response is a 301 redirect to the same page with `club=hispano` and `state=final`

#### Scenario: A former club alias does not leak across organizations
- **WHEN** a club of organization A renamed its alias from `talleres` to `talleres-mendoza`
- **AND** a visitor requests organization B's club page for `talleres`
- **THEN** organization B answers from its own clubs only, never with a redirect to organization A's club

### Requirement: Tournament sections open distinct destinations
The tournament section navigation SHALL give the overview, schedule, live page, standings view and brackets sections their own destinations, the brackets section opening the first stage drawn as a bracket. No two sections SHALL open the same page or an anchor of another section's page. A section with no destination in the tournament SHALL be omitted.

#### Scenario: Standings is not an anchor of the overview
- **WHEN** a visitor opens the Posiciones section of a tournament with a group stage and cups
- **THEN** the standings view opens rather than an anchor on the overview page

#### Scenario: Cuadros opens a bracket
- **WHEN** the tournament's first stage is a round-robin group stage and its second stage is drawn as brackets
- **THEN** the Cuadros section opens the second stage

#### Scenario: A league without brackets has no Cuadros section
- **WHEN** no published stage of the tournament is drawn as a bracket
- **THEN** the section navigation shows no Cuadros entry

### Requirement: The current tournament section matches the page
The section navigation SHALL mark as current only the section the page belongs to: the live page marks En vivo, a stage drawn as a bracket and its match pages mark Cuadros, and a stage not drawn as a bracket marks Posiciones. No page SHALL mark a section whose destination it is not part of; a player page SHALL NOT mark Posiciones, Cuadros or Partidos.

#### Scenario: The live page marks En vivo
- **WHEN** a visitor opens the tournament's live page
- **THEN** En vivo is marked as the current page and Partidos is not

#### Scenario: The group stage is not called Cuadros
- **WHEN** a visitor opens a round-robin group stage page
- **THEN** Posiciones is marked current and Cuadros is not

### Requirement: Stage and match pages link to the tournament's other stages
A stage page and a match page SHALL offer a stage switcher listing every published stage of the tournament by name with the current stage marked, when the tournament has two or more published stages. A stage page that has a following stage SHALL end with a link to it.

#### Scenario: Moving from groups to cups
- **WHEN** a visitor finishes reading the group stage page of a tournament whose next stage is the cups
- **THEN** the page offers a link to the cups stage and the switcher lists both stages

#### Scenario: A single-stage tournament shows no switcher
- **WHEN** the tournament has one published stage
- **THEN** no stage switcher is rendered

### Requirement: Only interactive elements look interactive
Public pages SHALL draw link and button affordances (underline, border, chip shape, pointer) only on elements that navigate or act. Static data such as officials and feature tags SHALL render as text. A control that toggles state SHALL look like a toggle and expose its pressed state, not look like a link.

#### Scenario: Officials are text
- **WHEN** a match page lists its officials
- **THEN** each official is plain text with their role and is not drawn as a button or chip

#### Scenario: A bracket path toggle is not a link
- **WHEN** a bracket offers to highlight a team's path
- **THEN** the team name is a toggle button with a pressed state and no link underline

### Requirement: The public header presents operator tools as secondary
The public header SHALL label the link to the TV display launcher as screens, never as a stream, and place it after the spectator links. The Control Panel link SHALL use the secondary button treatment so no operator entry point is the most prominent action on a public page.

#### Scenario: The TV launcher is not presented as a video stream
- **WHEN** the public header renders in Spanish
- **THEN** the link to the TV display launcher reads "Pantallas TV" and comes after the spectator links

#### Scenario: The Control Panel link is secondary
- **WHEN** any public page is rendered
- **THEN** the Control Panel link uses the secondary button treatment, not the primary one

### Requirement: Public SSR distinguishes backend outages from HTTP 404
When `apps/api` is unreachable (network error, connection refused, timeout) or responds with `5xx`, public SSR routes SHALL distinguish the outage from a genuine `404 Not Found` and return HTTP `503 Service Unavailable` with a localized temporary-unavailability message instead of rendering a 404 page.

#### Scenario: API connection refused renders 503 instead of 404
- **WHEN** a spectator requests a public tournament route while `apps/api` is unreachable
- **THEN** `apps/web` responds HTTP `503` rather than HTTP `404`

### Requirement: Control client text downloads support 401 silent session renewal
`requestText` in the control-panel API client SHALL execute the same `401 -> renewSessionOnce() -> retry` flow as `requestJson` so CSV/text exports do not fail unnecessarily on an expired short-lived access cookie.

#### Scenario: CSV export recovers after 401 via silent renewal
- **WHEN** `requestText` receives HTTP `401` and `renewSessionOnce()` succeeds
- **THEN** `requestText` retries once and returns the exported CSV body

### Requirement: Sitemap includes localized home pages and public documentation routes

`sitemap.xml` SHALL include the primary site root (`/`), all seven non-primary localized home routes (`/es`, `/fr`, `/pt`, `/it`, `/de`, `/ru`, `/zh`), every published Starlight documentation page under `/help/**` across all eight supported locales, and `/help/api-reference/`. The `/help/api-reference/` page SHALL NOT carry a `noindex` robots directive.

#### Scenario: Localized home pages appear in the sitemap

- **WHEN** `sitemap.xml` is fetched
- **THEN** it contains `<loc>` entries for `/` and for each non-primary locale root (`/es`, `/fr`, `/pt`, `/it`, `/de`, `/ru`, `/zh`)

#### Scenario: Help documentation pages across all locales appear in the sitemap

- **WHEN** `sitemap.xml` is fetched
- **THEN** it contains `<loc>` entries for English help pages under `/help/` and localized help pages under `/{locale}/help/` for every supported non-primary locale

#### Scenario: API reference page is listed and indexable

- **WHEN** `sitemap.xml` is fetched and `/help/api-reference/` is inspected
- **THEN** `/help/api-reference/` appears in `sitemap.xml` and its HTML document does not contain a `noindex` meta robots directive

### Requirement: Sitemap responses are cached and support conditional validation

`sitemap.xml` SHALL be cached in memory for up to 5 minutes with in-flight request coalescing so repeated crawler requests do not re-query the backend on every hit. Responses SHALL include `Cache-Control`, a strong `ETag` derived from the rendered XML, and `Last-Modified` reflecting the latest catalog update timestamp. Matching `If-None-Match` or `If-Modified-Since` requests SHALL return `304 Not Modified` with an empty body.

#### Scenario: Repeated requests within the TTL reuse cached XML

- **WHEN** two consecutive `GET /sitemap.xml` requests arrive within 5 minutes
- **THEN** both receive the same XML payload and `ETag`, and the second request is served from cache without querying the catalog API again

#### Scenario: Conditional request with matching ETag returns 304 Not Modified

- **WHEN** a client sends `GET /sitemap.xml` with `If-None-Match` matching the current `ETag`
- **THEN** the server responds with status `304`, an empty body, and the `ETag`, `Last-Modified`, and `Cache-Control` headers

#### Scenario: Conditional request with current If-Modified-Since returns 304 Not Modified

- **WHEN** a client sends `GET /sitemap.xml` with `If-Modified-Since` greater than or equal to the current `Last-Modified` timestamp and no mismatching `If-None-Match`
- **THEN** the server responds with status `304` and an empty body

#### Scenario: Catalog update invalidates conditional validators after cache refresh

- **WHEN** a new tournament is published or an organization, tournament, or club catalog record is updated
- **AND** `sitemap.xml` is requested after the cache TTL expires with the previous `ETag`
- **THEN** the server responds with status `200`, updated XML including the new `<lastmod>`, and a new `ETag` and `Last-Modified` header

### Requirement: Sitemap, robots, and SSR SEO URLs resolve runtime public origin
`sitemap.xml`, `robots.txt`, and server-rendered public pages SHALL derive absolute URLs (`<loc>`, `Sitemap:`, `canonical`, `hreflang`, `og:url`, `og:image`, and JSON-LD `url`/`logo`) from runtime `COPALIBRE_APP_URL` rather than build-time `http://localhost:4321`. Request `Host` and `X-Forwarded-*` headers SHALL NOT override the resolved origin, preventing reverse-proxy scheme downgrade and header-spoofing cache poisoning.

#### Scenario: Reverse-proxied production install emits COPALIBRE_APP_URL origin in sitemap.xml
- **WHEN** `COPALIBRE_APP_URL` is set to `https://play.copalibre.app` and a reverse proxy requests `GET /sitemap.xml` over internal HTTP
- **THEN** every `<loc>` entry in `sitemap.xml` starts with `https://play.copalibre.app` and none contain `http://localhost:4321`

#### Scenario: robots.txt is rendered at runtime with COPALIBRE_APP_URL
- **WHEN** `COPALIBRE_APP_URL` is set to `https://play.copalibre.app` and a client requests `GET /robots.txt`
- **THEN** the response has status `200`, `text/plain` content type, `Disallow: /control/` and `Disallow: /tv/` rules, and `Sitemap: https://play.copalibre.app/sitemap.xml`

#### Scenario: SSR public pages emit canonical, hreflang, Open Graph, and JSON-LD URLs using COPALIBRE_APP_URL
- **WHEN** `COPALIBRE_APP_URL` is set to `https://play.copalibre.app` and a client requests a server-rendered public page (such as `/`, `/es`, or a tournament page)
- **THEN** `<link rel="canonical">`, `<link rel="alternate" hreflang="...">`, `<meta property="og:url">`, and JSON-LD `url`/`logo` fields all use `https://play.copalibre.app`

#### Scenario: Host and X-Forwarded headers never override resolved origin
- **WHEN** `COPALIBRE_APP_URL` is set to `https://play.copalibre.app` and a request arrives with forged `Host`, `X-Forwarded-Host`, or `X-Forwarded-Proto` headers
- **THEN** `sitemap.xml`, `robots.txt`, and SSR HTML continue using `https://play.copalibre.app` and ignore the forged headers

#### Scenario: Local build or dev without COPALIBRE_APP_URL falls back cleanly without trusting request headers
- **WHEN** `COPALIBRE_APP_URL` is unset and a request arrives in local development or E2E with arbitrary `X-Forwarded-*` or `Host` headers
- **THEN** the origin resolves from `COPALIBRE_SITE`, `Astro.site`, or `http://localhost:4321` without honoring request headers

### Requirement: A localized home page has one canonical URL without a trailing slash
Each non-primary locale's home page SHALL have exactly one canonical URL, its locale prefix with no
trailing slash (`/es`, `/fr`, `/pt`, `/it`, `/de`, `/ru`, `/zh`); the primary-locale home stays `/`.
Its canonical link, `og:url`, `sitemap.xml` entry, `hreflang` alternates on every page, and every
internal link to that home page SHALL use that URL. The slash form SHALL keep answering, never
redirecting, and declare the slash-free URL as canonical.

#### Scenario: The Spanish home declares its slash-free URL as canonical
- **WHEN** an anonymous visitor requests `/es`
- **THEN** the page's `canonical` link and `og:url` both read `<public origin>/es`, with no trailing
  slash

#### Scenario: The slash form serves the same page and points at the slash-free URL
- **WHEN** an anonymous visitor requests `/es/`
- **THEN** the response is `200` with no redirect, and the page's `canonical` link reads
  `<public origin>/es`

#### Scenario: Sitemap, alternates and canonical agree for every locale
- **WHEN** `sitemap.xml` is generated and each of the eight supported languages' home pages is
  requested
- **THEN** each home page's `canonical` URL appears verbatim as a `<loc>` in the sitemap, and every
  home page's `hreflang` alternate for that locale names the same URL

#### Scenario: Internal links to a localized home use the canonical URL
- **WHEN** a public page in Spanish renders its logo link or its header home link, or the Spanish
  404, 503 or "organization not found" page renders its link back to the home page
- **THEN** that link's `href` is `/es`, not `/es/`

#### Scenario: The primary-locale home is unchanged
- **WHEN** an anonymous visitor requests `/`
- **THEN** the page's `canonical` link reads `<public origin>/` and the sitemap lists
  `<public origin>/`

### Requirement: Every rendered sitemap entry is the canonical URL of the page it reaches
For every `<loc>` in `sitemap.xml` that the renderer serves (home, organization and tournament
pages), the page at that URL SHALL declare that exact URL as its `canonical` link, and each
`hreflang` alternate it declares SHALL itself be a `<loc>` in the same sitemap.

#### Scenario: A sitemap entry canonicalizes to itself
- **WHEN** a crawler loads any renderer-served URL listed in `sitemap.xml`
- **THEN** the page's `canonical` link equals that `<loc>` character for character, including the
  presence or absence of a trailing slash

#### Scenario: Locale alternates point at advertised URLs
- **WHEN** a renderer-served page listed in `sitemap.xml` declares its `hreflang` alternates
- **THEN** every alternate's `href` (except `x-default`, which repeats the primary-locale URL) is a
  `<loc>` in that sitemap
