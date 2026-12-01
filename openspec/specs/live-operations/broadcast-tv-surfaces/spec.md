# Broadcast TV Surfaces Specification

## Purpose

Provides unattended venue-TV and streaming-overlay rendering of published tournament data, with its
own reliability and authorization contract distinct from the public and control web surfaces.

## Requirements

### Requirement: Kiosk and overlay routes

The system SHALL serve the full-rotation and pinned-match TV routes, reusing the public routes'
organization/tournament alias tuple. These routes SHALL be rendered per request for any published
tournament rather than prerendered, and SHALL be proxied through the internal and edge reverse
proxies without 404 or blank document errors.

#### Scenario: Dynamic tournament kiosk rendering
- **WHEN** an operator navigates to `/tv/{organization}/tournaments/{tournament}` for any active, published tournament
- **THEN** the kiosk page renders the live dashboard with tournament identity, matches, and rotation schedules rather than a blank or 404 page.

#### Scenario: The route shapes

- **WHEN** an operator opens a TV surface
- **THEN** full rotation is `/tv/{organization}/tournaments/{tournament}` and a pinned match is
  `/tv/{organization}/tournaments/{tournament}/stages/{stage}/matches/{match}`, per the URL and
  routing contract

### Requirement: Overlay modes of the TV routes

The system SHALL serve every TV route with `?mode=overlay-scorebug`, `?mode=overlay-lower` or
`?mode=overlay-full`. A bare `?mode=overlay` SHALL be treated as `?mode=overlay-scorebug`.

#### Scenario: Overlay mode renders transparent
- **WHEN** a `/tv/**` route is requested with `?mode=overlay-scorebug`, `?mode=overlay-lower` or a
  bare `?mode=overlay`
- **THEN** the server-rendered response renders with a transparent background suitable for chroma-key
  capture, before any client script runs, with no navigation chrome, pointer affordances, or
  dismissible UI

#### Scenario: The scorebug sits in the top corner
- **WHEN** a `/tv/**` route is requested with `?mode=overlay-scorebug` or a bare `?mode=overlay`
- **THEN** a single score strip renders in the top-right corner of the frame, inside the
  graphics-safe area, and the rest of the frame is transparent

#### Scenario: The lower third sits in the bottom band
- **WHEN** a `/tv/**` route is requested with `?mode=overlay-lower`
- **THEN** the graphic renders in the bottom band of the frame, aligned to the bottom edge of the
  graphics-safe area, and the rest of the frame is transparent

#### Scenario: Overlay-full mode renders an opaque, full-bleed scene
- **WHEN** a `/tv/**` route is requested with `?mode=overlay-full`
- **THEN** the response renders an opaque, full-bleed broadcast graphic using the same match/tournament
  data as the other overlay modes, with no navigation chrome, pointer affordances, or dismissible UI

#### Scenario: An overlay mode adapts to a portrait browser source without a separate URL
- **WHEN** any overlay mode is rendered in a portrait-dimensioned viewport
- **THEN** the layout adapts to a vertical composition using the same URL, with no additional query
  parameter or route required

#### Scenario: Overlay modes are for broadcast graphics

- **WHEN** a broadcaster composites a TV route
- **THEN** the overlay modes render for chroma-key and broadcast-graphic use

### Requirement: Device-scoped display token
Access to a `/tv/**` route or its underlying SSE stream SHALL be authorized by a device-scoped
display token distinct from a person's JWT: issued by an authenticated operator, bound to a specific
`/tv/**` path, independently revocable, and never assumed to persist only via `localStorage`.

#### Scenario: Display token survives a device power-cycle
- **WHEN** a kiosk device loses power and restarts
- **THEN** it resumes rendering its assigned `/tv/**` route without requiring a person to re-enter
  credentials, using its persisted display token

#### Scenario: Revoking a display token stops only that device
- **WHEN** an operator revokes one device's display token
- **THEN** that device loses access to the route while all other devices' tokens and all person JWTs
  remain unaffected

### Requirement: Silent failure handling
A `/tv/**` surface SHALL never present a visible error state requiring user interaction to dismiss or
retry; connection loss and data unavailability SHALL resolve automatically without a person present.

#### Scenario: Backend disconnect recovers without intervention
- **WHEN** the SSE connection underlying a `/tv/**` route drops
- **THEN** the client reconnects automatically and resumes rendering without any visible error message
  requiring a click to dismiss

### Requirement: Long-running memory stability
A `/tv/**` route SHALL sustain multi-day continuous rendering without unbounded memory growth. The automated scheduled verification pipeline SHALL compile all required workspace domain and engine dependencies before building the production web preview, guaranteeing the headless Chromium soak measurement executes to completion and produces an evaluated report artifact.

#### Scenario: Multi-day soak does not leak
- **WHEN** a `/tv/**` route runs continuously in a headless browser for the duration of the soak-test
  window
- **THEN** measured memory usage does not grow unbounded over that window, and the automated pipeline uploads `tv-soak-report.json` with evaluation results

### Requirement: Organizer event branding
A `/tv/**` route SHALL support an organizer-supplied logo and accent color layered over the base
Broadcast Command Precision identity without altering core token contracts.

#### Scenario: Organizer branding does not override core state colors
- **WHEN** an organizer applies a custom accent color to a `/tv/**` route
- **THEN** the live/upcoming/destructive/positive-result state colors from `packages/design-tokens`
  remain visually distinguishable and unchanged

### Requirement: TV routes render without a display token
A TV/kiosk route SHALL render real tournament content and remain rendered when requested with no
display token present, rather than requiring one to establish and reloading indefinitely if it cannot.

#### Scenario: Opening a bare, bookmarked TV URL
- **WHEN** a TV route is requested with no `token` query parameter
- **THEN** the page SHALL render the tournament's real current state and SHALL NOT reload or navigate to
  a blank page while waiting for a realtime connection that will never establish

#### Scenario: A display token is present
- **WHEN** a TV route is requested with a valid display token
- **THEN** the page SHALL upgrade to realtime updates on top of the same base rendering

### Requirement: TV routes are isolated from control-panel session state
A TV/kiosk route's rendering SHALL NOT depend on, or be redirected by, any control-panel
authentication/session state.

#### Scenario: A stale admin session cookie is present in the same browser
- **WHEN** a TV route is requested by a browser that also holds an expired or otherwise invalid
  control-panel session
- **THEN** the TV route SHALL still render normally and SHALL NOT redirect to `/control/login`

### Requirement: Broadcast-overlay visual presentation
A TV surface SHALL present a persistent status bar, a dominant focal panel, and a secondary panel
rotating through tournament statistics and highlights, styled per the "Broadcast Command Precision"
token contract (chamfered card geometry, condensed display typography for scores/headlines, monospace
telemetry, club emblems, and LIVE/UPCOMING/FINAL badge language with functional, non-color-only state
cues).

#### Scenario: A finished tournament's TV view
- **WHEN** a tournament has no live match because it is fully finished
- **THEN** the dominant focal panel SHALL present the champion (club emblem, name, final record) rather
  than an empty or unstyled state

#### Scenario: Rotating statistics panel
- **WHEN** a TV route is displayed for an extended period
- **THEN** the secondary panel SHALL rotate through at least standings and top statistical performers on
  a visible timer, and SHALL respect a reduced-motion preference by slowing or disabling that rotation

#### Scenario: Club branding on team references
- **WHEN** a team/club is referenced anywhere on a TV surface
- **THEN** that club's emblem SHALL be shown alongside its name, when the club has one uploaded

### Requirement: The kiosk's dominant focal panel uses its available height
The TV kiosk's dominant focal-match panel SHALL size and populate its content to use the panel's
available height, rather than leaving a majority of it empty above a fixed-height container.

#### Scenario: The focal panel has no large empty area
- **WHEN** the TV kiosk renders its dominant focal panel for an in-progress match
- **THEN** the panel's content extends to use its available height, with no more than a small,
  intentional margin remaining below the lowest content element

### Requirement: A non-overlay TV surface carries the tournament's discipline backdrop
A TV surface rendered in a non-overlay presentation SHALL render the tournament's own discipline
background imagery, blurred and at the same low opacity the public surfaces use, over the broadcast
ink base. An overlay presentation SHALL NOT render that imagery: a transparent overlay stays
transparent, and a solid key colour stays solid.

#### Scenario: A venue kiosk shows the discipline's own imagery
- **WHEN** a TV kiosk route renders for a tournament whose discipline ships background imagery
- **THEN** that imagery renders blurred behind the kiosk content, over the ink base

#### Scenario: An overlay presentation stays keyable
- **WHEN** a TV route renders in the lower-third overlay presentation, with or without a requested key
  colour
- **THEN** no discipline imagery is rendered, and the background remains transparent or the solid key
  colour as requested

### Requirement: TV surfaces present the tournament ticker at broadcast scale
A TV surface SHALL present the same tournament ticker as the public pages, sized for reading at
distance rather than at arm's length, and SHALL honour a reduced-motion preference the same way.

#### Scenario: The ticker renders on a venue display
- **WHEN** a TV kiosk route is displayed for a tournament with live matches
- **THEN** the ticker renders with the tournament's current results at the surface's own type scale

#### Scenario: An overlay presentation does not carry the ticker
- **WHEN** a TV route is requested in the lower-third overlay presentation
- **THEN** the ticker is not rendered, since that presentation exists to leave the frame clear

### Requirement: Broadcast TV styling is token-backed and readable over video
TV display and overlay components SHALL consume declared CopaLibre tokens for their reusable styling.
They SHALL preserve title-safe layout, readable scrims over video, explicit state cues, and
reduced-motion-safe feedback; chroma-key values remain an explicit rendering exception.

#### Scenario: A TV overlay renders over live video
- **WHEN** a broadcast overlay displays score or state information over a video source
- **THEN** its text remains readable through an approved panel or scrim, state is not colour-only, and
  the component does not rely on ornamental glow for legibility

#### Scenario: A TV stylesheet declares a value
- **WHEN** `tv-broadcast.css` or a TV component declares colour, border, radius, or motion
- **THEN** the value resolves to a declared token, except a chroma-key value registered as an explicit
  rendering exception

### Requirement: Reusable TV presentation is owned by a TV UI tier
A TV presentation pattern used by more than one broadcast route SHALL be composed from an owned TV UI
component rather than duplicated stylesheet rules. Relocated TV components SHALL preserve title-safe
layout, readable scrims over video, non-colour-only state cues, and their registered chroma-key
exception.

#### Scenario: A TV component is reused
- **WHEN** a TV presentation pattern appears in more than one broadcast route
- **THEN** it is composed from an owned TV UI component rather than duplicated bespoke stylesheet rules

#### Scenario: A TV component is relocated into the tier
- **WHEN** an existing TV component moves into the owned tier
- **THEN** its overlay remains readable over video, its state cues remain non-colour-only, and it
  introduces no undeclared token

### Requirement: Reusable `ResponsiveTimestamp` Atom
The system SHALL provide a reusable, restylable `ResponsiveTimestamp` atom component that renders kickoff, event, or log time relative to the viewing date in the organization's time zone across TV broadcast, public spectator, and operator control surfaces, naming yesterday, today and tomorrow with the language's own relative-day word. It SHALL also support a relative-time format for feeds that intentionally show elapsed time rather than a clock time.

#### Scenario: Same-day timestamp calculation
- **WHEN** a scheduled or recorded timestamp occurs on the current viewing date
- **THEN** `ResponsiveTimestamp` outputs the language's word for today and the localized hour and minute (e.g. `Hoy 14:30`) in an accessible `<time datetime="...">` element.

#### Scenario: Next-day timestamp calculation
- **WHEN** a scheduled timestamp occurs on the next calendar date in the organization's time zone
- **THEN** `ResponsiveTimestamp` outputs the language's word for tomorrow and the time (e.g. `Mañana 08:30`).

#### Scenario: Different-day timestamp calculation
- **WHEN** a scheduled or recorded timestamp occurs more than one calendar day away
- **THEN** `ResponsiveTimestamp` outputs the localized abbreviated day, month, and time (e.g. `02-Nov 14:30`).

#### Scenario: Relative-time rendering for an activity feed
- **WHEN** `ResponsiveTimestamp` is used with `format="relative"`
- **THEN** it outputs elapsed time relative to now (e.g. "5 minutes ago") in an accessible `<time datetime="...">` element, matching the operator dashboard's existing activity-feed convention.

### Requirement: Entrant Name Responsive Fallback
The system SHALL render an entrant's or club's name so that it adaptively falls back to its official 3/4-letter abbreviation whenever container space is constrained, eliminating ellipsis (`...`) truncation, across all tournament surfaces including TV broadcast.

#### Scenario: Constrained container layout
- **WHEN** container width cannot fit the full entrant name
- **THEN** the rendered name switches to the official abbreviation while retaining the full name in an accessible `title` attribute.

#### Scenario: Unconstrained container layout
- **WHEN** container width accommodates the full entrant name
- **THEN** the full name renders, with optional crest or monogram support.

### Requirement: Reusable `ResponsivePlayerName` Atom
The system SHALL provide a reusable, restylable `ResponsivePlayerName` atom that adaptively renders player/person identities across four responsive width tiers based on available container space:
1. Tier 1 (Full): `[Flag] [First Name] [Last Name]` (e.g. `[ARG] Sebastian Dieguez`)
2. Tier 2 (Medium): `[First Name] [Last Name]` (e.g. `Sebastian Dieguez`)
3. Tier 3 (Compact): `[Initial]. [Last Name]` (e.g. `S. Dieguez`)
4. Tier 4 (Minimal): `[Initial]. [Initial].` (e.g. `S. D.`)

#### Scenario: Full container width
- **WHEN** container width accommodates the complete representation
- **THEN** `ResponsivePlayerName` renders nationality flag icon, first name, and last name.

#### Scenario: Progressively constrained container widths
- **WHEN** container space narrows through medium, compact, and minimal thresholds
- **THEN** `ResponsivePlayerName` gracefully degrades to `First Last`, `F. Last`, and `F. L.` respectively, retaining full name and nationality in `title` and `aria-label`.

#### Scenario: Nationality not available
- **WHEN** no nationality code is supplied for a person
- **THEN** `ResponsivePlayerName` renders the name tiers with no flag and no layout gap, rather than a broken or placeholder icon.

### Requirement: Person-Granularity Table Rows Carry Name, Abbreviation, and Nationality
A person-granularity table projection row SHALL report the actor's resolved display name, tournament-scoped abbreviation (when the actor is a team), and nationality code (when the actor is a person), so that public and TV consumers of the same projection can render responsive team and player identities without a second lookup.

#### Scenario: Player ranking row exposes nationality
- **WHEN** a stage's player-ranking table projection includes a roster member whose match-roster snapshot recorded a nationality
- **THEN** that row's response carries the nationality code, and any consumer of the same projection (standings table, TV top-performers view) can render a flag from it.

#### Scenario: Team ranking row exposes name and abbreviation end to end
- **WHEN** a stage's team-ranking table projection is read through either the operator or the public table route
- **THEN** each row's response carries the resolved entrant name and, when configured, its tournament-scoped abbreviation.

### Requirement: Prominent TV Match Spotlight Emblems
The TV broadcast match spotlight SHALL render high-contrast, prominent team emblems, with the primary home team emblem sized at least 120x120px on the left side.

#### Scenario: Match spotlight layout
- **WHEN** a featured match is displayed on the TV broadcast kiosk
- **THEN** the left home emblem renders with minimum dimensions of 120x120px.

### Requirement: Pinned-match kiosk shows recorded match events
The pinned-match kiosk route (`/tv/{organization}/tournaments/{tournament}/stages/{stage}/matches/{match}`)
SHALL show the match's recorded goal and card events — at minimum the scoring/carded entrant, the
player, and the minute — alongside the score, whenever the match has recorded events. A match with no
recorded events SHALL show no ticker, rather than an empty or placeholder one.

#### Scenario: Pinned match with recorded events shows a ticker
- **WHEN** the pinned-match kiosk route renders a match that has recorded goal or card events
- **THEN** the screen shows those events (entrant, player, minute) alongside the score

#### Scenario: Pinned match with no recorded events shows no ticker
- **WHEN** the pinned-match kiosk route renders a match with no recorded events
- **THEN** the screen shows the score without an empty or placeholder ticker section

### Requirement: Kiosk and overlay routes report a finished tournament's actual state
Any `/tv/**` route variant (kiosk, pinned-match, or either overlay mode) rendering a tournament whose
every match is either finalized or forfeited (a `not-required` match, if any, does not block this)
SHALL show that tournament's status badge and match ticker consistent with that finished state, never
the scheduled/upcoming default a route falls back to when its match data is unexpectedly empty.

#### Scenario: A finished tournament's overlay does not show a scheduled badge
- **WHEN** any `/tv/**` route variant renders a tournament whose matches are all finalized
- **THEN** its status badge reflects the finished state, not the scheduled/upcoming default

#### Scenario: A tournament decided partly by forfeit still shows as finished
- **WHEN** any `/tv/**` route variant renders a tournament where every match is finalized or forfeited,
  with at least one forfeited
- **THEN** its status badge and match ticker reflect the finished state, not the scheduled/upcoming
  default

### Requirement: TV match indicators reflect recorded discipline facts
A TV scorebug SHALL show possession only when the public live projection explicitly supplies a participating side, and each active timed penalty declared by that discipline. It SHALL not infer either marker from score, event names, or unrelated actions. Timed-penalty indicators SHALL update after event recording, manual timer resolution, and timer expiry without requiring a person to reload the display.

#### Scenario: Explicit possession is projected
- **WHEN** a live match projection explicitly identifies a participating entrant as holding possession
- **THEN** the TV scorebug identifies that entrant without claiming a possession percentage

#### Scenario: Timed penalty starts and ends
- **WHEN** a discipline-declared timed penalty is recorded for an entrant
- **THEN** the TV scorebug shows that entrant and the remaining time while the penalty is active, and removes the marker after expiry or authorized manual resolution

#### Scenario: No indicator facts exist
- **WHEN** the live projection omits possession or the match has no active timed penalty
- **THEN** the TV scorebug omits the corresponding indicator rather than showing a default or guessed value

### Requirement: Full-frame TV bracket presents published elimination matches
The full-frame TV kiosk and full overlay SHALL show a bracket section for an elimination stage using the published stage graph. It SHALL retain zone and round context, named pending sources, scores when published, and match state. Branch and round headings SHALL be names in the TV language, never raw branch identifiers. Lower-third overlays and stages without an elimination bracket SHALL not show bracket cards.

#### Scenario: Published bracket with unresolved slots
- **WHEN** the featured stage is an elimination stage with published bracket matches
- **THEN** the TV section displays matchup cards grouped by zone and round, with unresolved entrants identified by their source matches rather than blank or invented names

#### Scenario: Branch and round names in Spanish
- **WHEN** the TV language is Spanish and the bracket has a main branch and a placement branch
- **THEN** the headings read like "Copa Oro · Cuartos de final" and "Partidos de clasificación · 5º al 8º puesto", never "winners" or "placement"

#### Scenario: Non-elimination stage or unavailable bracket
- **WHEN** the featured stage is round robin or its bracket projection is unavailable
- **THEN** the TV keeps its other score and statistics sections without an empty bracket section or sample matchup cards

### Requirement: Broadcaster self-service portal
The system SHALL provide a dedicated self-service interface (`/control/tournaments/:id/broadcaster`) allowing authorized streamers and media operators to generate scoped broadcast display tokens and copy ready-to-use OBS Browser Source URLs without super-admin assistance.

#### Scenario: Streamer copies OBS overlay URL
- **WHEN** a streamer visits the broadcaster studio page for an active tournament or match
- **THEN** the system generates a scoped display token and provides a one-click button to copy the full OBS Browser Source URL with recommended resolution (1920x1080) and FPS settings (60fps)

#### Scenario: Overlay live preview
- **WHEN** a streamer configures their overlay on the broadcaster studio page
- **THEN** an embedded iframe renders the live overlay with a background picker (transparent, green chroma `#00FF00`, magenta `#FF00FF`, dark stadium) to preview layout before going live

### Requirement: Animated live event alerts in overlay mode
When rendered in an overlay mode (`?mode=overlay-scorebug`, `?mode=overlay-lower` or `?mode=overlay-full`), the broadcast surface SHALL dynamically render animated alert callouts for critical match events (such as goals, points, yellow/red cards, or penalties) received via real-time SSE stream, inside the graphics-safe area.

#### Scenario: Goal or scoring event triggers animated banner
- **WHEN** a `match.event-recorded` event with a score-altering or highlight action is received by an active overlay
- **THEN** the overlay displays an animated banner showing the scoring team crest, scorer player name, minute/clock, and new score line
- **AND** the banner automatically dismisses after 6 seconds without operator intervention

#### Scenario: Disciplinary card event triggers alert
- **WHEN** a card event (yellow card, red card) is recorded during the match
- **THEN** the overlay displays a graphic callout with the card color, player name, minute, and club emblem
- **AND** auto-dismisses after 5 seconds

#### Scenario: Reduced motion preference
- **WHEN** the browser environment or operating system specifies `prefers-reduced-motion: reduce`
- **THEN** event alert banners transition with simple opacity fading rather than sliding or bouncing keyframe animations

### Requirement: Multi-court TV kiosk presentation mode
The system SHALL support a multi-court grid mode (`?layout=multicourt` or `?grid=auto|2|4|6`) on tournament TV routes with one tile per court: its live match, else its earliest match whose kickoff is not in the past. A scheduled tile SHALL show the start time instead of a score. Live courts SHALL stay on screen and only other courts rotate. The grid SHALL carry the kiosk header and a page indicator when it rotates.

#### Scenario: Displaying 4 simultaneous matches in a 2x2 grid
- **WHEN** a TV route is loaded with `?layout=multicourt` and 4 matches are currently active on 4 courts
- **THEN** the screen renders a balanced 2x2 grid where each quadrant represents one court with its assigned court/pitch name, team emblems, score line, and running match clock

#### Scenario: Real-time score update on a specific court
- **WHEN** a score change occurs on Court 2 via SSE event
- **THEN** the Court 2 match card updates its score figures and pulses its indicator dot immediately without disrupting or re-rendering other court cards

#### Scenario: One tile per court
- **WHEN** six matches are scheduled today on court Aldo Cantoni and one on court Huarpes
- **THEN** the grid shows one Aldo Cantoni tile with its next match and one Huarpes tile, never six Aldo Cantoni tiles

#### Scenario: A scheduled tile shows its start time
- **WHEN** a court's tile shows a match that has not started
- **THEN** the tile shows the match's start time where the score would be, and no 0-0

#### Scenario: Multi-page rotation for large venues
- **WHEN** more courts exist than the grid holds and one court has a live match
- **THEN** the live court stays on every page while the other slots rotate on a 20-second interval, respecting `prefers-reduced-motion` settings, and the page indicator shows the current page

### Requirement: Root TV kiosk launcher and display configuration

The system SHALL serve an interactive kiosk launcher at `/tv` in a floating configuration panel
above a full-bleed background layer, which SHALL change in real time as the background selection
changes. The launcher SHALL offer every TV layout and overlay mode with a one-line description,
SHALL show the link it builds with a copy control and a live preview, SHALL persist the configuration
for display reboot, and SHALL default an overlay's background to transparent.

#### Scenario: Root TV route provides interactive kiosk launcher
- **WHEN** a user or kiosk device visits `/tv`
- **THEN** the page renders a floating kiosk launcher popup above a full-bleed background allowing
  selection of organization, tournament, view mode, background theme, and language rather than
  returning a 404

#### Scenario: Real-time background mutation beneath launcher popup
- **WHEN** an operator selects or changes a background style in the `/tv` launcher popup
- **THEN** the full-screen viewport layer behind the popup updates immediately in real-time to reflect
  the selected theme

#### Scenario: Kiosk launcher pre-fills persisted display settings
- **WHEN** a kiosk device that previously launched a TV display reloads `/tv`
- **THEN** the form inputs pre-populate with the previously selected configuration values, and a
  stored rotating-panel or bare overlay choice reopens as the kiosk or the scorebug

#### Scenario: Pinned-match view requires a selected match
- **WHEN** an operator selects the pinned-match view
- **THEN** the launcher presents stage and match selectors from the selected tournament and does not
  launch until a valid match is selected

#### Scenario: Pinned-match selection launches the existing match route
- **WHEN** an operator selects a stage and match in the pinned-match view
- **THEN** the launcher opens that match's existing TV route with the chosen language, presentation,
  and background parameters

#### Scenario: What the launcher configures

- **WHEN** an operator opens `/tv`
- **THEN** it offers organization alias, active tournament, a view (rotating kiosk, presentation,
  dashboard, multi-court grid, standings table, match list, pinned match, scorebug overlay, lower
  third overlay or full overlay), background style (transparent, blurred discipline background,
  neutral, chroma green, football grass, or basketball court), and interface language

#### Scenario: The pinned view adds stage and match

- **WHEN** an operator selects the pinned-match view
- **THEN** stage and match selectors appear

#### Scenario: Each view says what it produces
- **WHEN** an operator selects a view
- **THEN** a one-line description of what that view shows and over which ground appears with the
  selection

#### Scenario: Overlays default to transparent
- **WHEN** an operator selects an overlay view without having chosen a background
- **THEN** the background is transparent and the launch link carries `bg=transparent`

#### Scenario: The link is shown, copied and previewed
- **WHEN** the configuration is complete
- **THEN** the launcher shows the final link read-only, copies it on request and announces the copy,
  and renders a scaled 16:9 preview of that link

#### Scenario: Transparent overlays composite cleanly

- **WHEN** an overlay is launched with a transparent background
- **THEN** its transparent output suits browser-source compositing

### Requirement: Universal background composition across all TV screens

The TV broadcast layout SHALL decouple background rendering from overlay modes, so that any TV
screen and layout mode can be combined with any supported background style.

#### Scenario: Kiosk screen renders with selected background query
- **WHEN** any `/tv/**` screen is requested with a `?bg=` or `?background=` parameter (e.g.
  `?bg=court` or `?bg=chroma`)
- **THEN** the TV layout renders that background style behind the screen content, regardless of whether
  the route is a full kiosk dashboard or a pinned match view

#### Scenario: Blurred discipline background is applied to arbitrary TV screens
- **WHEN** a TV route is requested with `?bg=discipline`
- **THEN** the TV layout renders the blurred, subtle atmospheric discipline backdrop image matching the
  tournament's declared discipline

#### Scenario: Every layout takes every background

- **WHEN** a TV surface renders as the full dashboard, multi-court grid, pinned match, standings
  table, lower third or full overlay
- **THEN** it can use `bg=discipline` (blurred discipline imagery), `bg=neutral` (dark surface),
  `bg=chroma` (solid chroma key), `bg=football` (turf green), `bg=court` (hardwood) or
  `bg=transparent` (alpha channel)

### Requirement: TV surfaces present each zone of a mixed-format stage by its effective format

A full-frame TV surface SHALL present a stage whose zones play different formats zone by zone, each
by its effective format, and SHALL NOT interleave rows of different zones in one table. A stage
whose zones all play the stage's own format, and a stage without declared zones, SHALL render
exactly as before. The lower-third overlay SHALL be unchanged.

#### Scenario: Two league zones show two headed tables
- **WHEN** the kiosk shows the standings of a stage with two table-producing zones
- **THEN** each zone renders as its own table headed by that zone's name
- **AND** no row of one zone appears in the other zone's table

#### Scenario: A league zone beside knockout zones has a fixtures view
- **WHEN** a stage has knockout zones and one league zone
- **THEN** the bracket view draws the knockout zones only
- **AND** the league zone's matches are available as a view grouped by round, with each match's state and score

#### Scenario: A uniform stage is unchanged
- **WHEN** every zone plays the stage's own format, or the stage declares no zones
- **THEN** the standings tab and bracket view render as they did before zone formats could differ

#### Scenario: How each zone appears

- **WHEN** a mixed-format stage is shown
- **THEN** every table-producing zone appears as its own standings table headed by the zone's name,
  every elimination zone appears in the bracket view, and a league zone lists its matches grouped by
  round

### Requirement: TV club emblems resolve through the same-origin club emblem route
A TV surface SHALL request a club's emblem from the same-origin club emblem route built from the club's identifier, SHALL NOT build image URLs from an object identifier, and SHALL show the club's monogram when the club has no emblem or the request fails.

#### Scenario: Standings, spotlight, performers and the recap show emblems
- **WHEN** the kiosk shows standings, the match spotlight, the performers view or the champion recap for clubs that have emblems
- **THEN** each emblem image loads from the club emblem route

#### Scenario: A missing emblem shows a monogram
- **WHEN** a club has no emblem or its request fails
- **THEN** the surface shows the club's abbreviation instead of a broken image

### Requirement: The TV recap of a finished tournament names the resolved champions
When every match of a tournament is final and the tournament has resolved winners, the kiosk's recap SHALL present each resolved zone's champion or co-champions under the zone's name, and SHALL NOT present a standings leader of an earlier stage as the tournament's champion. A tournament without resolved winners (such as a single league) MAY present its first-ranked entrant as champion.

#### Scenario: Three cups show three champions
- **WHEN** a finished tournament has resolved winners for three zones of its last stage
- **THEN** the recap shows each zone's champion headed by that zone's name

#### Scenario: A group-stage leader is not the champion
- **WHEN** the first stage's standings leader did not win a final
- **THEN** the recap does not name that entrant as champion

#### Scenario: A league tournament keeps its champion
- **WHEN** a finished tournament is one league with no elimination stage
- **THEN** the recap names the first-ranked entrant as champion

### Requirement: TV surfaces show formatted dates and a labelled status
No TV surface SHALL print a machine timestamp. Dates and times SHALL render through the shared timestamp atom in the viewer's language and the organization's time zone. The header of a finished tournament SHALL show the date of its last match, without a ticking clock; the header of a live tournament SHALL show a labelled wall clock without seconds, and no TV surface SHALL show the wall clock where a match's game clock belongs.

#### Scenario: The ticker shows a readable date
- **WHEN** the ticker lists a match with a kick-off time
- **THEN** the date reads as a localized date and time, not as an ISO string

#### Scenario: A finished tournament has no ticking clock
- **WHEN** every match is final
- **THEN** the header shows the finish date and no running clock

#### Scenario: The scorebug never shows the time of day

- **WHEN** the overlay shows a match that has no clock
- **THEN** its clock slot shows the segment label or nothing, never the wall clock

### Requirement: Every TV route keeps the same outer margin
Every TV route and panel SHALL keep the same outer margin on all four sides, including the bottom edge.

#### Scenario: The bottom margin is present on the dashboard
- **WHEN** the rotating dashboard and the pinned-match route are shown at the same size
- **THEN** both leave the same margin below their lowest panel

### Requirement: Each TV view shows what it is named for
The `standings` view SHALL show the standings full-frame, the `matches` view the paged match list full-frame, and a pinned match SHALL show that match's own data and events whether or not it is finished. The champion recap SHALL appear only in the rotating dashboard of a finished tournament.

#### Scenario: Standings differ from the dashboard
- **WHEN** a finished tournament is opened with `view=standings`
- **THEN** the kiosk shows the standings, not the champion recap

#### Scenario: A finished pinned match shows its data
- **WHEN** a pinned match of a finished tournament is opened
- **THEN** the kiosk shows that match's score, sides and recorded events

### Requirement: A pinned match is identified by its stage ordinal
The pinned-match route SHALL resolve its match by the same stage ordinal the public match route uses, and overview and live match data SHALL carry that ordinal.

#### Scenario: Match 34 of stage 1 is found
- **WHEN** the pinned route for stage 1 and match 34 is opened for a stage with 36 matches
- **THEN** it shows the thirty-fourth match of the stage

#### Scenario: An unknown ordinal is reported
- **WHEN** the ordinal is beyond the stage's matches
- **THEN** the kiosk reports that the match does not exist instead of showing another view

### Requirement: The TV match list is compact
The TV match list SHALL render as a compact table showing two matches per row at broadcast size and SHALL page through long lists with the rotation.

#### Scenario: Seventy-two matches page
- **WHEN** a tournament has seventy-two matches
- **THEN** the list shows them two per row, several rows per page, advancing page by page

### Requirement: The kiosk refreshes from addresses that are served
The kiosk's client-side refreshes of live matches and of the featured stage's bracket SHALL request addresses that the deployed API or web application serves.

#### Scenario: A live refresh is answered
- **WHEN** the kiosk's refresh interval elapses
- **THEN** it requests the tournament's live matches at an address that answers with the live projection

### Requirement: The launcher names stages and pins a match for the overlay
The TV display launcher SHALL show each stage with its number and name and SHALL default to the stage of the live match, else of the next scheduled match, else the last stage. It SHALL list match choices by stage and zone or group with round, entrants, day and time in the organization's zone, court and state. Following a court and pinning a match SHALL be separate controls. The launcher SHALL use the TV typography and control styles.

#### Scenario: Stages have names
- **WHEN** the viewer opens the stage select for a tournament with a group stage and cups
- **THEN** each option shows its number and name

#### Scenario: The stage in play is preselected
- **WHEN** the group stage is finished and a cup match is live or scheduled next
- **THEN** the stage select opens on the cup stage

#### Scenario: A match option says when, where and in what state
- **WHEN** the viewer opens the match select
- **THEN** each option names the round, both sides (or what decides an undecided side), the day and
  time in the organization's time zone, the court and the match state

#### Scenario: The overlay view asks for a match
- **WHEN** the viewer selects an overlay view
- **THEN** a court control and a match control are shown, choosing one clears the other, and the
  launch link carries the chosen match or court

#### Scenario: The overlay may stay on the live match
- **WHEN** an overlay follows a court
- **THEN** the launch link names no match and the overlay shows the court's live match

#### Scenario: Two overlays, two matches
- **WHEN** two overlay links are launched with different matches
- **THEN** each overlay shows its own match

### Requirement: The public main menu links to the TV display launcher
The public site's main navigation SHALL include a "TV Streaming" link to the TV display launcher, carrying the page's language.

#### Scenario: The menu reaches the launcher
- **WHEN** a spectator opens the main menu of any public page
- **THEN** a TV Streaming link leads to the launcher in the page's language

### Requirement: The overlay shows only the match it was given
The broadcast overlay SHALL show the match named in its address and SHALL NOT choose an arbitrary match. An overlay addressed to a court MAY follow that court's live match. When the overlay has no match to show, the scorebug and the lower third SHALL paint nothing visible and SHALL expose the no-match state only as an accessible status and a `data-state` attribute.

#### Scenario: No match, no guess
- **WHEN** the overlay is opened without a match and without a court
- **THEN** it shows no match's score and paints no graphic, and its accessible status reads the
  no-match message

#### Scenario: No match is never painted on air
- **WHEN** a scorebug or lower third has no match to show
- **THEN** no "no match selected" text, empty strip or empty ticker is visible in the frame

#### Scenario: Two overlays show two matches
- **WHEN** two overlays are opened for different matches
- **THEN** each shows only its own match

#### Scenario: A court overlay follows its live match
- **WHEN** the overlay is addressed to a court that has a live match
- **THEN** it shows that match

#### Scenario: A court with nothing live stays clear
- **WHEN** the overlay is addressed to a court that has no live match
- **THEN** it paints nothing until a match on that court goes live

### Requirement: The overlay presents series and set state
For a match inside a series the overlay SHALL show the series state next to the score, and for a match played in sets it SHALL show the sets already played and the current one, with labels from the discipline descriptor in the viewer's language. A match with neither SHALL render as before.

#### Scenario: A best-of-three shows the series
- **WHEN** the overlay shows the second game of a best-of-three series
- **THEN** it shows games won by each side and the game number

#### Scenario: A set-based match shows its sets
- **WHEN** the overlay shows a match in its third set
- **THEN** it shows the two completed sets and the current one

### Requirement: The overlay names the segment in play by its place
The overlay SHALL name the segment in play with the viewer's language's ordinal and the discipline's label for the segment type ("2nd Half", "2da vuelta", "3er set"), counting among the segments of that type. A type the match plays once SHALL be named without a number.

#### Scenario: The second half
- **WHEN** the overlay shows a match in the second of two halves
- **THEN** it names the segment "2nd Half", in the viewer's language

#### Scenario: A lap is counted among laps
- **WHEN** the active segment is the second lap of a match that also played a half
- **THEN** it is named "2nd Lap", not "3rd Lap"

#### Scenario: A label without an ordinal is unchanged
- **WHEN** the match plays one segment of a type the discipline labels "Prórroga"
- **THEN** the overlay names it "Prórroga"

#### Scenario: A plain match is unchanged
- **WHEN** the match is neither in a series nor played in sets
- **THEN** the overlay renders as before

### Requirement: The segment label follows the language's case after the ordinal
In Spanish, Portuguese, Italian, French and Russian the label SHALL follow the ordinal in lower case, except a word written in capitals or with an inner capital, which keeps its case. English SHALL keep the label's title case, and German and Chinese SHALL keep the label as declared. The overlay SHALL paint the segment in the case it is written, not in capitals.

#### Scenario: The label follows the ordinal in lower case
- **WHEN** a Spanish overlay shows the second of two segments of a type the discipline labels "Tiempo"
- **THEN** it names the segment "2do tiempo"

#### Scenario: The segment is painted as written
- **WHEN** a Spanish overlay shows the third of several sets
- **THEN** the screen reads "3er set", not "3ER SET"

#### Scenario: An acronym keeps its case
- **WHEN** a Spanish overlay shows the second of two segments of a type the discipline labels "OT"
- **THEN** it names the segment "2do OT"

### Requirement: A portrait lower third keeps two rows
On a portrait frame the lower third SHALL use at most two rows, the score and the segment on the first and the series and sets on the second, none of them wrapping.

#### Scenario: A phone-shaped frame keeps two rows
- **WHEN** the lower third shows a series, sets and a segment in a portrait frame
- **THEN** the score and segment share one row, the series and sets another, and nothing wraps

### Requirement: TV surfaces apply a reschedule on its event

TV kiosk and multi-court surfaces SHALL apply a received reschedule event immediately rather than at
their next poll, showing the match leave its previous place and arrive at its new one, with its previous
time stated in text. Under a reduced-motion preference the change SHALL be instantaneous, with the same
text.

#### Scenario: A kiosk shows the move as it happens

- **WHEN** a kiosk shows today's matches and a listed match is moved to another court
- **THEN** the kiosk shows the match travelling to its new court and time within a second of the event,
  stating its previous time

#### Scenario: Reduced motion keeps the information

- **WHEN** the kiosk runs with a reduced-motion preference and a listed match is moved
- **THEN** the match appears at its new place with no animation, and its previous time is still stated

#### Scenario: Polling remains the safety net

- **WHEN** a kiosk misses an event and its replay window has expired
- **THEN** the next poll shows the current placement and rescheduled statement

### Requirement: TV offers kiosk, presentation and dashboard layouts over the same data

TV SHALL offer three layouts over the same data:
- a kiosk: results ticker, header with a large clock, focus match plus a tabbed rail;
- a live presentation: hero match with team sides, centre clock and event log, plus bracket path and
  standings;
- a multi-match dashboard: live cards beside a full-height standings rail, with upcoming matches in
  a compact full-width band below.

TV SHALL render dark and SHALL show no fabricated feed or telemetry chrome.

#### Scenario: Leading side

- **WHEN** one side leads in the presentation layout
- **THEN** that side has a cyan outline and a "Leading" label; on a draw neither side is marked

#### Scenario: Sport-specific indicator

- **WHEN** a discipline declares a possession indicator
- **THEN** it renders through the discipline indicator widget, and no core TV component hardcodes it

#### Scenario: Upcoming badge uses the shared semantic tone

- **WHEN** an upcoming match appears in the TV status bar, a match card or the results ticker
- **THEN** each "Programado" badge uses the amber `state-upcoming` tone with its text label

### Requirement: TV text stays legible at distance and never overlaps

At 1920×1080, TV SHALL render the score at 12vmin or more, the clock at 6vmin, team names at 3.5vmin, table body text at 2.2vmin and secondary text (metadata, captions, tab labels, the next-match strip) at 1.8vmin. A name that does not fit SHALL truncate with an ellipsis and keep its full text as an accessible name, never wrapping over neighbouring content. Tab labels SHALL NOT truncate.

#### Scenario: Distance legibility

- **WHEN** the kiosk renders at 1920×1080
- **THEN** the computed sizes of score, clock, team names, table text and secondary text meet their minimums

#### Scenario: Long names on the dashboard

- **WHEN** two live matches with the longest demo club names render two-up at 1280px in German
- **THEN** names truncate with an ellipsis, carry their full text as an accessible name, and do not
  overlap

#### Scenario: Tab labels fit

- **WHEN** the kiosk rail shows five tabs in German at 1920×1080
- **THEN** every tab label is shown in full

### Requirement: TV dashboard fits without manual scrolling

The dashboard SHALL place live matches and standings side by side and reserve a compact full-width band for upcoming matches. Standings that exceed the visible height SHALL rotate automatically in stable pages. At 1280×720 and 1920×1080, the dashboard SHALL NOT require manual scrolling.

#### Scenario: Dashboard fits supported TV sizes

- **WHEN** the dashboard renders at 1280×720 or 1920×1080
- **THEN** live matches, upcoming matches and the current standings page fit in the frame without document or panel scrolling
- **AND** standings rows that do not fit rotate automatically through pages

### Requirement: TV works on Chromium 100 and later

TV kiosk and overlay pages SHALL render their full layout on Chromium 100 and later. Where container
queries are unsupported (below Chromium 105), a media-query fallback layout SHALL apply, and the
chamfer SHALL degrade to square corners.

#### Scenario: Old kiosk browser

- **WHEN** the TV dashboard opens in Chromium 100
- **THEN** the score, clock, standings and ticker render in the fallback layout with no overflow

### Requirement: TV defaults to the organization language

TV SHALL use the organization's primary language when no language is requested.

#### Scenario: No lang

- **WHEN** a kiosk opens for a Spanish organization with no `lang`
- **THEN** the display is in Spanish

#### Scenario: Explicit lang

- **WHEN** the URL sets `lang=de`
- **THEN** the display is in German

### Requirement: TV islands hydrate without mismatch under any browser preference
Every client island on a `/tv/**` route SHALL produce, on its first client render, the same markup the server
rendered, whatever the browser's motion preference, language or time-zone data. Values only the browser knows
SHALL take effect after hydration. The production build SHALL raise no React hydration error on any TV route.

#### Scenario: Reduced motion does not break hydration
- **WHEN** a TV route opens in a browser that prefers reduced motion
- **THEN** the page raises no hydration error, and reduced motion takes effect after hydration (no rotation, no
  alert animation)

#### Scenario: The zone label agrees between server and client
- **WHEN** a TV dashboard shows the wall clock with its time-zone label
- **THEN** the server markup and the first client render carry the same label

#### Scenario: A rail tab responds once the page is interactive
- **WHEN** a viewer or a test clicks a rail tab after the island reports it has hydrated
- **THEN** the selected view shows and stays selected

### Requirement: A TV refresh keeps the matches the live projection does not list

A TV surface's periodic refresh SHALL lay the live projection over the matches it already holds and SHALL NOT replace them with the live projection alone. A match that leaves the live projection SHALL take its state and score from the matches view read in the same refresh.

#### Scenario: A pinned scheduled match survives a refresh

- **WHEN** the pinned route shows a scheduled match and the refresh interval elapses with no match live
- **THEN** the same match is still shown and the not-found state is not rendered

#### Scenario: The next match stays listed

- **WHEN** the kiosk lists the next scheduled matches and a refresh returns an empty live projection
- **THEN** those matches stay listed

#### Scenario: A finished match leaves the live projection

- **WHEN** a match that was live is absent from the next live response and the matches view reports it final
- **THEN** the surface shows it final with the matches view's score

### Requirement: The chroma key accepts a bare hex value

A TV route SHALL accept the `chroma` query value as six hexadecimal digits with or without a leading `#` and SHALL use it as that colour. Any other value SHALL be ignored.

#### Scenario: Bare hex

- **WHEN** an overlay is opened with `chroma=00ff00`
- **THEN** the background renders `#00ff00`

#### Scenario: Unsupported value

- **WHEN** an overlay is opened with `chroma=green`
- **THEN** the route renders its default background

### Requirement: TV surfaces show the live match's game clock

The scorebug, the overlay match bug, the pinned-match panel and each multicourt tile SHALL show a live match's game clock with its segment label, advancing while running and marked stopped when paused. On a screen that also shows the wall clock, the wall clock SHALL be labelled and SHALL render smaller than the score and the game clock.

#### Scenario: The overlay shows the game clock

- **WHEN** the overlay is opened for a match whose first segment has run 9 minutes 45 seconds
- **THEN** its match bug shows the score, "1er tiempo" and 09:45, advancing each second

#### Scenario: A paused clock reads as paused

- **WHEN** the referee pauses the clock
- **THEN** every TV surface showing that match stops its clock and shows it as stopped, in text and not by colour alone

#### Scenario: The wall clock is secondary on the kiosk

- **WHEN** the kiosk shows a live match
- **THEN** the header's wall clock carries its "Hora local" label and renders smaller than the match's score and game clock

### Requirement: The TV names a featured match by its competition context

A TV screen that features or pins a match SHALL name it by the same context the public match page uses: stage, explicit zone and group, and round name, with the match number secondary. It SHALL NOT identify the match by stage and match numbers alone.

#### Scenario: A pinned placement semi-final

- **WHEN** the TV pins match 5 of the cup stage, a Copa Oro 5th-to-8th placement semi-final
- **THEN** its header reads "Copas · Copa Oro · Semifinal 5º al 8º puesto" with the match number secondary, not "Etapa 2 · Partido 5"

### Requirement: TV event names and side fallbacks follow the TV language

Every TV event list, ticker and alert SHALL name a recorded event by its discipline label in the TV language through the discipline-label fallback chain, never by the descriptor's default text when a label in that language exists. A side with no name or abbreviation SHALL fall back to the catalogue's home or away word in the TV language.

#### Scenario: A Spanish TV lists goals

- **WHEN** a Spanish TV shows a pinned match with a goal and a direct free kick goal recorded
- **THEN** the events read "Gol" and "Gol de tiro libre directo", not "Goal" and "Direct free kick goal"

#### Scenario: An English TV with an unnamed side

- **WHEN** an English TV shows a match whose away side has no name or abbreviation yet
- **THEN** that side reads "Away", not "Visitante"

### Requirement: TV standings are grouped by group

TV standings SHALL render one block per group, headed by the group's name, inside each zone block, with each entrant ranked within its group, from the same ranking as the public table.

#### Scenario: Six groups on the kiosk

- **WHEN** the kiosk shows the standings of a stage with groups A to F
- **THEN** it draws six blocks headed Grupo A to Grupo F, each ranking its own entrants

### Requirement: TV lists mark delayed matches and never offer them as next

A TV surface SHALL label a scheduled match as delayed once 15 minutes have passed since its kickoff without it going live or final, and SHALL NOT present a delayed match as the next match.

#### Scenario: A kickoff passed unstarted

- **WHEN** a match scheduled for 13:00 is still scheduled at 13:20
- **THEN** TV lists show it as delayed and the next-match slot shows the following match instead

### Requirement: TV pieces state the tournament's progress from one status

Every TV route SHALL derive the tournament status from one function with four states: scheduled before any match is final, live while any match is live, in progress when at least one match is final and none is live, and finished when every match is final or forfeited. The header badge, the overlay badge and the facts tile SHALL use that status, and the in-progress badge SHALL read as the public site's in-progress wording.

#### Scenario: A started tournament between matches

- **WHEN** 48 of 72 matches are final and none is live
- **THEN** the header badge reads "En progreso", not "Programado"

#### Scenario: Before the first match

- **WHEN** no match is final or live
- **THEN** the header badge reads "Programado"

#### Scenario: The facts tile agrees with the list

- **WHEN** the kiosk shows a tournament with finished matches
- **THEN** the facts tile reports played-match facts and never a scheduled-match count of zero beside scheduled matches in the list

### Requirement: The featured match falls back to the next match, then the last result

When a TV screen is neither pinned to a match nor following a court and no match is live, the featured panel SHALL show the earliest scheduled match that is not delayed, with its sides, date, time and court. When none remains, it SHALL show the most recently finished match with its score and date, and when no match is finished, the most recently delayed match with its delayed label. It SHALL NOT show the first match of the list by position.

#### Scenario: Next match the evening before

- **WHEN** no match is live and the next match is tomorrow at 10:45 on court Aldo Cantoni
- **THEN** the featured panel shows that match's sides, its date and time, and Aldo Cantoni, with no score

#### Scenario: A kickoff a few minutes late is still next

- **WHEN** no match is live, the first match was scheduled for 10:00 and it is 10:03
- **THEN** the featured panel shows that match, because a match becomes delayed only 15 minutes after its kickoff

#### Scenario: No match remains to be played

- **WHEN** no match is live or scheduled in the future and some matches are final
- **THEN** the featured panel shows the latest finished match with its score and date

#### Scenario: The next-match strip lists only future matches

- **WHEN** the next-match strip is shown
- **THEN** it lists at most four scheduled matches that are not delayed, earliest first

### Requirement: Full-frame TV standings show every row and name their table

The `standings` view and the kiosk's standings tab SHALL show every standings row, paging through them in stable pages with a page indicator when they exceed the frame. Each table SHALL be headed by its stage name and, when the stage has several tables, its group or zone name. The full-frame view SHALL show the standings projection's declared columns in declared order as far as they fit, always including rank, club and points.

#### Scenario: Twenty-four teams on a venue screen

- **WHEN** `view=standings` renders a table of 24 teams at 1920x1080
- **THEN** every team appears on one of the pages, the page indicator reads "Página 1 de N", and no page leaves empty rows while later rows remain

#### Scenario: The table is named

- **WHEN** a stage has one table per group
- **THEN** each table is headed with the stage and group name, for example "Fase 1 · Grupo A"

### Requirement: The TV match list leads with what is next

The TV match list SHALL order matches in three blocks: live matches, then scheduled matches by kickoff ascending, then finished matches by kickoff descending. Each non-empty block SHALL start with a heading naming its state. Paging and the page indicator SHALL apply to the ordered list.

#### Scenario: The evening before the semi-finals

- **WHEN** no match is live, twelve are scheduled for tomorrow and forty-eight are final
- **THEN** the first page opens with the "Programado" heading and tomorrow's earliest matches, and the finished matches follow, latest first

### Requirement: Featured performers rank players on every TV route

Every TV route that offers the featured-performers tab SHALL rank players from the tournament's declared player-ranking layout. When the tournament declares none, the tab SHALL be labelled as a team ranking, and its rows SHALL use each club's full name or official abbreviation, never an ad hoc shortening.

#### Scenario: The pinned match shows the same top scorers

- **WHEN** a pinned-match screen and the tournament kiosk are open side by side
- **THEN** both "Figuras destacadas" tabs list the same players in the same order

#### Scenario: No player ranking declared

- **WHEN** a tournament declares no player-ranking layout
- **THEN** the tab reads "Mejores equipos" and lists clubs by points with full names

### Requirement: TV names an entrant without relying on hover

On TV surfaces an entrant abbreviation SHALL only render beside the club's crest or monogram, and a tooltip SHALL NOT count as showing the full name. Match-list metadata SHALL render on one line that truncates with an ellipsis and keeps its full text as the accessible name.

#### Scenario: Codes in the match list

- **WHEN** the TV match list shows Lomas de Rivadavia as "LOM"
- **THEN** the code sits beside the Lomas de Rivadavia crest

#### Scenario: Long metadata

- **WHEN** a match's stage, group, round, date and court do not fit the card's metadata line
- **THEN** the line ends with an ellipsis on one line and never wraps one word per line

### Requirement: TV rotations keep panels in place

Rotating TV content SHALL NOT move other panels: the ticker band and header SHALL keep a fixed block size, and the set of rail tabs SHALL be fixed at first render from the server-rendered data, so a later refresh never adds or removes a tab.

#### Scenario: A rotation does not shift the header

- **WHEN** the kiosk rail rotates from standings to performers
- **THEN** the header and featured panel keep the same position to the pixel

#### Scenario: A late tab does not reflow the rail

- **WHEN** a pinned-match screen has rendered and a live refresh or a bracket refresh arrives
- **THEN** the rail shows the same tabs, in the same order, before and after the refresh

### Requirement: A pinned-match rail shows that match's context

The pinned-match route SHALL offer, in order: the standings table of the match's group or zone when its stage has standings, its bracket path when it belongs to a bracket, featured performers, and each side's latest finished results in the tournament, at most three each. It SHALL NOT offer the tournament facts tile or the full match list.

#### Scenario: A cup semi-final

- **WHEN** a cup semi-final is pinned
- **THEN** the rail offers its bracket path, featured performers and both sides' latest results, and no tournament facts tile

### Requirement: The lower third names the match in full
The lower third SHALL show both crests and full names, with the abbreviation only when a name does not fit, the score, the competition and round, the court, the state and the segment or game clock in play. Before kickoff it SHALL show the kickoff day and time in the organization's time zone in place of a clock. It SHALL never show the wall clock.

#### Scenario: A live match in the lower third
- **WHEN** the lower third shows a live cup semi-final on court "Aldo Cantoni"
- **THEN** it shows both crests and names, the score, the competition and round, "Aldo Cantoni", the
  live state and the segment in play

#### Scenario: An upcoming match in the lower third
- **WHEN** the lower third shows a match that has not started
- **THEN** the score reads "–" and the kickoff day and time stand where the clock would be

#### Scenario: No wall clock in a broadcast graphic
- **WHEN** a scorebug or lower third shows a live match whose projection carries no game clock
- **THEN** it shows the segment name and no time of day

### Requirement: Overlay graphics stay inside the graphics-safe area
Every overlay graphic, alert banner included, SHALL stay inside an inset of 5 % of the frame width horizontally and 5 % of the frame height vertically.

#### Scenario: Safe area at 1080p
- **WHEN** a scorebug or lower third renders at 1920x1080
- **THEN** no part of the graphic lies within 96 px of the left or right edge or within 54 px of the
  top or bottom edge

### Requirement: Overlay graphics stay solid over a chroma key
On a chroma background, overlay graphics SHALL use only opaque fills and SHALL carry no shadow, glow or translucent edge.

#### Scenario: Keying leaves no fringe
- **WHEN** a scorebug or lower third renders with `bg=chroma`
- **THEN** its bands have opaque fills and no box shadow, so keying the chroma colour leaves no
  tinted fringe around the graphic

### Requirement: An overlay never shows an empty ticker
The scorebug and lower third SHALL render no ticker. The full overlay SHALL render the ticker with the same entries as the kiosk ticker, and SHALL omit the ticker rather than show its empty sentence when there are no entries.

#### Scenario: Results reach the full overlay ticker
- **WHEN** the full overlay renders for a tournament with finished matches
- **THEN** its ticker carries the same results as the kiosk ticker

#### Scenario: A scorebug has no ticker
- **WHEN** the scorebug overlay renders
- **THEN** no ticker band and no "no matches to report" sentence is visible

### Requirement: TV shows declared match counters
The TV scorebug, the lower third and the pinned-match screen SHALL show each effective match counter per side, with the short label on compact graphics and the full label as the accessible name, as value or value of allowance. A counter at or past its warning value, or its allowance when no warning value is set, SHALL take the warning tone with a text cue. No core TV component SHALL hardcode a counter.

#### Scenario: Team fouls on the scorebug
- **WHEN** the home side of a live match has four team fouls
- **THEN** the scorebug shows the counter's short label and 4 beside the home side, and its accessible
  name reads the full label and 4

#### Scenario: A counter reaches its warning value
- **WHEN** a side's `team-fouls` counter reaches its warning value
- **THEN** that counter shows the warning tone and a text cue, not colour alone

#### Scenario: A discipline without counters
- **WHEN** the match's discipline declares no match counters
- **THEN** no counter cluster and no empty space renders

#### Scenario: A recorded event updates the counter without a reload
- **WHEN** an event counted by a counter is recorded while the overlay is open
- **THEN** the counter updates from a projection refresh within the poll interval, without a reload

### Requirement: Broadcast TV live badges use Signal Cyan and never dispute red
Every `LIVE` status badge across `/tv/**` surfaces (`TvScorebug`, `TvFocalPanel`, `TvLowerThird`, `TvOverlayBug`, `TvPresentationLayout`, `TvMultiMatchDashboard`) SHALL render using Signal Cyan (`--cl-state-live` / `--cl-primary`) on an opaque dark or cyan-well surface with WCAG AA text contrast (>= 4.5:1), paired with the localized text label and live indicator dot. TV stylesheets SHALL NOT map `--cl-state-destructive` red onto live status badges.

#### Scenario: Live badges across TvDashboard share Signal Cyan styling
- **WHEN** `TvDashboard`, `TvScorebug`, `TvLowerThird`, or `TvOverlayBug` renders a match in `live` state
- **THEN** `.tv-scorebug__badge--live` resolves border and foreground accent from Signal Cyan (`--cl-state-live` / `--cl-primary`) with zero `--cl-state-destructive` red styling

### Requirement: Broadcast TV final badges use Confirm Green rather than Signal Cyan
`.tv-scorebug__badge--final` SHALL render with `--cl-state-positive` (Confirm Green) matching `.cl-badge--final` so Signal Cyan remains exclusively reserved for live, active, and focus cues per the One Signal Rule.

#### Scenario: Finished match on TV uses positive green tone
- **WHEN** `TvStatusBadge` renders with `tone="final"`
- **THEN** `.tv-scorebug__badge--final` uses `--cl-state-positive` and does not consume `--cl-primary` or `--tv-live-cyan`

### Requirement: Broadcast typography tokens resolve outside .tv-root-container
Minimum distance-legibility custom properties (`--tv-min-score-size`, `--tv-min-clock-size`, `--tv-min-team-name-size`, `--tv-min-table-body-size`) SHALL be defined at `:root` / `[data-surface="broadcast"]` and referenced with CSS fallback values inside `max(...)` expressions so `TvPresentationLayout`, `TvMultiMatchDashboard`, and standalone TV embeds never collapse to `16px`.

#### Scenario: TvPresentationLayout renders distance-legible score without .tv-root-container
- **WHEN** `TvPresentationLayout` is rendered inside `[data-surface="broadcast"]` at `1440×900` without an ancestor `.tv-root-container`
- **THEN** computed `font-size` of `.tv-score-center__digits` is at least `56px` (`3.5rem`) and never falls back to `16px`

### Requirement: TV dashboard displays one authoritative live clock
`TvDashboard` SHALL NOT duplicate the active match clock simultaneously in both `TvScorebug` and `TvFocalPanel`.

#### Scenario: Single live clock on TvDashboard
- **WHEN** `TvDashboard` renders a live featured match at `1440×900`
- **THEN** the match clock appears in one authoritative location rather than repeating in both `TvScorebug` and `TvFocalPanel`
