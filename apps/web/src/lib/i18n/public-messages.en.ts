import { defineMessages } from './define-messages.ts';

/**
 * Every public-web interface string, keyed by a stable ID. English is
 * the catalog's default/source language — `defaultMessage` here is also what
 * `react-intl` falls back to for any locale missing a translation.
 *
 * Unlike the control panel's catalog, nothing here is consumed by
 * `useIntl()`/`<FormattedMessage>` — these pages are server-rendered static
 * HTML, not a `client:only` React app. `.astro` frontmatter formats these
 * descriptors at build time via `publicIntl()` (see `public-intl.ts`); the
 * one hydrated island, `LiveMatchHero.tsx`, receives its already-formatted
 * string as a plain prop instead of importing this catalog itself.
 */
export const messages = defineMessages({
  pageHeaderLoading: {
    id: 'publicWeb.pageHeader.loading',
    defaultMessage: 'Loading page heading',
  },
  interactionNoLive: { id: 'publicWeb.interaction.noLive', defaultMessage: 'No live matches' },
  interactionNextKickoff: {
    id: 'publicWeb.interaction.nextKickoff',
    defaultMessage: 'Next match: {time}',
  },
  interactionSeeSchedule: {
    id: 'publicWeb.interaction.seeSchedule',
    defaultMessage: 'Check the schedule for upcoming matches.',
  },
  interactionViewMatches: {
    id: 'publicWeb.interaction.viewMatches',
    defaultMessage: 'View matches',
  },
  interactionBrowseOrganizations: {
    id: 'publicWeb.interaction.browseOrganizations',
    defaultMessage: 'Browse organizations',
  },
  sideSourceWinner: { id: 'publicWeb.sideSource.winner', defaultMessage: 'Winner of {match}' },
  sideSourceLoser: { id: 'publicWeb.sideSource.loser', defaultMessage: 'Loser of {match}' },
  sideSourceWinnerShort: { id: 'publicWeb.sideSource.winnerShort', defaultMessage: 'W {match}' },
  sideSourceLoserShort: { id: 'publicWeb.sideSource.loserShort', defaultMessage: 'L {match}' },
  sideSourceAwaiting: { id: 'publicWeb.sideSource.awaiting', defaultMessage: 'Awaiting {source}' },
  sideSourceRound: {
    id: 'publicWeb.sideSource.round',
    defaultMessage: 'Round {round}, match {position}',
  },
  sideSourceRoundShort: {
    id: 'publicWeb.sideSource.roundShort',
    defaultMessage: 'R{round}·{position}',
  },
  sideSourceMatch: { id: 'publicWeb.sideSource.match', defaultMessage: 'Match {position}' },
  sideSourceMatchShort: { id: 'publicWeb.sideSource.matchShort', defaultMessage: 'M{position}' },
  sideSourceFinal: { id: 'publicWeb.sideSource.final', defaultMessage: 'Final' },
  sideSourceFinalShort: { id: 'publicWeb.sideSource.finalShort', defaultMessage: 'F' },
  sideSourceSemiFinal: {
    id: 'publicWeb.sideSource.semiFinal',
    defaultMessage: 'Semi-final {position}',
  },
  sideSourceSemiFinalShort: {
    id: 'publicWeb.sideSource.semiFinalShort',
    defaultMessage: 'Semi {position}',
  },
  sideSourceQuarterFinal: {
    id: 'publicWeb.sideSource.quarterFinal',
    defaultMessage: 'Quarter-final {position}',
  },
  sideSourceQuarterFinalShort: {
    id: 'publicWeb.sideSource.quarterFinalShort',
    defaultMessage: 'Quarter {position}',
  },
  sideSourceUnknown: { id: 'publicWeb.sideSource.unknown', defaultMessage: 'Awaiting participant' },
  sideSourceSeed: { id: 'publicWeb.sideSource.seed', defaultMessage: 'Seed {seed}' },
  sideSourceBye: { id: 'publicWeb.sideSource.bye', defaultMessage: 'Bye' },
  sideSourceQualifierGroup: {
    id: 'publicWeb.sideSource.qualifierGroup',
    defaultMessage: '{rank} {group}',
  },
  sideSourceQualifierGroupNumber: {
    id: 'publicWeb.sideSource.qualifierGroupNumber',
    defaultMessage: 'Group {number}',
  },
  sideSourceQualifierBest: {
    id: 'publicWeb.sideSource.qualifierBest',
    defaultMessage: 'Best {rank}',
  },
  sideSourceQualifierNthBest: {
    id: 'publicWeb.sideSource.qualifierNthBest',
    defaultMessage: '{order} best {rank}',
  },
  sideSourceQualifierRunnerUp: {
    id: 'publicWeb.sideSource.qualifierRunnerUp',
    defaultMessage: 'runner-up',
  },
  sideSourceQualifier: {
    id: 'publicWeb.sideSource.qualifier',
    defaultMessage: 'Qualifier {number}',
  },
  sideSourceQualifierShort: {
    id: 'publicWeb.sideSource.qualifierShort',
    defaultMessage: 'Q{number}',
  },
  sideSourceOrdinal1: {
    id: 'publicWeb.sideSource.ordinal1',
    defaultMessage: '1st',
  },
  sideSourceOrdinal2: {
    id: 'publicWeb.sideSource.ordinal2',
    defaultMessage: '2nd',
  },
  sideSourceOrdinal3: {
    id: 'publicWeb.sideSource.ordinal3',
    defaultMessage: '3rd',
  },
  sideSourceOrdinalOther: {
    id: 'publicWeb.sideSource.ordinalOther',
    defaultMessage: '{n}th',
  },
  matchRescheduled: {
    id: 'publicWeb.match.rescheduled',
    defaultMessage: 'Rescheduled · was {time}{venue}',
  },
  bracketHighlightEntrant: {
    id: 'publicWeb.bracket.highlightEntrant',
    defaultMessage: 'Highlight path for {entrant}',
  },
  bracketHighlightHint: {
    id: 'publicWeb.bracket.highlightHint',
    defaultMessage:
      'Select an entrant to follow their path. Select again or press Escape to clear. Future matches show their possible winning route.',
  },
  // Layout chrome (layouts/PublicLayout.astro)
  layoutSkipToContent: { id: 'publicWeb.layout.skipToContent', defaultMessage: 'Skip to content' },
  layoutNavAriaLabel: { id: 'publicWeb.layout.navAriaLabel', defaultMessage: 'Main' },
  // the public header's own controls and destinations.
  headerOpenMenu: { id: 'publicWeb.header.openMenu', defaultMessage: 'Open the menu' },
  headerCloseMenu: { id: 'publicWeb.header.closeMenu', defaultMessage: 'Close the menu' },
  headerLanguage: { id: 'publicWeb.header.language', defaultMessage: 'Language' },
  headerTheme: { id: 'publicWeb.header.theme', defaultMessage: 'Theme' },
  headerThemeDark: { id: 'publicWeb.header.themeDark', defaultMessage: 'Dark' },
  headerThemeLight: { id: 'publicWeb.header.themeLight', defaultMessage: 'Light' },
  headerThemeSystem: { id: 'publicWeb.header.themeSystem', defaultMessage: 'System' },
  headerNavHome: { id: 'publicWeb.header.navHome', defaultMessage: 'Home' },
  headerNavTv: { id: 'publicWeb.header.navTv', defaultMessage: 'TV screens' },
  headerGlobalSection: { id: 'publicWeb.header.globalSection', defaultMessage: 'Platform' },
  headerTournamentSection: {
    id: 'publicWeb.header.tournamentSection',
    defaultMessage: 'Tournament',
  },
  headerTournamentOverview: {
    id: 'publicWeb.header.tournamentOverview',
    defaultMessage: 'Overview',
  },
  headerTournamentMatches: {
    id: 'publicWeb.header.tournamentMatches',
    defaultMessage: 'Matches',
  },
  headerTournamentStandings: {
    id: 'publicWeb.header.tournamentStandings',
    defaultMessage: 'Standings',
  },
  headerTournamentBrackets: {
    id: 'publicWeb.header.tournamentBrackets',
    defaultMessage: 'Brackets',
  },
  headerTournamentLive: { id: 'publicWeb.header.tournamentLive', defaultMessage: 'Live' },
  stageSwitcherLabel: {
    id: 'publicWeb.stageSwitcher.label',
    defaultMessage: 'Tournament stages',
  },
  stageSwitcherNext: {
    id: 'publicWeb.stageSwitcher.next',
    defaultMessage: 'View {stage}',
  },
  bracketScrollHint: {
    id: 'publicWeb.bracket.scrollHint',
    defaultMessage: 'Scroll to see the whole bracket',
  },
  headerTournamentTeams: { id: 'publicWeb.header.tournamentTeams', defaultMessage: 'Teams' },
  headerNavHelp: { id: 'publicWeb.header.navHelp', defaultMessage: 'Help' },
  headerNavApiReference: {
    id: 'publicWeb.header.navApiReference',
    defaultMessage: 'API reference',
  },
  headerControlPanel: { id: 'publicWeb.header.controlPanel', defaultMessage: 'Control panel' },
  layoutFooter: {
    id: 'publicWeb.layout.footer',
    defaultMessage: 'Published with CopaLibre — AGPL-3.0',
  },

  // Result-state labels (lib/result-state.ts)
  resultStateLive: { id: 'publicWeb.resultState.live', defaultMessage: 'Live' },
  resultStateDelayed: { id: 'publicWeb.resultState.delayed', defaultMessage: 'Delayed' },
  resultStateUpcoming: { id: 'publicWeb.resultState.upcoming', defaultMessage: 'Upcoming' },
  resultStateFinal: { id: 'publicWeb.resultState.final', defaultMessage: 'Final' },
  resultStateDisputed: { id: 'publicWeb.resultState.disputed', defaultMessage: 'Disputed' },
  resultStateWinner: { id: 'publicWeb.resultState.winner', defaultMessage: 'Won' },
  resultStateLoser: { id: 'publicWeb.resultState.loser', defaultMessage: 'Lost' },
  resultStateTbd: { id: 'publicWeb.resultState.tbd', defaultMessage: 'To be determined' },
  resultStateCancelled: { id: 'publicWeb.resultState.cancelled', defaultMessage: 'Cancelled' },

  // Result-reason badges (lib/bracket.ts, MatchNode.astro). `played` renders nothing.
  resultReasonAdministrativeLoss: {
    id: 'publicWeb.resultReason.administrativeLoss',
    defaultMessage: 'Administrative loss',
  },
  resultReasonWalkover: { id: 'publicWeb.resultReason.walkover', defaultMessage: 'Walkover' },
  resultReasonForfeitAbandonment: {
    id: 'publicWeb.resultReason.forfeitAbandonment',
    defaultMessage: 'Forfeit by abandonment',
  },
  resultReasonDisqualified: {
    id: 'publicWeb.resultReason.disqualified',
    defaultMessage: 'Disqualified',
  },
  resultReasonDidNotFinish: {
    id: 'publicWeb.resultReason.didNotFinish',
    defaultMessage: 'Did not finish',
  },

  // ResultLegend.astro
  legendHeading: { id: 'publicWeb.legend.heading', defaultMessage: 'Legend' },

  // RulesetBriefing.astro
  rulesetHeading: { id: 'publicWeb.ruleset.heading', defaultMessage: 'Rules' },
  rulesetValueYes: { id: 'publicWeb.ruleset.valueYes', defaultMessage: 'Yes' },
  rulesetValueNo: { id: 'publicWeb.ruleset.valueNo', defaultMessage: 'No' },
  rulesetFormatSingleElimination: {
    id: 'publicWeb.ruleset.format.singleElimination',
    defaultMessage: 'Single Elimination',
  },
  rulesetFormatDoubleElimination: {
    id: 'publicWeb.ruleset.format.doubleElimination',
    defaultMessage: 'Double Elimination',
  },
  rulesetFormatRoundRobin: {
    id: 'publicWeb.ruleset.format.roundRobin',
    defaultMessage: 'Round Robin',
  },
  rulesetFormatRoundRobinSingleLeg: {
    id: 'publicWeb.ruleset.format.roundRobinSingleLeg',
    defaultMessage: 'Round Robin (Single Leg)',
  },
  rulesetFormatRoundRobinHomeAway: {
    id: 'publicWeb.ruleset.format.roundRobinHomeAway',
    defaultMessage: 'Round Robin (Home & Away)',
  },
  rulesetFormatLeague: { id: 'publicWeb.ruleset.format.league', defaultMessage: 'League' },
  rulesetFormatSwiss: { id: 'publicWeb.ruleset.format.swiss', defaultMessage: 'Swiss' },
  rulesetFormatGauntlet: { id: 'publicWeb.ruleset.format.gauntlet', defaultMessage: 'Gauntlet' },
  rulesetFormatBracketGroups: {
    id: 'publicWeb.ruleset.format.bracketGroups',
    defaultMessage: 'Bracket Groups',
  },
  rulesetFormatCustomBracket: {
    id: 'publicWeb.ruleset.format.customBracket',
    defaultMessage: 'Custom Bracket',
  },
  rulesetFormatFfaBracket: {
    id: 'publicWeb.ruleset.format.ffaBracket',
    defaultMessage: 'FFA Bracket',
  },
  rulesetFormatFfaLeague: {
    id: 'publicWeb.ruleset.format.ffaLeague',
    defaultMessage: 'FFA League',
  },
  rulesetStageFormat: { id: 'publicWeb.ruleset.stageFormat', defaultMessage: '{stage}: {format}' },
  rulesetValueUnknown: {
    id: 'publicWeb.ruleset.valueUnknown',
    defaultMessage: 'Not available',
  },
  presentationEntrantUnknown: {
    id: 'publicWeb.presentation.entrantUnknown',
    defaultMessage: 'Unnamed entrant',
  },
  personHiddenAtRequest: {
    id: 'publicWeb.presentation.personHiddenAtRequest',
    defaultMessage: 'Player hidden at their request',
  },
  presentationActorSystem: {
    id: 'publicWeb.presentation.actorSystem',
    defaultMessage: 'System',
  },
  presentationActorDemoDataset: {
    id: 'publicWeb.presentation.actorDemoDataset',
    defaultMessage: 'Demo dataset loader',
  },
  presentationActorUser: {
    id: 'publicWeb.presentation.actorUser',
    defaultMessage: 'User',
  },
  rulesetTiebreakerPoints: {
    id: 'publicWeb.ruleset.tiebreaker.points',
    defaultMessage: 'Points',
  },
  rulesetTiebreakerScoreDifference: {
    id: 'publicWeb.ruleset.tiebreaker.scoreDifference',
    defaultMessage: 'Score difference',
  },
  rulesetTiebreakerGoalAverage: {
    id: 'publicWeb.ruleset.tiebreaker.goalAverage',
    defaultMessage: 'Goal average',
  },
  rulesetTiebreakerGoalsFor: {
    id: 'publicWeb.ruleset.tiebreaker.goalsFor',
    defaultMessage: 'Goals for',
  },
  rulesetTiebreakerGoalsAgainst: {
    id: 'publicWeb.ruleset.tiebreaker.goalsAgainst',
    defaultMessage: 'Goals against',
  },
  rulesetTiebreakerMatchesWon: {
    id: 'publicWeb.ruleset.tiebreaker.matchesWon',
    defaultMessage: 'Matches won',
  },
  rulesetTiebreakerSetsWon: {
    id: 'publicWeb.ruleset.tiebreaker.setsWon',
    defaultMessage: 'Sets won',
  },
  rulesetTiebreakerGamesWon: {
    id: 'publicWeb.ruleset.tiebreaker.gamesWon',
    defaultMessage: 'Games won',
  },
  rulesetTiebreakerHeadToHead: {
    id: 'publicWeb.ruleset.tiebreaker.headToHead',
    defaultMessage: 'Head-to-head',
  },

  // StandingsTable.astro
  standingsHeading: { id: 'publicWeb.standings.heading', defaultMessage: 'Standings' },
  standingsDefaultGroupLayout: {
    id: 'publicWeb.standings.defaultGroupLayout',
    defaultMessage: 'Group Standings',
  },
  standingsDefaultPlayerStatisticsLayout: {
    id: 'publicWeb.standings.defaultPlayerStatisticsLayout',
    defaultMessage: 'Player Statistics',
  },
  standingsCsvExport: {
    id: 'publicWeb.standings.csvExport',
    defaultMessage: 'Download CSV',
  },
  standingsQualificationColumn: {
    id: 'publicWeb.standings.qualificationColumn',
    defaultMessage: 'Qualification',
  },
  standingsPromotionOrderColumn: {
    id: 'publicWeb.standings.promotionOrderColumn',
    defaultMessage: 'Order',
  },
  standingsPromotionOrderHint: {
    id: 'publicWeb.standings.promotionOrderHint',
    defaultMessage:
      'Entry order into the cup under the qualification plan; it sets the bracket pairing',
  },
  standingsSeedTag: {
    id: 'publicWeb.standings.seedTag',
    defaultMessage: 'Order {seed}',
  },
  standingsPromotionLegend: {
    id: 'publicWeb.standings.promotionLegend',
    defaultMessage: 'Qualification bands',
  },
  standingsPromotionBandOrderRange: {
    id: 'publicWeb.standings.promotionBandOrderRange',
    defaultMessage: 'order {first}–{last}',
  },
  standingsGroupHeading: {
    id: 'publicWeb.standings.groupHeading',
    defaultMessage: '{group}',
  },
  standingsFullTable: {
    id: 'publicWeb.standings.fullTable',
    defaultMessage: 'View full standings',
  },
  standingsTableLayouts: {
    id: 'publicWeb.standings.tableLayouts',
    defaultMessage: 'Table layouts',
  },
  standingsMoreColumns: {
    id: 'publicWeb.standings.moreColumns',
    defaultMessage: 'More columns',
  },
  standingsColumnInfo: {
    id: 'publicWeb.standings.columnInfo',
    defaultMessage: 'About {column}',
  },
  standingsFilterByClub: {
    id: 'publicWeb.standings.filterByClub',
    defaultMessage: 'Filter by club',
  },
  standingsFilterClubLabel: {
    id: 'publicWeb.standings.filterClubLabel',
    defaultMessage: 'Club',
  },
  standingsTieBreaksHeading: {
    id: 'publicWeb.standings.tieBreaksHeading',
    defaultMessage: 'Tiebreaks',
  },
  standingsTieBreakLine: {
    id: 'publicWeb.standings.tieBreakLine',
    defaultMessage: '{above} ahead of {below} on {criterion}',
  },
  standingsColumnLegend: {
    id: 'publicWeb.standings.columnLegend',
    defaultMessage: 'Table abbreviations',
  },
  standingsCloseDialog: {
    id: 'publicWeb.standings.closeDialog',
    defaultMessage: 'Close dialog',
  },
  homePageTitle: {
    id: 'publicWeb.home.pageTitle',
    defaultMessage: 'CopaLibre — Tournament Operations',
  },
  homeOrganizationsLabel: {
    id: 'publicWeb.home.organizationsLabel',
    defaultMessage: 'Organizations',
  },
  homePageDescription: {
    id: 'publicWeb.home.pageDescription',
    defaultMessage:
      'Self-hosted, transparent tournament management for clubs, leagues, and federations.',
  },
  homeHeroTitle: {
    id: 'publicWeb.home.heroTitle',
    defaultMessage: 'CopaLibre',
  },
  homeHeroSubtitle: {
    id: 'publicWeb.home.heroSubtitle',
    defaultMessage: 'Self-hosted tournament operations.',
  },
  homeHeroDescription: {
    id: 'publicWeb.home.heroDescription',
    defaultMessage:
      'Independent, self-hostable competition operations with precision results, verifiable rulesets, and zero third-party lock-in.',
  },
  homeBadgeFreeSoftware: {
    id: 'publicWeb.home.badgeFreeSoftware',
    defaultMessage: 'AGPL-3.0 Free Software',
  },
  homeBadgeSovereign: {
    id: 'publicWeb.home.badgeSovereign',
    defaultMessage: 'Self-Hosted Sovereign',
  },
  homeBadgeDisciplines: {
    id: 'publicWeb.home.badgeDisciplines',
    defaultMessage: 'Config-Driven Disciplines',
  },
  homeEmptyHeading: {
    id: 'publicWeb.home.emptyHeading',
    defaultMessage: 'Ready for Competition',
  },
  homeEmptyLead: {
    id: 'publicWeb.home.emptyLead',
    defaultMessage: 'No public tournaments have been published yet on this instance.',
  },
  homeOperatorCardTitle: {
    id: 'publicWeb.home.operatorCardTitle',
    defaultMessage: 'Tournament Organizers',
  },
  homeOperatorCardBody: {
    id: 'publicWeb.home.operatorCardBody',
    defaultMessage:
      'Sign in to the Control Panel to create organizations, configure disciplines, seed brackets, and operate live matches.',
  },
  homeOperatorCta: {
    id: 'publicWeb.home.operatorCta',
    defaultMessage: 'Open Control Panel',
  },
  homeDocsCardTitle: {
    id: 'publicWeb.home.docsCardTitle',
    defaultMessage: 'Self-Hosting & Documentation',
  },
  homeDocsCardBody: {
    id: 'publicWeb.home.docsCardBody',
    defaultMessage:
      'Explore the operator handbook, configure external reverse proxies, or integrate with the REST API and CLI.',
  },
  homeDocsCta: {
    id: 'publicWeb.home.docsCta',
    defaultMessage: 'Read the Guides',
  },
  homeEmptySpectatorNotice: {
    id: 'publicWeb.home.emptySpectatorNotice',
    defaultMessage:
      'If you are a spectator or participant, check back once the organizers publish the competition schedule.',
  },
  standingsEmpty: {
    id: 'publicWeb.standings.empty',
    defaultMessage: 'Standings appear once the first match is played.',
  },
  standingsTeam: { id: 'publicWeb.standings.team', defaultMessage: 'Team' },
  standingsPlayed: { id: 'publicWeb.standings.played', defaultMessage: 'Played' },
  standingsPoints: { id: 'publicWeb.standings.points', defaultMessage: 'Pts' },
  standingsGrainSeries: {
    id: 'publicWeb.standings.grain.series',
    defaultMessage: 'This table counts one result per series.',
  },
  standingsGrainMatch: {
    id: 'publicWeb.standings.grain.match',
    defaultMessage: 'This table counts one result per played match.',
  },
  standingsColumnSeriesLabel: {
    id: 'publicWeb.standings.column.series.label',
    defaultMessage: 'Series',
  },
  standingsColumnSeriesShortLabel: {
    id: 'publicWeb.standings.column.series.shortLabel',
    defaultMessage: 'S',
  },
  // StandingsTable.astro's player quick-view dialog — its
  // fallback title, career-stats/history headings, and empty states reuse
  // PlayerProfileView.astro's own playerProfile* messages below, since both
  // present the same profile content.
  standingsPlayerDialogLoadingPlaceholder: {
    id: 'publicWeb.standings.playerDialog.loadingPlaceholder',
    defaultMessage: 'Loading player details...',
  },
  standingsPlayerDialogLoadingFetch: {
    id: 'publicWeb.standings.playerDialog.loadingFetch',
    defaultMessage: 'Loading...',
  },
  standingsPlayerDialogColumnTournament: {
    id: 'publicWeb.standings.playerDialog.columnTournament',
    defaultMessage: 'Tournament',
  },
  standingsPlayerDialogColumnTeam: {
    id: 'publicWeb.standings.playerDialog.columnTeam',
    defaultMessage: 'Team',
  },
  standingsPlayerDialogColumnRole: {
    id: 'publicWeb.standings.playerDialog.columnRole',
    defaultMessage: 'Role',
  },
  standingsPlayerDialogLoadError: {
    id: 'publicWeb.standings.playerDialog.loadError',
    defaultMessage: 'Unable to load player details.',
  },
  playerDialogViewProfile: {
    id: 'publicWeb.playerDialog.viewProfile',
    defaultMessage: 'View profile',
  },
  standingsTableSearchLabel: {
    id: 'publicWeb.standingsTable.searchLabel',
    defaultMessage: 'Search players',
  },
  standingsTableSearchPlaceholder: {
    id: 'publicWeb.standingsTable.searchPlaceholder',
    defaultMessage: 'Player name',
  },
  standingsTableColumnNumber: {
    id: 'publicWeb.standingsTable.columnNumber',
    defaultMessage: 'No.',
  },
  standingsTableSortedAscending: {
    id: 'publicWeb.standingsTable.sortedAscending',
    defaultMessage: 'Sorted ascending',
  },
  standingsTableSortedDescending: {
    id: 'publicWeb.standingsTable.sortedDescending',
    defaultMessage: 'Sorted descending',
  },

  // TournamentHero.astro
  heroLiveCount: { id: 'publicWeb.hero.liveCount', defaultMessage: '{count} live' },
  heroNoLiveMatches: { id: 'publicWeb.hero.noLiveMatches', defaultMessage: 'No live matches' },
  heroTournamentEmblemAlt: {
    id: 'publicWeb.hero.tournamentEmblemAlt',
    defaultMessage: '{name} emblem',
  },
  heroTournamentEmblemPlaceholderAlt: {
    id: 'publicWeb.hero.tournamentEmblemPlaceholderAlt',
    defaultMessage: 'No tournament emblem uploaded',
  },

  // BracketView.astro
  bracketRoundAriaLabel: {
    id: 'publicWeb.bracket.roundAriaLabel',
    defaultMessage: '{branch} — round {round}',
  },
  bracketRoundHeading: { id: 'publicWeb.bracket.roundHeading', defaultMessage: 'Round {round}' },
  bracketZoneHeading: { id: 'publicWeb.bracket.zoneHeading', defaultMessage: 'Zone {zone}' },
  bracketRoundQuarterfinals: {
    id: 'publicWeb.bracket.round.quarterfinals',
    defaultMessage: 'Quarter-finals',
  },
  bracketRoundSemifinals: {
    id: 'publicWeb.bracket.round.semifinals',
    defaultMessage: 'Semi-finals',
  },
  bracketRoundFinal: { id: 'publicWeb.bracket.round.final', defaultMessage: 'Final' },
  bracketBranchWinners: { id: 'publicWeb.bracket.branch.winners', defaultMessage: 'Main bracket' },
  bracketBranchLosers: {
    id: 'publicWeb.bracket.branch.losers',
    defaultMessage: "Losers' bracket",
  },
  bracketBranchGrandFinal: {
    id: 'publicWeb.bracket.branch.grandFinal',
    defaultMessage: 'Grand final',
  },
  bracketBranchPlacement: {
    id: 'publicWeb.bracket.branch.placement',
    defaultMessage: 'Placement games',
  },
  bracketAdvances: { id: 'publicWeb.bracket.advances', defaultMessage: 'Advances' },
  bracketOverallPlace: {
    id: 'publicWeb.bracket.overallPlace',
    defaultMessage: '{place, selectordinal, one {#st} two {#nd} few {#rd} other {#th}} overall',
  },
  // Unified placement vocabulary used across cards, brackets and reports.
  placementPlace: {
    id: 'publicWeb.placement.place',
    defaultMessage: '{place, selectordinal, one {#st} two {#nd} few {#rd} other {#th}} place',
  },
  placementPlaces: {
    id: 'publicWeb.placement.places',
    defaultMessage:
      '{from, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}–{to, selectordinal, one {#st} two {#nd} few {#rd} other {#th}} place',
  },
  placementFeeder: {
    id: 'publicWeb.placement.feeder',
    defaultMessage: '{places} ({position})',
  },
  placementZonePrefix: {
    id: 'publicWeb.placement.zonePrefix',
    defaultMessage: '{zone} · {placement}',
  },
  matchReportGameLinkLabel: {
    id: 'publicWeb.matchReport.gameLinkLabel',
    defaultMessage: '{game}: {home} {score} {away}',
  },
  matchReportGameNumber: {
    id: 'publicWeb.matchReport.gameNumber',
    defaultMessage: 'Game {number} of {total}',
  },
  matchReportGamesLabel: {
    id: 'publicWeb.matchReport.gamesLabel',
    defaultMessage: 'Games of this series',
  },
  matchReportStakeWinner: {
    id: 'publicWeb.matchReport.stakeWinner',
    defaultMessage: 'Winner plays {match}{when}',
  },
  matchReportStakeLoser: {
    id: 'publicWeb.matchReport.stakeLoser',
    defaultMessage: 'Loser plays {match}{when}',
  },
  matchReportStakePlace: {
    id: 'publicWeb.matchReport.stakePlace',
    defaultMessage: 'Decides {place}',
  },
  matchReportStakeChampion: {
    id: 'publicWeb.matchReport.stakeChampion',
    defaultMessage: 'Decides the {zone} champion',
  },
  // the bracket stage's own chrome, its key, and its textual view.
  bracketStageAriaLabel: { id: 'publicWeb.bracket.stageAriaLabel', defaultMessage: 'Bracket' },
  // jump-to-zone navigation, shown only when a stage has more than one zone.
  bracketZoneJumpAriaLabel: {
    id: 'publicWeb.bracket.zoneJumpAriaLabel',
    defaultMessage: 'Jump to a zone’s bracket',
  },
  bracketScrollAriaLabel: {
    id: 'publicWeb.bracket.scrollAriaLabel',
    defaultMessage: 'Bracket graph, scrolls sideways',
  },
  bracketLegendLabel: { id: 'publicWeb.bracket.legendLabel', defaultMessage: 'Bracket key' },
  bracketOutcomeAdvancing: {
    id: 'publicWeb.bracket.outcomeAdvancing',
    defaultMessage: 'Advancing',
  },
  bracketOutcomeEliminated: {
    id: 'publicWeb.bracket.outcomeEliminated',
    defaultMessage: 'Eliminated',
  },
  bracketOutcomePending: {
    id: 'publicWeb.bracket.outcomePending',
    defaultMessage: 'Not yet decided',
  },
  bracketOutlineHeading: {
    id: 'publicWeb.bracket.outlineHeading',
    defaultMessage: 'Rounds and branches',
  },
  bracketChampionshipTitle: {
    id: 'publicWeb.bracket.championshipTitle',
    defaultMessage: 'Final',
  },
  // MatchBracketContext.astro
  bracketContextAriaLabel: {
    id: 'publicWeb.bracket.contextAriaLabel',
    defaultMessage: 'This match in the bracket',
  },
  bracketContextViewFullLink: {
    id: 'publicWeb.bracket.contextViewFullLink',
    defaultMessage: 'View full bracket',
  },

  // BroadcastStatusPanel.astro
  broadcastStatusDisconnected: {
    id: 'publicWeb.broadcastStatus.disconnected',
    defaultMessage: 'Live updates are unavailable. This page shows the latest known results.',
  },

  // MatchCardGrid.astro
  matchGridHeading: { id: 'publicWeb.matchGrid.heading', defaultMessage: 'Matches' },
  matchGridEmpty: { id: 'publicWeb.matchGrid.empty', defaultMessage: 'No matches scheduled yet.' },

  // matches.astro / MatchCard.tsx
  matchesViewPageTitle: { id: 'publicWeb.matchesView.pageTitle', defaultMessage: 'Matches' },
  matchesViewFiltersDisclosureLabel: {
    id: 'publicWeb.matchesView.filtersDisclosureLabel',
    defaultMessage: 'Filter matches',
  },
  matchesViewFilterAll: { id: 'publicWeb.matchesView.filterAll', defaultMessage: 'All' },
  matchesViewFilterLive: { id: 'publicWeb.matchesView.filterLive', defaultMessage: 'Live' },
  matchesViewFilterUpcoming: {
    id: 'publicWeb.matchesView.filterUpcoming',
    defaultMessage: 'Upcoming',
  },
  matchesViewFilterFinal: { id: 'publicWeb.matchesView.filterFinal', defaultMessage: 'Final' },
  matchesViewFilterDay: { id: 'publicWeb.matchesView.filterDay', defaultMessage: 'Day' },
  matchesViewFilterDayAll: { id: 'publicWeb.matchesView.filterDayAll', defaultMessage: 'All' },
  matchesViewFilterDayToday: {
    id: 'publicWeb.matchesView.filterDayToday',
    defaultMessage: 'Today',
  },
  matchesViewFilterDayTomorrow: {
    id: 'publicWeb.matchesView.filterDayTomorrow',
    defaultMessage: 'Tomorrow',
  },
  matchesViewEmpty: {
    id: 'publicWeb.matchesView.empty',
    defaultMessage: 'No matches in this scope yet.',
  },
  matchesViewClockAriaLabel: {
    id: 'publicWeb.matchesView.clockAriaLabel',
    defaultMessage: 'Elapsed time: {time}',
  },
  matchesViewVenueAriaLabel: {
    id: 'publicWeb.matchesView.venueAriaLabel',
    defaultMessage: 'Venue: {venue}',
  },
  overviewVenuesHeading: {
    id: 'publicWeb.overview.venuesHeading',
    defaultMessage: 'Venues',
  },
  overviewVenueAddress: {
    id: 'publicWeb.overview.venueAddress',
    defaultMessage: 'Address',
  },
  overviewVenueCourtCount: {
    id: 'publicWeb.overview.venueCourtCount',
    defaultMessage: '{count, plural, one {# court} other {# courts}}',
  },
  standingsEntrantCount: {
    id: 'publicWeb.standings.entrantCount',
    defaultMessage: '{count, plural, one {# entrant} other {# entrants}}',
  },
  standingsTiebreakLine: {
    id: 'publicWeb.standings.tiebreakLine',
    defaultMessage: 'Tiebreakers: {list}',
  },
  matchesViewScheduledAtAriaLabel: {
    id: 'publicWeb.matchesView.scheduledAtAriaLabel',
    defaultMessage: 'Kickoff: {time}',
  },
  matchesViewLatestEventAriaLabel: {
    id: 'publicWeb.matchesView.latestEventAriaLabel',
    defaultMessage: 'Latest event: {event}',
  },
  matchesViewZoneGroupAriaLabel: {
    id: 'publicWeb.matchesView.zoneGroupAriaLabel',
    defaultMessage: 'Zone/group: {scope}',
  },
  matchesViewStageFilterAriaLabel: {
    id: 'publicWeb.matchesView.stageFilterAriaLabel',
    defaultMessage: 'Filter by stage',
  },
  matchesViewZoneFilterAriaLabel: {
    id: 'publicWeb.matchesView.zoneFilterAriaLabel',
    defaultMessage: 'Filter by zone',
  },
  matchesViewGroupFilterAriaLabel: {
    id: 'publicWeb.matchesView.groupFilterAriaLabel',
    defaultMessage: 'Filter by group',
  },
  matchesViewStateFilterAriaLabel: {
    id: 'publicWeb.matchesView.stateFilterAriaLabel',
    defaultMessage: 'Filter by match state',
  },
  scheduleColumnKickoff: {
    id: 'publicWeb.schedule.columnKickoff',
    defaultMessage: 'Kick-off',
  },
  scheduleColumnHome: {
    id: 'publicWeb.schedule.columnHome',
    defaultMessage: 'Home',
  },
  scheduleColumnScore: {
    id: 'publicWeb.schedule.columnScore',
    defaultMessage: 'Score',
  },
  scheduleDayMatchCount: {
    id: 'publicWeb.schedule.dayMatchCount',
    defaultMessage: '{count, plural, one {# match} other {# matches}}',
  },
  scheduleTimeZoneNote: {
    id: 'publicWeb.schedule.timeZoneNote',
    defaultMessage: 'Times: {zone} ({offset})',
  },
  scheduleTimeZoneNoteUtc: {
    id: 'publicWeb.schedule.timeZoneNoteUtc',
    defaultMessage: 'Times: {zone}',
  },
  scheduleDayHeading: {
    id: 'publicWeb.schedule.dayHeading',
    defaultMessage: '{relative} · {date}',
  },
  scheduleColumnAway: {
    id: 'publicWeb.schedule.columnAway',
    defaultMessage: 'Away',
  },
  scheduleColumnState: {
    id: 'publicWeb.schedule.columnState',
    defaultMessage: 'State',
  },
  scheduleColumnVenue: {
    id: 'publicWeb.schedule.columnVenue',
    defaultMessage: 'Venue',
  },
  matchesViewStageFilterTitle: {
    id: 'publicWeb.matchesView.stageFilterTitle',
    defaultMessage: 'Stage',
  },
  matchesViewZoneFilterTitle: {
    id: 'publicWeb.matchesView.zoneFilterTitle',
    defaultMessage: 'Zone',
  },
  matchesViewGroupFilterTitle: {
    id: 'publicWeb.matchesView.groupFilterTitle',
    defaultMessage: 'Group',
  },
  matchesViewStateFilterTitle: {
    id: 'publicWeb.matchesView.stateFilterTitle',
    defaultMessage: 'State',
  },
  matchesViewViewFilterTitle: {
    id: 'publicWeb.matchesView.viewFilterTitle',
    defaultMessage: 'View',
  },
  matchesViewViewFilterAriaLabel: {
    id: 'publicWeb.matchesView.viewFilterAriaLabel',
    defaultMessage: 'Choose how matches are shown',
  },
  matchesViewViewRows: {
    id: 'publicWeb.matchesView.viewRows',
    defaultMessage: 'Table',
  },
  matchesViewViewCards: {
    id: 'publicWeb.matchesView.viewCards',
    defaultMessage: 'Cards',
  },
  matchesViewPositionInGroup: {
    id: 'publicWeb.matchesView.positionInGroup',
    defaultMessage: '{group} — position #{position}',
  },
  matchesViewPosition: {
    id: 'publicWeb.matchesView.position',
    defaultMessage: 'Position #{position}',
  },
  matchesViewFullTraceHeading: {
    id: 'publicWeb.matchesView.fullTraceHeading',
    defaultMessage: 'Full standings comparator trace',
  },
  matchesViewSeeAll: {
    id: 'publicWeb.matchesView.seeAll',
    defaultMessage: 'See every match',
  },
  overviewNextMatches: {
    id: 'publicWeb.overview.nextMatches',
    defaultMessage: 'Next matches',
  },
  overviewLatestResults: {
    id: 'publicWeb.overview.latestResults',
    defaultMessage: 'Latest results',
  },
  overviewNowStripHeading: {
    id: 'publicWeb.overview.nowStripHeading',
    defaultMessage: 'Now',
  },
  overviewHonourBoardHeading: {
    id: 'publicWeb.overview.honourBoardHeading',
    defaultMessage: 'Honour board',
  },
  overviewFeaturedMatchHeading: {
    id: 'publicWeb.overview.featuredMatchHeading',
    defaultMessage: 'Featured match',
  },
  overviewStatusLine: {
    id: 'publicWeb.overview.statusLine',
    defaultMessage: '{stages}',
  },
  overviewStageFinished: {
    id: 'publicWeb.overview.stageFinished',
    defaultMessage: '{stage} finished',
  },
  overviewStageInPlay: {
    id: 'publicWeb.overview.stageInPlay',
    defaultMessage: '{stage}: {resolved} of {total}',
  },
  overviewOverallStandingsHeading: {
    id: 'publicWeb.overview.overallStandingsHeading',
    defaultMessage: 'Overall standings',
  },
  matchesViewVersus: { id: 'publicWeb.matchesView.versus', defaultMessage: 'vs' },
  matchesViewDensityToggleAriaLabel: {
    id: 'publicWeb.matchesView.densityToggleAriaLabel',
    defaultMessage: 'Switch view density',
  },
  matchesViewDetailedToggle: {
    id: 'publicWeb.matchesView.detailedToggle',
    defaultMessage: 'Detailed',
  },
  matchesViewCompactToggle: {
    id: 'publicWeb.matchesView.compactToggle',
    defaultMessage: 'Compact',
  },

  // SeriesStateBar.astro
  seriesAriaLabel: {
    id: 'publicWeb.series.ariaLabel',
    defaultMessage: 'Best of {bestOf} series: {home} to {away}',
  },
  seriesGameWonHome: {
    id: 'publicWeb.series.gameWonHome',
    defaultMessage: 'Game {number}: won by the home side',
  },
  seriesGameWonAway: {
    id: 'publicWeb.series.gameWonAway',
    defaultMessage: 'Game {number}: won by the away side',
  },
  seriesGameCurrent: {
    id: 'publicWeb.series.gameCurrent',
    defaultMessage: 'Game {number}: in progress',
  },
  seriesGameUpcoming: {
    id: 'publicWeb.series.gameUpcoming',
    defaultMessage: 'Game {number}: still to play',
  },
  seriesGameNotRequired: {
    id: 'publicWeb.series.gameNotRequired',
    defaultMessage: 'Game {number}: will not be played',
  },
  seriesPending: {
    id: 'publicWeb.series.pending',
    defaultMessage: 'Series undecided at {home}–{away}',
  },
  seriesDecided: { id: 'publicWeb.series.decided', defaultMessage: '{winner} won the series' },
  seriesAggregate: {
    id: 'publicWeb.series.aggregate',
    defaultMessage: 'On aggregate {home}–{away}',
  },

  // LiveMatchHero.tsx / LiveMatchClock.tsx / LiveMatchScoreboard.tsx
  liveUsingLastKnown: {
    id: 'publicWeb.live.usingLastKnown',
    defaultMessage: 'Showing the last known state.',
  },
  liveLastUpdated: {
    id: 'publicWeb.live.lastUpdated',
    defaultMessage: 'Updated at {time}',
  },
  liveClockStopped: {
    id: 'publicWeb.live.clockStopped',
    defaultMessage: 'Stopped',
  },
  liveClockAriaLabel: {
    id: 'publicWeb.live.clockAriaLabel',
    defaultMessage: '{segment}, {time}',
  },
  liveOpenMatch: {
    id: 'publicWeb.live.openMatch',
    defaultMessage: 'Open the match {home} against {away}',
  },

  // pages/[organization]/tournaments/[tournament].astro
  tournamentPageDescription: {
    id: 'publicWeb.tournamentPage.description',
    defaultMessage: 'Results, standings and rules for {tournament}.',
  },

  // pages/[organization]/tournaments/[tournament]/live.astro
  livePageTitle: { id: 'publicWeb.livePage.title', defaultMessage: 'Live' },
  livePageMatchup: {
    id: 'publicWeb.livePage.matchup',
    defaultMessage: '{home} vs {away}',
  },
  livePageBreadcrumb: { id: 'publicWeb.livePage.breadcrumb', defaultMessage: 'Breadcrumb' },
  breadcrumbStage: { id: 'publicWeb.breadcrumb.stage', defaultMessage: 'Stage {stage}' },
  breadcrumbMatch: { id: 'publicWeb.breadcrumb.match', defaultMessage: 'Match {match}' },
  breadcrumbCollapsed: {
    id: 'publicWeb.breadcrumb.collapsed',
    defaultMessage: 'Show the hidden levels',
  },
  livePageNoMatches: {
    id: 'publicWeb.livePage.noMatches',
    defaultMessage: 'No live matches in progress',
  },
  livePageNextKickoff: {
    id: 'publicWeb.livePage.nextKickoff',
    defaultMessage: 'Next scheduled match',
  },
  livePageNoUpcoming: {
    id: 'publicWeb.livePage.noUpcoming',
    defaultMessage: 'No upcoming matches scheduled.',
  },
  livePageSeriesHeading: { id: 'publicWeb.livePage.seriesHeading', defaultMessage: 'Series' },
  livePageUpcomingHeading: { id: 'publicWeb.livePage.upcomingHeading', defaultMessage: 'Upcoming' },
  livePageLeadersHeading: { id: 'publicWeb.livePage.leadersHeading', defaultMessage: 'Leaders' },

  // pages/[organization]/tournaments/[tournament]/stages/[stage].astro
  bracketPageTitle: { id: 'publicWeb.bracketPage.title', defaultMessage: 'Bracket' },
  stageZonesPageTitle: { id: 'publicWeb.stageZonesPage.title', defaultMessage: 'Stage' },

  // Player profile / career popup
  playerProfileHeading: { id: 'publicWeb.playerProfile.heading', defaultMessage: 'Player Profile' },
  playerProfileAge: { id: 'publicWeb.playerProfile.age', defaultMessage: 'Age: {age}' },
  playerProfileNationality: {
    id: 'publicWeb.playerProfile.nationality',
    defaultMessage: 'Nationality: {country}',
  },
  playerProfileHistoryHeading: {
    id: 'publicWeb.playerProfile.historyHeading',
    defaultMessage: 'Competition History',
  },
  playerProfileHistoryTournamentColumnHeading: {
    id: 'publicWeb.playerProfile.historyTournamentColumnHeading',
    defaultMessage: 'Tournament',
  },
  playerProfileHistoryTeamColumnHeading: {
    id: 'publicWeb.playerProfile.historyTeamColumnHeading',
    defaultMessage: 'Team',
  },
  playerProfileHistoryRoleColumnHeading: {
    id: 'publicWeb.playerProfile.historyRoleColumnHeading',
    defaultMessage: 'Role',
  },
  playerProfileRolePlayer: {
    id: 'publicWeb.playerProfile.role.player',
    defaultMessage: 'Player',
  },
  playerProfileRoleSubstitute: {
    id: 'publicWeb.playerProfile.role.substitute',
    defaultMessage: 'Substitute',
  },
  playerProfileRoleCoach: {
    id: 'publicWeb.playerProfile.role.coach',
    defaultMessage: 'Coach',
  },
  playerProfileRoleStaff: {
    id: 'publicWeb.playerProfile.role.staff',
    defaultMessage: 'Staff',
  },
  playerProfileCareerStatsHeading: {
    id: 'publicWeb.playerProfile.careerStatsHeading',
    defaultMessage: 'Career Statistics',
  },
  playerProfileNoHistory: {
    id: 'publicWeb.playerProfile.noHistory',
    defaultMessage: 'No competition history recorded.',
  },
  playerProfileNoStats: {
    id: 'publicWeb.playerProfile.noStats',
    defaultMessage: 'No career statistics recorded.',
  },
  playerProfileClose: { id: 'publicWeb.playerProfile.close', defaultMessage: 'Close' },
  playerProfileBackTo: {
    id: 'publicWeb.playerProfile.backTo',
    defaultMessage: '← Back to {name}',
  },
  playerProfilePhotoAlt: {
    id: 'publicWeb.playerProfile.photoAlt',
    defaultMessage: '{name}',
  },
  playerProfilePhotoPlaceholderAlt: {
    id: 'publicWeb.playerProfile.photoPlaceholderAlt',
    defaultMessage: 'No photo uploaded',
  },

  // Player statistics drilldown
  playerProfileTournamentStatsHeading: {
    id: 'publicWeb.playerProfile.tournamentStatsHeading',
    defaultMessage: 'Tournament Statistics',
  },
  playerProfileTournamentTotalHeading: {
    id: 'publicWeb.playerProfile.tournamentTotalHeading',
    defaultMessage: 'Tournament Total',
  },
  playerProfileMatchByMatchHeading: {
    id: 'publicWeb.playerProfile.matchByMatchHeading',
    defaultMessage: 'Match by Match',
  },
  playerProfileNoTournamentStats: {
    id: 'publicWeb.playerProfile.noTournamentStats',
    defaultMessage: 'No tournament statistics recorded for this player.',
  },
  playerProfileMatchColumnHeading: {
    id: 'publicWeb.playerProfile.matchColumnHeading',
    defaultMessage: 'Match',
  },
  playerProfileMatchRowLabel: {
    id: 'publicWeb.playerProfile.matchRowLabel',
    defaultMessage: '{date} · {opponent} · {score}',
  },
  playerProfileNextMatchHeading: {
    id: 'publicWeb.playerProfile.nextMatchHeading',
    defaultMessage: 'Next match',
  },
  playerProfileShirtNumber: {
    id: 'publicWeb.playerProfile.shirtNumber',
    defaultMessage: '#{number}',
  },
  playerProfileClubLabel: {
    id: 'publicWeb.playerProfile.clubLabel',
    defaultMessage: 'Club: {club}',
  },

  // Organization tournament listing
  tournamentsPageTitle: { id: 'publicWeb.tournamentsPage.title', defaultMessage: 'Tournaments' },
  tournamentsLiveHeading: {
    id: 'publicWeb.tournamentsPage.liveHeading',
    defaultMessage: 'Live & Active',
  },
  tournamentsUpcomingHeading: {
    id: 'publicWeb.tournamentsPage.upcomingHeading',
    defaultMessage: 'Upcoming',
  },
  tournamentsFinishedHeading: {
    id: 'publicWeb.tournamentsPage.finishedHeading',
    defaultMessage: 'Finished & Archive',
  },
  tournamentsEmpty: {
    id: 'publicWeb.tournamentsPage.empty',
    defaultMessage: 'No published tournaments found.',
  },
  tournamentsChampion: { id: 'publicWeb.tournamentsPage.champion', defaultMessage: 'Champion' },
  tournamentsRunnerUp: { id: 'publicWeb.tournamentsPage.runnerUp', defaultMessage: 'Runner-up' },
  tournamentsThirdPlace: {
    id: 'publicWeb.tournamentsPage.thirdPlace',
    defaultMessage: 'Third place',
  },
  tournamentsViewDetails: {
    id: 'publicWeb.tournamentsPage.viewDetails',
    defaultMessage: 'View tournament',
  },
  organizationMoreLive: {
    id: 'publicWeb.organization.moreLive',
    defaultMessage: '+{count} live',
  },
  tournamentCardProgress: {
    id: 'publicWeb.tournamentCard.progress',
    defaultMessage: '{resolved} of {total} matches',
  },
  tournamentCardVenues: {
    id: 'publicWeb.tournamentCard.venues',
    defaultMessage: '{count, plural, one {# venue} other {# venues}}',
  },

  // Organization page — merged with the former tournament listing.
  orgPageFeaturedHeading: {
    id: 'publicWeb.orgPage.featuredHeading',
    defaultMessage: 'Featured',
  },
  orgPageClubsHeading: { id: 'publicWeb.orgPage.clubsHeading', defaultMessage: 'Clubs' },
  orgPageNoClubs: {
    id: 'publicWeb.orgPage.noClubs',
    defaultMessage: 'No clubs registered yet.',
  },
  orgPageEmblemAlt: {
    id: 'publicWeb.orgPage.emblemAlt',
    defaultMessage: '{name} emblem',
  },
  orgPageEmblemPlaceholderAlt: {
    id: 'publicWeb.orgPage.emblemPlaceholderAlt',
    defaultMessage: 'No emblem uploaded',
  },
  orgPageNotFoundTitle: {
    id: 'publicWeb.orgPage.notFoundTitle',
    defaultMessage: 'Organization not found',
  },
  orgPageNotFoundBody: {
    id: 'publicWeb.orgPage.notFoundBody',
    defaultMessage: 'No organization exists at this address.',
  },

  // 404 Page (pages/404.astro)
  notFoundPageTitle: {
    id: 'publicWeb.notFound.pageTitle',
    defaultMessage: 'Page not found — CopaLibre',
  },
  notFoundHeading: {
    id: 'publicWeb.notFound.heading',
    defaultMessage: 'Page not found',
  },
  notFoundBody: {
    id: 'publicWeb.notFound.body',
    defaultMessage: 'No content exists at this address.',
  },
  notFoundHomeLink: {
    id: 'publicWeb.notFound.homeLink',
    defaultMessage: 'Return to home',
  },
  notFoundTournamentsLink: {
    id: 'publicWeb.notFound.tournamentsLink',
    defaultMessage: 'Return to tournaments',
  },
  notFoundLiveMatchesLink: {
    id: 'publicWeb.notFound.liveMatchesLink',
    defaultMessage: 'View live matches',
  },
  serviceUnavailablePageTitle: {
    id: 'publicWeb.serviceUnavailable.pageTitle',
    defaultMessage: 'Service temporarily unavailable — CopaLibre',
  },
  serviceUnavailableHeading: {
    id: 'publicWeb.serviceUnavailable.heading',
    defaultMessage: 'Service temporarily unavailable',
  },
  serviceUnavailableBody: {
    id: 'publicWeb.serviceUnavailable.body',
    defaultMessage: 'The tournament service is not responding right now. Reload in a moment.',
  },
  devHelpUnavailableTitle: {
    id: 'publicWeb.devHelp.unavailableTitle',
    defaultMessage: 'Help is not built in development',
  },
  devHelpUnavailableBody: {
    id: 'publicWeb.devHelp.unavailableBody',
    defaultMessage: 'Build the web app and run its preview server to browse the help site locally.',
  },
  devHelpUnavailableCommand: {
    id: 'publicWeb.devHelp.unavailableCommand',
    defaultMessage: 'yarn workspace @copalibre/web build && yarn workspace @copalibre/web preview',
  },

  // ScoreTicker.astro / tv-statistics.ts
  tickerLabel: { id: 'publicWeb.ticker.label', defaultMessage: 'Tournament ticker' },
  tickerLeader: { id: 'publicWeb.ticker.leader', defaultMessage: 'Leader' },
  tickerVersus: { id: 'publicWeb.ticker.versus', defaultMessage: 'vs' },
  // the ticker's own controls and conditions.
  tickerPause: { id: 'publicWeb.ticker.pause', defaultMessage: 'Pause the ticker' },
  tickerResume: { id: 'publicWeb.ticker.resume', defaultMessage: 'Resume the ticker' },
  tickerStale: {
    id: 'publicWeb.ticker.stale',
    defaultMessage: 'Last known scores — the live connection was lost',
  },
  tickerEmpty: {
    id: 'publicWeb.ticker.empty',
    defaultMessage: 'No fixtures to report yet',
  },
  tvStatsHomeSide: { id: 'publicWeb.tvStats.homeSide', defaultMessage: 'Home' },
  tvStatsAwaySide: { id: 'publicWeb.tvStats.awaySide', defaultMessage: 'Away' },
  tvStatsPoints: { id: 'publicWeb.tvStats.points', defaultMessage: 'Points' },
  tvStatsPointsShort: { id: 'publicWeb.tvStats.pointsShort', defaultMessage: 'Pts' },
  tvStatsUnnamedActor: {
    id: 'publicWeb.tvStats.unnamedActor',
    defaultMessage: 'Competitor {reference}',
  },
  tvStatsScheduledMatches: {
    id: 'publicWeb.tvStats.scheduledMatches',
    defaultMessage: 'Scheduled matches',
  },
  tvStatsStatus: { id: 'publicWeb.tvStats.status', defaultMessage: 'Status' },
  tvStatsInProgress: { id: 'publicWeb.tvStats.inProgress', defaultMessage: 'In progress' },
  tvStatsMatchesPlayed: { id: 'publicWeb.tvStats.matchesPlayed', defaultMessage: 'Matches played' },
  tvStatsTotalScored: { id: 'publicWeb.tvStats.totalScored', defaultMessage: 'Total scored' },
  tvStatsAveragePerMatch: {
    id: 'publicWeb.tvStats.averagePerMatch',
    defaultMessage: 'Average per match',
  },
  tvStatsHighestResult: { id: 'publicWeb.tvStats.highestResult', defaultMessage: 'Highest result' },
  tvStatsChampionTitle: {
    id: 'publicWeb.tvStats.championTitle',
    defaultMessage: 'Tournament champion',
  },
  tvStatsTableLeaderTitle: {
    id: 'publicWeb.tvStats.tableLeaderTitle',
    defaultMessage: 'Table leader',
  },
  tvStatsStandingsRecord: {
    id: 'publicWeb.tvStats.standingsRecord',
    defaultMessage: '1st · {points} pts · {played} played',
  },
  tvStatsGrandFinalRecord: {
    id: 'publicWeb.tvStats.grandFinalRecord',
    defaultMessage: 'Grand final winner ({winner} – {loser})',
  },

  // TvDashboard.tsx's own chrome — separate from
  // tv-statistics.ts's derived-stat labels above. No intl was threaded into
  // this component at all before; these cross into its client:load island
  // as plain string props, the same as every `tvStats*` label already does.
  tvDashboardNoMatchesScheduled: {
    id: 'publicWeb.tvDashboard.noMatchesScheduled',
    defaultMessage: 'No matches currently scheduled',
  },
  tvDashboardStandingsUnavailable: {
    id: 'publicWeb.tvDashboard.standingsUnavailable',
    defaultMessage: 'Standings table unavailable',
  },
  tvDashboardClubColumn: {
    id: 'publicWeb.tvDashboard.clubColumn',
    defaultMessage: 'Club',
  },
  tvDashboardPlayedShort: {
    id: 'publicWeb.tvDashboard.playedShort',
    defaultMessage: 'P',
  },
  tvDashboardNoTopPerformers: {
    id: 'publicWeb.tvDashboard.noTopPerformers',
    defaultMessage: 'No standout performers recorded',
  },
  tvDashboardFocalPanelLabel: {
    id: 'publicWeb.tvDashboard.focalPanelLabel',
    defaultMessage: 'Main broadcast panel',
  },
  tvDashboardFeaturedMatchTitle: {
    id: 'publicWeb.tvDashboard.featuredMatchTitle',
    defaultMessage: 'Featured match',
  },
  tvDashboardRecapTitle: {
    id: 'publicWeb.tvDashboard.recapTitle',
    defaultMessage: 'Tournament recap',
  },
  tvDashboardBracketBranchWinners: {
    id: 'publicWeb.tvDashboard.bracketBranch.winners',
    defaultMessage: 'Main bracket',
  },
  tvDashboardBracketBranchLosers: {
    id: 'publicWeb.tvDashboard.bracketBranch.losers',
    defaultMessage: "Losers' bracket",
  },
  tvDashboardBracketBranchGrandFinal: {
    id: 'publicWeb.tvDashboard.bracketBranch.grandFinal',
    defaultMessage: 'Grand final',
  },
  tvDashboardBracketBranchPlacement: {
    id: 'publicWeb.tvDashboard.bracketBranch.placement',
    defaultMessage: 'Placement games',
  },
  // Pinned-match compact event ticker.
  tvDashboardMatchEventsLabel: {
    id: 'publicWeb.tvDashboard.matchEventsLabel',
    defaultMessage: 'Match events',
  },
  tvDashboardStatsAndTablesLabel: {
    id: 'publicWeb.tvDashboard.statsAndTablesLabel',
    defaultMessage: 'Tournament statistics and tables',
  },
  tvDashboardSidebarSectionsLabel: {
    id: 'publicWeb.tvDashboard.sidebarSectionsLabel',
    defaultMessage: 'Sidebar sections',
  },
  tvDashboardStandingsTab: {
    id: 'publicWeb.tvDashboard.standingsTab',
    defaultMessage: 'Standings',
  },
  tvDashboardPerformersTab: {
    id: 'publicWeb.tvDashboard.performersTab',
    defaultMessage: 'Top performers',
  },
  tvDashboardPerformersTeamsTab: {
    id: 'publicWeb.tvDashboard.performersTeamsTab',
    defaultMessage: 'Top teams',
  },
  tvDashboardRecentFormTab: {
    id: 'publicWeb.tvDashboard.recentFormTab',
    defaultMessage: 'Recent results',
  },
  tvDashboardStatisticsTab: {
    id: 'publicWeb.tvDashboard.statisticsTab',
    defaultMessage: 'Statistics',
  },
  tvDashboardBracketTab: {
    id: 'publicWeb.tvDashboard.bracketTab',
    defaultMessage: 'Bracket',
  },
  tvDashboardFixturesTab: {
    id: 'publicWeb.tvDashboard.fixturesTab',
    defaultMessage: 'Matches',
  },
  tvDashboardBracketRound: {
    id: 'publicWeb.tvDashboard.bracketRound',
    defaultMessage: 'Round',
  },
  tvDashboardBracketMatch: {
    id: 'publicWeb.tvDashboard.bracketMatch',
    defaultMessage: 'Match',
  },
  tvDashboardPossession: {
    id: 'publicWeb.tvDashboard.possession',
    defaultMessage: 'Possession',
  },
  tvDashboardPenalty: {
    id: 'publicWeb.tvDashboard.penalty',
    defaultMessage: 'Penalty',
  },
  matchCountersAccessibleValue: {
    id: 'publicWeb.matchCounters.accessibleValue',
    defaultMessage: '{label}: {value}',
  },
  matchCountersAccessibleAllowance: {
    id: 'publicWeb.matchCounters.accessibleAllowance',
    defaultMessage: '{label}: {value} of {allowance}',
  },
  matchCountersWarning: {
    id: 'publicWeb.matchCounters.warning',
    defaultMessage: 'warning',
  },
  matchCountersPenaltyRemaining: {
    id: 'publicWeb.matchCounters.penaltyRemaining',
    defaultMessage: '{side}: {time} suspension',
  },
  tvDashboardClockLabel: {
    id: 'publicWeb.tvDashboard.clockLabel',
    defaultMessage: 'Local time',
  },
  tvDashboardClockStopped: {
    id: 'publicWeb.tvDashboard.clockStopped',
    defaultMessage: 'Stopped',
  },
  tvDashboardLeading: {
    id: 'publicWeb.tvDashboard.leading',
    defaultMessage: 'Leading',
  },
  tvDashboardNextMatch: {
    id: 'publicWeb.tvDashboard.nextMatch',
    defaultMessage: 'Next match',
  },
  tvDashboardFinishedOn: {
    id: 'publicWeb.tvDashboard.finishedOn',
    defaultMessage: 'Finished {date}',
  },
  tvDashboardMatchNotFound: {
    id: 'publicWeb.tvDashboard.matchNotFound',
    defaultMessage: 'This match does not exist',
  },
  tvDashboardPageOf: {
    id: 'publicWeb.tvDashboard.pageOf',
    defaultMessage: 'Page {page} of {total}',
  },
  tvDashboardSeriesState: {
    id: 'publicWeb.tvDashboard.seriesState',
    defaultMessage: 'Series {home}–{away} · Game {game} of {span}',
  },
  tvDashboardSetsLabel: {
    id: 'publicWeb.tvDashboard.setsLabel',
    defaultMessage: 'Sets',
  },
  tvDashboardOverlayNoMatch: {
    id: 'publicWeb.tvDashboard.overlayNoMatch',
    defaultMessage: 'No match selected',
  },
  tvDashboardOverlayNoCourtMatch: {
    id: 'publicWeb.tvDashboard.overlayNoCourtMatch',
    defaultMessage: 'No live match on this court',
  },
  tvMultiCourtGridNoMatches: {
    id: 'publicWeb.tvMultiCourtGrid.noMatches',
    defaultMessage: 'No matches currently live',
  },
  tvMultiCourtGridAriaLabel: {
    id: 'publicWeb.tvMultiCourtGrid.ariaLabel',
    defaultMessage: 'Live matches, multi-court view',
  },
  completionHeading: {
    id: 'publicWeb.completion.heading',
    defaultMessage: 'Tournament Progress',
  },
  completionSummary: {
    id: 'publicWeb.completion.summary',
    defaultMessage: '{resolved} of {total} matches played',
  },
  completionComplete: {
    id: 'publicWeb.completion.complete',
    defaultMessage: 'Complete',
  },
  completionInProgress: {
    id: 'publicWeb.completion.inProgress',
    defaultMessage: 'In progress',
  },
  completionUnmeasured: {
    id: 'publicWeb.completion.unmeasured',
    defaultMessage: 'No matches scheduled',
  },

  // Match report sections: MatchTimeline.astro, MatchOfficials.astro,
  // MatchRosters.astro. Each component gets its own namespace rather than a shared
  // "match report" bucket, so a future change to one section's copy touches only it.
  matchTimelineHeading: {
    id: 'publicWeb.matchTimeline.heading',
    defaultMessage: 'Event timeline',
  },
  matchTimelineEmpty: {
    id: 'publicWeb.matchTimeline.empty',
    defaultMessage: 'Events are not yet available.',
  },
  matchOfficialsHeading: {
    id: 'publicWeb.matchOfficials.heading',
    defaultMessage: 'Officials',
  },
  matchOfficialsScheduleNotPublished: {
    id: 'publicWeb.matchOfficials.scheduleNotPublished',
    defaultMessage: 'Schedule has not yet been published.',
  },
  matchOfficialsNoneAssigned: {
    id: 'publicWeb.matchOfficials.noneAssigned',
    defaultMessage: 'No officials assigned.',
  },
  matchOfficialRoleReferee: {
    id: 'publicWeb.matchOfficials.role.referee',
    defaultMessage: 'Referee',
  },
  matchOfficialRoleAssistant: {
    id: 'publicWeb.matchOfficials.role.assistant',
    defaultMessage: 'Assistant referee',
  },
  matchOfficialRoleTableOfficial: {
    id: 'publicWeb.matchOfficials.role.tableOfficial',
    defaultMessage: 'Table official',
  },
  matchOfficialRoleObserver: {
    id: 'publicWeb.matchOfficials.role.observer',
    defaultMessage: 'Observer',
  },
  matchTimelineSegmentStart: {
    id: 'publicWeb.matchTimeline.segmentStart',
    defaultMessage: '{segment} {number}',
  },
  matchTimelineSegmentTime: {
    id: 'publicWeb.matchTimeline.segmentTime',
    defaultMessage: '{segment} {number} · {time}',
  },
  matchTimelineSegmentFallback: {
    id: 'publicWeb.matchTimeline.segmentFallback',
    defaultMessage: 'Segment',
  },
  matchTimelineSegmentEnd: {
    id: 'publicWeb.matchTimeline.segmentEnd',
    defaultMessage: 'End of {segment} {number} · {score}',
  },
  matchTimelineScoreAfter: {
    id: 'publicWeb.matchTimeline.scoreAfter',
    defaultMessage: '{home}–{away}',
  },
  matchRostersRegisteredHeading: {
    id: 'publicWeb.matchRosters.registeredHeading',
    defaultMessage: 'Registered squad',
  },
  matchRostersRegisteredNote: {
    id: 'publicWeb.matchRosters.registeredNote',
    defaultMessage: 'The match-day list is confirmed at kickoff',
  },
  matchRostersViewFullSquad: {
    id: 'publicWeb.matchRosters.viewFullSquad',
    defaultMessage: 'View full squad',
  },
  matchReportWatchStream: {
    id: 'publicWeb.matchReport.watchStream',
    defaultMessage: 'Watch stream',
  },
  matchRostersHeading: {
    id: 'publicWeb.matchRosters.heading',
    defaultMessage: 'Rosters',
  },
  matchRostersEmpty: {
    id: 'publicWeb.matchRosters.empty',
    defaultMessage: 'Rosters are not yet available.',
  },
  matchRostersTeamEmpty: {
    id: 'publicWeb.matchRosters.teamEmpty',
    defaultMessage: 'Roster not yet available.',
  },
  matchRostersColumnNumber: {
    id: 'publicWeb.matchRosters.columnNumber',
    defaultMessage: 'No.',
  },
  matchRostersColumnPlayer: {
    id: 'publicWeb.matchRosters.columnPlayer',
    defaultMessage: 'Player',
  },
  matchRostersColumnRoles: {
    id: 'publicWeb.matchRosters.columnRoles',
    defaultMessage: 'Roles',
  },
  matchRostersColumnOnField: {
    id: 'publicWeb.matchRosters.columnOnField',
    defaultMessage: 'On field',
  },
  matchRostersOnFieldYes: {
    id: 'publicWeb.matchRosters.onFieldYes',
    defaultMessage: 'Yes',
  },
  matchRostersOnFieldNo: {
    id: 'publicWeb.matchRosters.onFieldNo',
    defaultMessage: 'No',
  },
  clubIndexTitle: {
    id: 'publicWeb.clubIndex.title',
    defaultMessage: 'Teams',
  },
  clubIndexDescription: {
    id: 'publicWeb.clubIndex.description',
    defaultMessage: 'Participating clubs in {tournament}.',
  },
  clubIndexEmptyDescription: {
    id: 'publicWeb.clubIndex.emptyDescription',
    defaultMessage: 'No clubs are registered in this tournament yet.',
  },
  clubIndexBandUnassigned: {
    id: 'publicWeb.clubIndex.bandUnassigned',
    defaultMessage: 'Unassigned',
  },
  organizationClubPageDescription: {
    id: 'publicWeb.organizationClubPage.description',
    defaultMessage: '{club} in {organization}: tournaments played and titles won.',
  },
  organizationClubPageHonoursHeading: {
    id: 'publicWeb.organizationClubPage.honoursHeading',
    defaultMessage: 'Titles and podiums',
  },
  organizationClubPageTournamentsHeading: {
    id: 'publicWeb.organizationClubPage.tournamentsHeading',
    defaultMessage: 'Tournaments',
  },
  organizationClubPageTournamentsEmpty: {
    id: 'publicWeb.organizationClubPage.tournamentsEmpty',
    defaultMessage: 'This club has not played a published tournament yet.',
  },
  organizationClubPageTournamentColumn: {
    id: 'publicWeb.organizationClubPage.tournamentColumn',
    defaultMessage: 'Tournament',
  },
  organizationClubPageDisciplineColumn: {
    id: 'publicWeb.organizationClubPage.disciplineColumn',
    defaultMessage: 'Discipline',
  },
  organizationClubPageStatusColumn: {
    id: 'publicWeb.organizationClubPage.statusColumn',
    defaultMessage: 'Status',
  },
  organizationClubPagePlaceColumn: {
    id: 'publicWeb.organizationClubPage.placeColumn',
    defaultMessage: 'Place',
  },
  organizationClubPagePlaceInZone: {
    id: 'publicWeb.organizationClubPage.placeInZone',
    defaultMessage: '{place} · {zone}',
  },
  clubPageDescription: {
    id: 'publicWeb.clubPage.description',
    defaultMessage: 'Club overview, standing, results and squad for {club} in {tournament}.',
  },
  clubPageNextMatchHeading: {
    id: 'publicWeb.clubPage.nextMatchHeading',
    defaultMessage: 'Next match',
  },
  clubPageStandingHeading: {
    id: 'publicWeb.clubPage.standingHeading',
    defaultMessage: 'Standing',
  },
  clubPageStandingLink: {
    id: 'publicWeb.clubPage.standingLink',
    defaultMessage: 'View stage standings',
  },
  clubPageResultsHeading: {
    id: 'publicWeb.clubPage.resultsHeading',
    defaultMessage: 'Results',
  },
  clubPageResultsEmpty: {
    id: 'publicWeb.clubPage.resultsEmpty',
    defaultMessage: 'No finished matches recorded yet.',
  },
  clubPageSquadHeading: {
    id: 'publicWeb.clubPage.squadHeading',
    defaultMessage: 'Squad',
  },
  clubPageSquadEmpty: {
    id: 'publicWeb.clubPage.squadEmpty',
    defaultMessage: 'No squad statistics recorded yet.',
  },
  clubPagePathHeading: {
    id: 'publicWeb.clubPage.pathHeading',
    defaultMessage: 'Knockout path',
  },
  clubPagePathLink: {
    id: 'publicWeb.clubPage.pathLink',
    defaultMessage: 'View path in bracket',
  },
  clubPageStatusInCompetition: {
    id: 'publicWeb.clubPage.status.inCompetition',
    defaultMessage: 'In competition: {zone}, {round}',
  },
  clubPageStatusInCompetitionRoundOnly: {
    id: 'publicWeb.clubPage.status.inCompetitionRoundOnly',
    defaultMessage: 'In competition: {round}',
  },
  clubPageStatusEliminated: {
    id: 'publicWeb.clubPage.status.eliminated',
    defaultMessage: 'Eliminated in {round} of {zone}',
  },
  clubPageStatusEliminatedRoundOnly: {
    id: 'publicWeb.clubPage.status.eliminatedRoundOnly',
    defaultMessage: 'Eliminated in {round}',
  },
  clubPageStatusGroupStage: {
    id: 'publicWeb.clubPage.status.groupStage',
    defaultMessage: 'Group stage',
  },
  clubPageStatusChampion: {
    id: 'publicWeb.clubPage.status.champion',
    defaultMessage: 'Champion of {zone}',
  },
  clubPageStatusChampionNoZone: {
    id: 'publicWeb.clubPage.status.championNoZone',
    defaultMessage: 'Champion',
  },
  clubPageStatusGroupStageEliminated: {
    id: 'publicWeb.clubPage.status.groupStageEliminated',
    defaultMessage: 'Eliminated in the group stage',
  },
  clubPageOutcomeWon: {
    id: 'publicWeb.clubPage.outcome.won',
    defaultMessage: 'Won',
  },
  clubPageOutcomeDrawn: {
    id: 'publicWeb.clubPage.outcome.drawn',
    defaultMessage: 'Drawn',
  },
  clubPageOutcomeLost: {
    id: 'publicWeb.clubPage.outcome.lost',
    defaultMessage: 'Lost',
  },
  matchesViewFilterClub: {
    id: 'publicWeb.matchesView.filterClub',
    defaultMessage: 'Club',
  },
  matchesViewFilterClubAll: {
    id: 'publicWeb.matchesView.filterClubAll',
    defaultMessage: 'All clubs',
  },
  matchesViewFilterClubApply: {
    id: 'publicWeb.matchesView.filterClubApply',
    defaultMessage: 'Apply',
  },
});
