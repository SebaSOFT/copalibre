import { defineMessages } from '../../lib/i18n/define-messages.ts';

/**
 * Every control-panel interface string, keyed by a stable ID. English is the
 * catalog's default/source language — `defaultMessage` here is also what
 * `react-intl` falls back to for any locale missing a translation.
 *
 * Plain-TypeScript helper modules (outside any component) import specific
 * descriptors from here and return them un-formatted; the component that
 * renders them calls `useIntl().formatMessage()`. JSX uses `<FormattedMessage
 * {...messages.someKey} />` directly.
 */
export const messages = defineMessages({
  dateInputFormatHint: {
    id: 'control.dateInput.formatHint',
    defaultMessage: 'Local date format; for example: {example}.',
  },
  dateTimeInputFormatHint: {
    id: 'control.dateTimeInput.formatHint',
    defaultMessage: 'Local date and time format; for example: {example}.',
  },
  pageHeaderLoading: {
    id: 'control.pageHeader.loading',
    defaultMessage: 'Loading page heading',
  },
  pageHeaderBreadcrumb: {
    id: 'control.pageHeader.breadcrumb',
    defaultMessage: 'Breadcrumb',
  },
  pageHeaderOrganizationFallback: {
    id: 'control.pageHeader.organizationFallback',
    defaultMessage: 'Organization',
  },
  pageHeaderTournamentFallback: {
    id: 'control.pageHeader.tournamentFallback',
    defaultMessage: 'Tournament',
  },
  interactionPairTv: { id: 'control.interaction.pairTv', defaultMessage: 'Pair TV' },
  interactionPairDescription: {
    id: 'control.interaction.pairDescription',
    defaultMessage: 'Connect a TV to display live scores.',
  },
  interactionWhoCanPair: {
    id: 'control.interaction.whoCanPair',
    defaultMessage: 'An organization admin can pair a TV.',
  },
  interactionInviteDescription: {
    id: 'control.interaction.inviteDescription',
    defaultMessage: 'Invite someone to help manage this organization.',
  },
  interactionWhoCanInvite: {
    id: 'control.interaction.whoCanInvite',
    defaultMessage: 'An organization admin can invite users.',
  },
  interactionTokenDescription: {
    id: 'control.interaction.tokenDescription',
    defaultMessage: 'Create a token to access the API from another tool.',
  },
  sideSourceWinner: { id: 'control.sideSource.winner', defaultMessage: 'Winner of {match}' },
  sideSourceLoser: { id: 'control.sideSource.loser', defaultMessage: 'Loser of {match}' },
  sideSourceWinnerShort: { id: 'control.sideSource.winnerShort', defaultMessage: 'W {match}' },
  sideSourceLoserShort: { id: 'control.sideSource.loserShort', defaultMessage: 'L {match}' },
  sideSourceAwaiting: { id: 'control.sideSource.awaiting', defaultMessage: 'Awaiting {source}' },
  sideSourceRound: {
    id: 'control.sideSource.round',
    defaultMessage: 'Round {round}, match {position}',
  },
  sideSourceRoundShort: {
    id: 'control.sideSource.roundShort',
    defaultMessage: 'R{round}·{position}',
  },
  sideSourceMatch: { id: 'control.sideSource.match', defaultMessage: 'Match {position}' },
  sideSourceMatchShort: { id: 'control.sideSource.matchShort', defaultMessage: 'M{position}' },
  sideSourceFinal: { id: 'control.sideSource.final', defaultMessage: 'Final' },
  sideSourceFinalShort: { id: 'control.sideSource.finalShort', defaultMessage: 'F' },
  sideSourceSemiFinal: {
    id: 'control.sideSource.semiFinal',
    defaultMessage: 'Semi-final {position}',
  },
  sideSourceSemiFinalShort: {
    id: 'control.sideSource.semiFinalShort',
    defaultMessage: 'Semi-final {position}',
  },
  sideSourceQuarterFinal: {
    id: 'control.sideSource.quarterFinal',
    defaultMessage: 'Quarter-final {position}',
  },
  sideSourceQuarterFinalShort: {
    id: 'control.sideSource.quarterFinalShort',
    defaultMessage: 'Quarter-final {position}',
  },
  sideSourcePlace: { id: 'control.sideSource.place', defaultMessage: 'Place {place}' },
  sideSourcePlaces: { id: 'control.sideSource.places', defaultMessage: 'Places {from}–{to}' },
  sideSourceUnknown: { id: 'control.sideSource.unknown', defaultMessage: 'Awaiting participant' },
  sideSourceSeed: { id: 'control.sideSource.seed', defaultMessage: 'Seed {seed}' },
  sideSourceBye: { id: 'control.sideSource.bye', defaultMessage: 'Bye' },
  sideSourceQualifierGroup: {
    id: 'control.sideSource.qualifierGroup',
    defaultMessage: '{rank} {group}',
  },
  sideSourceQualifierGroupNumber: {
    id: 'control.sideSource.qualifierGroupNumber',
    defaultMessage: 'Group {number}',
  },
  sideSourceQualifierBest: {
    id: 'control.sideSource.qualifierBest',
    defaultMessage: 'Best {rank}',
  },
  sideSourceQualifierNthBest: {
    id: 'control.sideSource.qualifierNthBest',
    defaultMessage: '{order} best {rank}',
  },
  sideSourceQualifierRunnerUp: {
    id: 'control.sideSource.qualifierRunnerUp',
    defaultMessage: 'runner-up',
  },
  sideSourceQualifier: {
    id: 'control.sideSource.qualifier',
    defaultMessage: 'Qualifier {number}',
  },
  sideSourceQualifierShort: {
    id: 'control.sideSource.qualifierShort',
    defaultMessage: 'Q{number}',
  },
  sideSourceOrdinal1: {
    id: 'control.sideSource.ordinal1',
    defaultMessage: '1st',
  },
  sideSourceOrdinal2: {
    id: 'control.sideSource.ordinal2',
    defaultMessage: '2nd',
  },
  sideSourceOrdinal3: {
    id: 'control.sideSource.ordinal3',
    defaultMessage: '3rd',
  },
  sideSourceOrdinalOther: {
    id: 'control.sideSource.ordinalOther',
    defaultMessage: '{n}th',
  },
  scheduleConcurrentChange: {
    id: 'control.schedule.concurrentChange',
    defaultMessage: '{match} was rescheduled by {actor}. Preview updated.',
  },
  bracketHighlightEntrant: {
    id: 'control.bracket.highlightEntrant',
    defaultMessage: 'Highlight path for {entrant}',
  },
  bracketHighlightHint: {
    id: 'control.bracket.highlightHint',
    defaultMessage:
      'Select an entrant to follow their path. Select again or press Escape to clear. Future matches show their possible winning route.',
  },
  // Shell
  shellSections: { id: 'control.shell.sections', defaultMessage: 'Sections' },
  shellSkipToContent: { id: 'control.shell.skipToContent', defaultMessage: 'Skip to content' },
  shellWhatIsThisScreen: {
    id: 'control.shell.whatIsThisScreen',
    defaultMessage: 'What is this screen?',
  },
  shellApiReference: {
    id: 'control.shell.apiReference',
    defaultMessage: 'API reference',
  },
  shellOpenNavigation: {
    id: 'control.shell.openNavigation',
    defaultMessage: 'Open navigation menu',
  },
  shellLanguage: { id: 'control.shell.language', defaultMessage: 'Language' },
  shellSessionReconnecting: {
    id: 'control.shell.sessionReconnecting',
    defaultMessage: 'Reconnecting session… Retrying automatically.',
  },
  shellLogout: { id: 'control.shell.logout', defaultMessage: 'Log out' },
  shellPublicOverview: {
    id: 'control.shell.publicOverview',
    defaultMessage: 'Public organization page',
  },
  authPublicHome: { id: 'auth.publicHome', defaultMessage: 'Return to public site' },
  authLoginTitle: { id: 'auth.loginTitle', defaultMessage: 'Sign in to operate' },
  authLoginContext: { id: 'auth.loginContext', defaultMessage: 'Organization console' },
  authEmailLabel: { id: 'auth.emailLabel', defaultMessage: 'Email' },
  authPasswordLabel: { id: 'auth.passwordLabel', defaultMessage: 'Password' },
  authPasswordWithMinimum: {
    id: 'auth.passwordWithMinimum',
    defaultMessage: 'Password (at least {minimum} characters)',
  },
  authLoginSubmit: { id: 'auth.loginSubmit', defaultMessage: 'Sign in' },
  authOidcButton: { id: 'auth.oidcButton', defaultMessage: 'Continue with identity provider' },
  authForgotPasswordLink: {
    id: 'auth.forgotPasswordLink',
    defaultMessage: 'Forgot your password?',
  },
  authForgotTitle: { id: 'auth.forgotTitle', defaultMessage: 'Recover password' },
  authForgotSubmit: { id: 'auth.forgotSubmit', defaultMessage: 'Send link' },
  authForgotBack: { id: 'auth.forgotBack', defaultMessage: 'Back to sign-in' },
  authResetTitle: { id: 'auth.resetTitle', defaultMessage: 'Create new password' },
  authResetSubmit: { id: 'auth.resetSubmit', defaultMessage: 'Reset password' },
  authInvalidResetLink: { id: 'auth.invalidResetLink', defaultMessage: 'Invalid recovery link.' },
  authTagline: { id: 'auth.tagline', defaultMessage: 'Tournament operations' },
  authPasswordUpdated: {
    id: 'auth.passwordUpdated',
    defaultMessage: 'Password updated. You can now sign in.',
  },
  authForgotLinkSent: {
    id: 'auth.forgotLinkSent',
    defaultMessage: 'If the email exists, a link has been sent.',
  },
  authSessionExpired: {
    id: 'auth.sessionExpired',
    defaultMessage: 'Your session expired. Please sign in again.',
  },
  tournamentPublicSite: { id: 'control.tournament.publicSite', defaultMessage: 'Public site' },
  tournamentTvDisplay: { id: 'control.tournament.tvDisplay', defaultMessage: 'TV display' },
  tournamentPublicSiteShort: { id: 'control.tournament.publicSiteShort', defaultMessage: 'Public' },
  tournamentTvDisplayShort: { id: 'control.tournament.tvDisplayShort', defaultMessage: 'TV' },

  // Sidenav (lib/dashboard.ts SIDENAV)
  navDashboard: { id: 'control.nav.dashboard', defaultMessage: 'Dashboard' },
  navLiveConsole: { id: 'control.nav.liveConsole', defaultMessage: 'Live console' },
  navTournaments: { id: 'control.nav.tournaments', defaultMessage: 'Tournaments' },
  navRoles: { id: 'control.nav.roles', defaultMessage: 'Roles' },
  navOrganization: { id: 'control.nav.organization', defaultMessage: 'Organization' },
  navAnalytics: { id: 'control.nav.analytics', defaultMessage: 'Analytics' },
  navResources: { id: 'control.nav.resources', defaultMessage: 'Venues & officials' },
  navAuditTrail: { id: 'control.nav.auditTrail', defaultMessage: 'Audit trail' },
  shellNavGroupOverview: {
    id: 'control.shell.navGroup.overview',
    defaultMessage: 'Overview',
  },
  shellNavGroupTeamsRosters: {
    id: 'control.shell.navGroup.teamsRosters',
    defaultMessage: 'Teams and rosters',
  },
  shellNavGroupZonesGroups: {
    id: 'control.shell.navGroup.zonesGroups',
    defaultMessage: 'Zones and groups',
  },
  shellNavGroupSeedingBrackets: {
    id: 'control.shell.navGroup.seedingBrackets',
    defaultMessage: 'Seeding and brackets',
  },
  shellNavGroupSchedule: {
    id: 'control.shell.navGroup.schedule',
    defaultMessage: 'Schedule',
  },
  shellNavGroupVenues: {
    id: 'control.shell.navGroup.venues',
    defaultMessage: 'Venues',
  },
  shellNavGroupOfficials: {
    id: 'control.shell.navGroup.officials',
    defaultMessage: 'Officials',
  },
  shellNavGroupBroadcast: {
    id: 'control.shell.navGroup.broadcast',
    defaultMessage: 'Broadcast',
  },
  shellNavGroupAdministration: {
    id: 'control.shell.navGroup.administration',
    defaultMessage: 'Administration',
  },
  shellPreferences: { id: 'control.shell.preferences', defaultMessage: 'Preferences' },
  shellScopeActionOpenLiveConsole: {
    id: 'control.shell.scopeAction.openLiveConsole',
    defaultMessage: 'Open live console',
  },
  shellScopeActionEditTournamentSettings: {
    id: 'control.shell.scopeAction.editTournamentSettings',
    defaultMessage: 'Edit tournament settings',
  },
  navPlatformAdministration: {
    id: 'control.nav.platformAdministration',
    defaultMessage: 'Platform administration',
  },

  // Installation-wide super-admin console.
  platformSectionLabel: { id: 'control.platform.sectionLabel', defaultMessage: 'Installation' },
  platformTitle: { id: 'control.platform.title', defaultMessage: 'Platform administration' },
  platformDescription: {
    id: 'control.platform.description',
    defaultMessage: 'Create organizations and manage installed tournament modules.',
  },
  platformOrganizationHeading: {
    id: 'control.platform.organization.heading',
    defaultMessage: 'Create organization',
  },
  platformOrganizationDescription: {
    id: 'control.platform.organization.description',
    defaultMessage: 'Creates the organization and immediately invites its first administrator.',
  },
  platformOrganizationAlias: { id: 'control.platform.organization.alias', defaultMessage: 'Alias' },
  platformOrganizationName: { id: 'control.platform.organization.name', defaultMessage: 'Name' },
  platformPrimaryLanguage: {
    id: 'control.platform.organization.language',
    defaultMessage: 'Primary language',
  },
  platformTimezone: { id: 'control.platform.organization.timezone', defaultMessage: 'Time zone' },
  platformFirstAdminEmail: {
    id: 'control.platform.organization.adminEmail',
    defaultMessage: 'First administrator email',
  },
  platformFirstAdminRole: {
    id: 'control.platform.organization.adminRole',
    defaultMessage: 'First administrator role',
  },
  platformInviteAdministrator: {
    id: 'control.platform.organization.inviteAdministrator',
    defaultMessage: 'Invite administrator',
  },
  platformCreateOrganization: {
    id: 'control.platform.organization.create',
    defaultMessage: 'Create organization',
  },
  platformOrganizationReady: {
    id: 'control.platform.organization.ready',
    defaultMessage: 'Organization {alias} created. Invite its first administrator.',
  },
  platformOrganizationCreated: {
    id: 'control.platform.organization.created',
    defaultMessage: 'Organization {alias} created and administrator invited.',
  },
  platformUsersHeading: {
    id: 'control.platform.users.heading',
    defaultMessage: 'User administration',
  },
  platformUsersDescription: {
    id: 'control.platform.users.description',
    defaultMessage:
      'Manage installation super-admins, or drill into one organization to manage its users.',
  },
  platformManageOrganizationAlias: {
    id: 'control.platform.users.manageOrganizationAlias',
    defaultMessage: 'Organization alias',
  },
  platformManageOrganizationUsers: {
    id: 'control.platform.users.manageOrganizationUsers',
    defaultMessage: 'Manage users',
  },
  platformSuperAdminsHeading: {
    id: 'control.platform.users.superAdminsHeading',
    defaultMessage: 'Installation super-admins',
  },
  platformNoSuperAdmins: {
    id: 'control.platform.users.noSuperAdmins',
    defaultMessage: 'No installation super-admins yet.',
  },
  platformSuperAdminPrincipalId: {
    id: 'control.platform.users.superAdminPrincipalId',
    defaultMessage: 'Principal ID',
  },
  platformSuperAdminLabel: {
    id: 'control.platform.users.superAdminLabel',
    defaultMessage: 'Super-admin {position}',
  },
  platformSuperAdminRemoveLabel: {
    id: 'control.platform.users.removeSuperAdmin',
    defaultMessage: 'Remove super-admin {position}',
  },
  platformCreateSuperAdmin: {
    id: 'control.platform.users.createSuperAdmin',
    defaultMessage: 'Grant super-admin',
  },
  platformModulesHeading: {
    id: 'control.platform.modules.heading',
    defaultMessage: 'Installed modules',
  },
  platformModulesDescription: {
    id: 'control.platform.modules.description',
    defaultMessage: 'Install, remove, verify, and check published module updates.',
  },
  platformAuthorDiscipline: {
    id: 'control.platform.modules.authorDiscipline',
    defaultMessage: 'Author a discipline',
  },
  platformAuthorProfile: {
    id: 'control.platform.modules.authorProfile',
    defaultMessage: 'Author a tournament profile',
  },
  platformContribute: { id: 'control.platform.modules.contribute', defaultMessage: 'Contribute' },
  platformModuleContributed: {
    id: 'control.platform.modules.contributed',
    defaultMessage: 'Opened pull request: {url}',
  },
  platformCheckUpdates: {
    id: 'control.platform.modules.checkUpdates',
    defaultMessage: 'Check for updates',
  },
  platformUpdatesAvailable: {
    id: 'control.platform.modules.updatesAvailable',
    defaultMessage: 'Available module updates',
  },
  // the editorial presentation of an update that is already listed here.
  platformUpdateEyebrow: {
    id: 'control.platform.modules.updateEyebrow',
    defaultMessage: 'Module update',
  },
  platformUpdateHeadline: {
    id: 'control.platform.modules.updateHeadline',
    defaultMessage: '{alias} {currentVersion} → {latestVersion}',
  },
  platformUpdateKind: {
    id: 'control.platform.modules.updateKind',
    defaultMessage: 'Upgrade type: {upgrade}',
  },
  platformUpdateCalloutTitle: {
    id: 'control.platform.modules.updateCalloutTitle',
    defaultMessage: 'Install this version',
  },
  platformUpdateCalloutDescription: {
    id: 'control.platform.modules.updateCalloutDescription',
    defaultMessage:
      'Enter the alias below and install it. Modules are installed through the seed application; nothing is applied from this list.',
  },
  platformModuleAlias: { id: 'control.platform.modules.alias', defaultMessage: 'Module alias' },
  platformVersionRange: {
    id: 'control.platform.modules.range',
    defaultMessage: 'Version range (optional)',
  },
  platformAlternateSource: {
    id: 'control.platform.modules.source',
    defaultMessage: 'Alternate source (one use only)',
  },
  platformInstallModule: {
    id: 'control.platform.modules.install',
    defaultMessage: 'Install module',
  },
  platformModuleInstalled: {
    id: 'control.platform.modules.installed',
    defaultMessage: '{alias} {version} installed.',
  },
  platformModuleRemoved: {
    id: 'control.platform.modules.removed',
    defaultMessage: '{alias} removed.',
  },
  platformRemoveConfirm: {
    id: 'control.platform.modules.removeConfirm',
    defaultMessage: 'Remove {alias} from this installation?',
  },
  platformLoadingModules: {
    id: 'control.platform.modules.loading',
    defaultMessage: 'Loading installed modules…',
  },
  platformNoModules: {
    id: 'control.platform.modules.empty',
    defaultMessage: 'No modules are installed.',
  },
  platformKind: { id: 'control.platform.modules.kind', defaultMessage: 'Kind' },
  platformVersion: { id: 'control.platform.modules.version', defaultMessage: 'Version' },
  platformSourceKind: { id: 'control.platform.modules.sourceKind', defaultMessage: 'Source' },
  platformAuthor: { id: 'control.platform.modules.author', defaultMessage: 'Author' },
  platformActions: { id: 'control.platform.modules.actions', defaultMessage: 'Actions' },
  platformVerify: { id: 'control.platform.modules.verify', defaultMessage: 'Verify' },
  platformRemove: { id: 'control.platform.modules.remove', defaultMessage: 'Remove' },
  platformVerified: { id: 'control.platform.modules.verified', defaultMessage: 'Verified' },
  platformVerificationPassed: {
    id: 'control.platform.modules.verificationPassed',
    defaultMessage: '{alias} passed verification.',
  },
  platformVerificationFailed: {
    id: 'control.platform.modules.verificationFailed',
    defaultMessage: '{alias} failed verification.',
  },

  // Tournament lifecycle labels (lib/dashboard.ts LIFECYCLE_PRESENTATION)
  lifecycleLive: { id: 'control.lifecycle.live', defaultMessage: 'LIVE' },
  lifecycleInProgress: { id: 'control.lifecycle.inProgress', defaultMessage: 'In progress' },
  lifecycleUpcoming: { id: 'control.lifecycle.upcoming', defaultMessage: 'Upcoming' },
  lifecycleDraft: { id: 'control.lifecycle.draft', defaultMessage: 'Draft' },
  lifecycleFinished: { id: 'control.lifecycle.finished', defaultMessage: 'Finished' },

  // Dashboard (QuickStats.tsx, TournamentSummaryCard.tsx, ActivityLog.tsx, Dashboard.tsx)
  dashboardSummary: { id: 'control.dashboard.summary', defaultMessage: 'Summary' },
  // a measurement that does not exist says so, rather than reading as zero.
  // the authored module document, shown as the file it becomes.
  descriptorDocumentRegion: {
    id: 'control.descriptor.documentRegion',
    defaultMessage: 'Authored module document',
  },
  descriptorDocumentCopy: {
    id: 'control.descriptor.documentCopy',
    defaultMessage: 'Copy the module document',
  },
  descriptorDocumentCopied: { id: 'control.descriptor.documentCopied', defaultMessage: 'Copied' },
  descriptorDocumentCopyFailed: {
    id: 'control.descriptor.documentCopyFailed',
    defaultMessage: 'Copy failed — select the text to copy it',
  },
  metricUnavailable: { id: 'control.metric.unavailable', defaultMessage: 'Not available' },
  metricDemonstration: {
    id: 'control.metric.demonstration',
    defaultMessage: 'Demonstration figure',
  },
  dashboardDescription: {
    id: 'control.dashboard.description',
    defaultMessage: 'Tournaments, registrations and broadcast devices for your organization.',
  },
  dashboardSearchLabel: {
    id: 'control.dashboard.searchLabel',
    defaultMessage: 'Search tournaments',
  },
  dashboardSearchPlaceholder: {
    id: 'control.dashboard.searchPlaceholder',
    defaultMessage: 'Search by tournament name',
  },
  dashboardFiltersLabel: {
    id: 'control.dashboard.filtersLabel',
    defaultMessage: 'Tournament status',
  },
  dashboardFilterAll: { id: 'control.dashboard.filterAll', defaultMessage: 'All' },
  dashboardResultCount: {
    id: 'control.dashboard.resultCount',
    defaultMessage: '{count, plural, one {# tournament} other {# tournaments}}',
  },
  dashboardNoMatchingTournaments: {
    id: 'control.dashboard.noMatchingTournaments',
    defaultMessage: 'No tournaments match your search and filters.',
  },
  dashboardActiveTournamentsContext: {
    id: 'control.dashboard.activeTournamentsContext',
    defaultMessage: 'Currently in progress',
  },
  dashboardPendingRegistrationsContext: {
    id: 'control.dashboard.pendingRegistrationsContext',
    defaultMessage: 'Waiting for organization review',
  },
  dashboardActiveTournaments: {
    id: 'control.dashboard.activeTournaments',
    defaultMessage: 'Active tournaments',
  },
  dashboardPendingRegistrations: {
    id: 'control.dashboard.pendingRegistrations',
    defaultMessage: 'Pending registrations',
  },
  dashboardMatchesToday: {
    id: 'control.dashboard.matchesToday',
    defaultMessage: 'Matches today',
  },
  dashboardRecentActivity: {
    id: 'control.dashboard.recentActivity',
    defaultMessage: 'Recent activity',
  },
  dashboardActivityGroupedSummary: {
    id: 'control.dashboard.activityGroupedSummary',
    defaultMessage: '{count} matching actions in 5 minutes',
  },
  dashboardNoActivityYet: {
    id: 'control.dashboard.noActivityYet',
    defaultMessage: 'No activity yet.',
  },
  dashboardTournaments: { id: 'control.dashboard.tournaments', defaultMessage: 'Tournaments' },
  dashboardNoTournaments: {
    id: 'control.dashboard.noTournaments',
    defaultMessage: 'This organization has no tournaments yet.',
  },
  dashboardCreateTournament: {
    id: 'control.dashboard.createTournament',
    defaultMessage: 'Create tournament',
  },
  dashboardNoTournamentsCta: {
    id: 'control.dashboard.noTournamentsCta',
    defaultMessage: 'Create your first tournament',
  },
  dashboardPairTvTournament: {
    id: 'control.dashboard.pairTvTournament',
    defaultMessage: 'Tournament for TV pairing',
  },
  dashboardPairTvNeedsTournament: {
    id: 'control.dashboard.pairTvNeedsTournament',
    defaultMessage: 'Create a tournament before pairing a TV screen.',
  },
  dashboardParticipantsCsv: {
    id: 'control.dashboard.participantsCsv',
    defaultMessage: 'Teams CSV',
  },
  dashboardIndividualsCsv: {
    id: 'control.dashboard.individualsCsv',
    defaultMessage: 'Individual participants CSV',
  },
  dashboardExportColumnsTitle: {
    id: 'control.dashboard.exportColumns.title',
    defaultMessage: 'Personal data in export',
  },
  dashboardExportColumnsIntro: {
    id: 'control.dashboard.exportColumns.intro',
    defaultMessage:
      'Choose which personal-data columns to include. Clear an option to omit that data from the downloaded file.',
  },
  dashboardExportColumnName: {
    id: 'control.dashboard.exportColumns.name',
    defaultMessage: 'Participant name',
  },
  dashboardExportColumnIdentityDocument: {
    id: 'control.dashboard.exportColumns.identityDocument',
    defaultMessage: 'Identity document (type and number)',
  },
  dashboardExportColumnsDownload: {
    id: 'control.dashboard.exportColumns.download',
    defaultMessage: 'Download CSV',
  },
  dashboardExportColumnsCancel: {
    id: 'control.dashboard.exportColumns.cancel',
    defaultMessage: 'Cancel',
  },
  dashboardExportFailed: {
    id: 'control.dashboard.export.failed',
    defaultMessage: 'CSV export failed. Try again.',
  },
  dashboardPublishAction: {
    id: 'control.dashboard.publish.action',
    defaultMessage: 'Publish tournament',
  },
  dashboardPublishTitle: {
    id: 'control.dashboard.publish.title',
    defaultMessage: 'Review before publishing {name}',
  },
  dashboardPublishIntro: {
    id: 'control.dashboard.publish.intro',
    defaultMessage:
      'Review the public pages and participant information that will be visible after publishing.',
  },
  dashboardPublishOverview: {
    id: 'control.dashboard.publish.overview',
    defaultMessage: 'Tournament overview',
  },
  dashboardPublishMatches: {
    id: 'control.dashboard.publish.matches',
    defaultMessage: 'Matches and results',
  },
  dashboardPublishStandings: {
    id: 'control.dashboard.publish.standings',
    defaultMessage: 'Standings',
  },
  dashboardPublishSchedule: {
    id: 'control.dashboard.publish.schedule',
    defaultMessage: 'Schedule, venues and officials',
  },
  dashboardPublishYouthHidden: {
    id: 'control.dashboard.publish.youthHidden',
    defaultMessage:
      'Because this tournament includes minors and youth profiles are hidden, their names appear without photos, nationalities, public profiles or career records.',
  },
  dashboardPublishYouthProfilesVisible: {
    id: 'control.dashboard.publish.youthProfilesVisible',
    defaultMessage:
      'This tournament includes minors and public youth profiles are enabled. Profiles may show names, photos, nationalities and career records. People hidden from public pages remain hidden.',
  },
  dashboardPublishReviewPrivacy: {
    id: 'control.dashboard.publish.reviewPrivacy',
    defaultMessage: 'Review privacy settings',
  },
  dashboardPublishProfilesVisible: {
    id: 'control.dashboard.publish.profilesVisible',
    defaultMessage:
      'Public player profiles may show names, photos, nationalities and career records. People hidden from public pages remain hidden.',
  },
  dashboardPublishPrivacyChanged: {
    id: 'control.dashboard.publish.privacyChanged',
    defaultMessage:
      'Privacy settings changed after this preview. Review the updated visibility summary before confirming.',
  },
  dashboardPublishCancel: {
    id: 'control.dashboard.publish.cancel',
    defaultMessage: 'Cancel',
  },
  dashboardPublishSuccess: {
    id: 'control.dashboard.publish.success',
    defaultMessage: 'Tournament published.',
  },
  dashboardPublishUnavailable: {
    id: 'control.dashboard.publish.unavailable',
    defaultMessage: 'The publication preview is unavailable.',
  },
  dashboardResultsCsv: { id: 'control.dashboard.resultsCsv', defaultMessage: 'Results CSV' },
  dashboardStandingsCsv: {
    id: 'control.dashboard.standingsCsv',
    defaultMessage: 'Standings CSV',
  },
  dashboardConfigurationJson: {
    id: 'control.dashboard.configurationJson',
    defaultMessage: 'Export configuration JSON',
  },
  dashboardArchive: { id: 'control.dashboard.archive', defaultMessage: 'Archive' },

  // Device heartbeat (lib/device-heartbeat.ts, DeviceHeartbeat.tsx)
  heartbeatOnline: { id: 'control.heartbeat.online', defaultMessage: 'Online' },
  heartbeatStale: { id: 'control.heartbeat.stale', defaultMessage: 'No signal' },
  heartbeatNeverSeen: {
    id: 'control.heartbeat.neverSeen',
    defaultMessage: 'Never connected',
  },
  heartbeatRevoked: { id: 'control.heartbeat.revoked', defaultMessage: 'Revoked' },
  deviceHeartbeatSectionLabel: {
    id: 'control.deviceHeartbeat.sectionLabel',
    defaultMessage: 'TV screen status',
  },
  deviceHeartbeatTitle: { id: 'control.deviceHeartbeat.title', defaultMessage: 'TV screens' },
  deviceHeartbeatUnnamedToken: {
    id: 'control.deviceHeartbeat.unnamedToken',
    defaultMessage: 'Unlabelled display',
  },
  deviceHeartbeatEmpty: {
    id: 'control.deviceHeartbeat.empty',
    defaultMessage: 'No TV devices provisioned yet.',
  },
  deviceHeartbeatLastSeen: {
    id: 'control.deviceHeartbeat.lastSeen',
    defaultMessage: 'last signal',
  },

  // Bracket canvas (BracketCanvas.tsx)
  bracketZoomOut: { id: 'control.bracket.zoomOut', defaultMessage: 'Zoom out' },
  bracketZoomIn: { id: 'control.bracket.zoomIn', defaultMessage: 'Zoom in' },
  bracketEmpty: {
    id: 'control.bracket.empty',
    defaultMessage: 'No structure has been generated for this stage yet.',
  },
  bracketGroupLabel: { id: 'control.bracket.groupLabel', defaultMessage: 'Bracket' },
  bracketSeriesDecided: { id: 'control.bracket.seriesDecided', defaultMessage: 'Decided' },
  bracketSeriesPending: { id: 'control.bracket.seriesPending', defaultMessage: 'Pending' },
  bracketSeriesScore: {
    id: 'control.bracket.seriesScore',
    defaultMessage: 'Series: {home}–{away}',
  },
  bracketSeriesRemaining: {
    id: 'control.bracket.seriesRemaining',
    defaultMessage: 'Remaining: {count, plural, one {Leg {legs}} other {Legs {legs}}}',
  },
  bracketSeriesAnulled: {
    id: 'control.bracket.seriesAnulled',
    defaultMessage: 'Anulled: {count, plural, one {Leg {legs}} other {Legs {legs}}}',
  },

  // Mutation feedback (lib/mutation-feedback.ts)
  mutationBlockedAfterResults: {
    id: 'control.mutation.blockedAfterResults',
    defaultMessage:
      'This change can no longer be applied through normal editing: use the audited correction flow.',
  },
  mutationRequiresRebuild: {
    id: 'control.mutation.requiresRebuild',
    defaultMessage:
      '{count, plural, =0 {This change requires regenerating the competitive structure.} one {This change requires regenerating # fixture.} other {This change requires regenerating # fixtures.}}',
  },

  // SeedingBuilderTemplate.tsx
  seedingSectionLabel: {
    id: 'control.seeding.sectionLabel',
    defaultMessage: 'Seeding and bracket',
  },
  seedingTitle: { id: 'control.seeding.title', defaultMessage: 'Seeding' },
  seedingUndo: { id: 'control.seeding.undo', defaultMessage: 'Undo' },
  seedingRedo: { id: 'control.seeding.redo', defaultMessage: 'Redo' },
  seedingRandomizeUnlocked: {
    id: 'control.seeding.randomizeUnlocked',
    defaultMessage: 'Shuffle unlocked',
  },
  seedingPublish: { id: 'control.seeding.publish', defaultMessage: 'Publish seeding' },
  seedingOrder: { id: 'control.seeding.order', defaultMessage: 'Seeding order' },
  seedingToggleLockAriaLabel: {
    id: 'control.seeding.toggleLockAriaLabel',
    defaultMessage: '{locked, select, true {Release seed {seed}} other {Lock seed {seed}}}',
  },
  seedingLocked: { id: 'control.seeding.locked', defaultMessage: 'Locked' },
  seedingUnlocked: { id: 'control.seeding.unlocked', defaultMessage: 'Unlocked' },
  seedingNoParticipants: {
    id: 'control.seeding.noParticipants',
    defaultMessage: 'This stage has no participants.',
  },
  seedingGeneratedBracket: {
    id: 'control.seeding.generatedBracket',
    defaultMessage: 'Generated bracket',
  },
  seedingUnresolvedEntrant: {
    id: 'control.seeding.unresolvedEntrant',
    defaultMessage: 'Entrant {id}',
  },

  // Reports/disputes (lib/reports.ts, ReportReviewPage.tsx)
  reportKindReport: { id: 'control.report.kind.report', defaultMessage: 'Proposed result' },
  reportKindDispute: { id: 'control.report.kind.dispute', defaultMessage: 'Dispute' },
  reportGenericSummary: {
    id: 'control.report.genericSummary',
    defaultMessage: 'Result proposed by the participant — see detail.',
  },
  reportSectionLabel: {
    id: 'control.report.sectionLabel',
    defaultMessage: 'Pending reports and disputes',
  },
  reportTitle: { id: 'control.report.title', defaultMessage: 'Pending reports and disputes' },
  reportLoading: { id: 'control.report.loading', defaultMessage: 'Loading reports...' },
  reportLoadFailed: {
    id: 'control.report.loadFailed',
    defaultMessage: 'Could not load the reports.',
  },
  reportEmpty: {
    id: 'control.report.empty',
    defaultMessage: 'There are no pending reports or disputes.',
  },
  reportAttachedEvidence: {
    id: 'control.report.attachedEvidence',
    defaultMessage: 'Attached evidence',
  },
  reportDismiss: { id: 'control.report.dismiss', defaultMessage: 'Dismiss' },

  // TournamentAuthoringTemplate.tsx
  authoringLoadingDisciplines: {
    id: 'control.authoring.loadingDisciplines',
    defaultMessage: 'Loading disciplines...',
  },
  authoringNoDisciplines: {
    id: 'control.authoring.noDisciplines',
    defaultMessage: 'No disciplines are installed.',
  },
  authoringLoadFailed: {
    id: 'control.authoring.loadFailed',
    defaultMessage: 'Could not load the disciplines.',
  },
  authoringCreating: {
    id: 'control.authoring.creating',
    defaultMessage: 'Creating tournament...',
  },
  authoringCreated: {
    id: 'control.authoring.created',
    defaultMessage: 'Tournament created: {alias}',
  },
  authoringEmblemFailed: {
    id: 'control.authoring.emblemFailed',
    defaultMessage:
      'Tournament {alias} was created, but its emblem could not be uploaded. Add it from the tournament settings.',
  },
  authoringCreateFailed: {
    id: 'control.authoring.createFailed',
    defaultMessage: 'Could not create the tournament.',
  },

  // MatchConsolePage.tsx
  matchConsoleLoading: {
    id: 'control.matchConsole.loading',
    defaultMessage: 'Loading match control...',
  },
  matchConsoleLoadFailed: {
    id: 'control.matchConsole.loadFailed',
    defaultMessage: 'Could not load the match’s authoritative state.',
  },
  matchConsoleOperationRejected: {
    id: 'control.matchConsole.operationRejected',
    defaultMessage: 'The operation was rejected.',
  },
  matchConsoleFinalizeNotConfirmed: {
    id: 'control.matchConsole.finalizeNotConfirmed',
    defaultMessage: 'Finalization could not be confirmed.',
  },
  matchConsoleSectionLabel: {
    id: 'control.matchConsole.sectionLabel',
    defaultMessage: 'Operate match',
  },
  matchConsoleBreadcrumb: {
    id: 'control.matchConsole.breadcrumb',
    defaultMessage: '{tournamentAlias} / Match {matchId}',
  },
  matchConsoleTitle: {
    id: 'control.matchConsole.title',
    defaultMessage: 'Match operations',
  },
  matchConsoleLive: { id: 'control.matchConsole.live', defaultMessage: 'LIVE' },
  matchConsoleAwaitingProjection: {
    id: 'control.matchConsole.awaitingProjection',
    defaultMessage: 'Awaiting authoritative projection...',
  },
  // Sync status — always visible, not only surfaced on failure.
  matchConsoleSyncState: {
    id: 'control.matchConsole.syncState',
    defaultMessage: 'Sync status: {state}',
  },
  matchConsoleOnline: { id: 'control.matchConsole.online', defaultMessage: 'Online' },
  matchConsoleOffline: { id: 'control.matchConsole.offline', defaultMessage: 'Offline' },
  matchConsoleQueuedCount: {
    id: 'control.matchConsole.queuedCount',
    defaultMessage:
      '{count, plural, =0 {No queued actions} one {# queued action} other {# queued actions}}',
  },
  matchConsoleLastSynced: {
    id: 'control.matchConsole.lastSynced',
    defaultMessage: 'Last synced {time}',
  },
  matchConsoleNeverSynced: {
    id: 'control.matchConsole.neverSynced',
    defaultMessage: 'Not yet synced',
  },
  interactionLoading: { id: 'control.interaction.loading', defaultMessage: 'Loading {thing}' },
  interactionEmptyHeading: {
    id: 'control.interaction.emptyHeading',
    defaultMessage: 'Nothing here yet',
  },
  interactionEmptyDescription: {
    id: 'control.interaction.emptyDescription',
    defaultMessage: 'Start by adding the first item.',
  },
  interactionWhoCanAct: {
    id: 'control.interaction.whoCanAct',
    defaultMessage: 'An organization admin can create tournaments.',
  },
  interactionStale: { id: 'control.interaction.stale', defaultMessage: 'Stale' },
  interactionRetry: { id: 'control.interaction.retry', defaultMessage: 'Retry' },
  interactionRetryIn: {
    id: 'control.interaction.retryIn',
    defaultMessage: 'Retrying in {seconds} s',
  },
  interactionReadFailed: {
    id: 'control.interaction.readFailed',
    defaultMessage: "Couldn't load {thing}. Retrying in {seconds} s.",
  },
  interactionFailedEmpty: {
    id: 'control.interaction.failedEmpty',
    defaultMessage: "Couldn't load {thing}.",
  },
  interactionQueued: { id: 'control.interaction.queued', defaultMessage: 'Queued' },
  interactionSent: { id: 'control.interaction.sent', defaultMessage: 'Sent' },
  interactionConfirmed: { id: 'control.interaction.confirmed', defaultMessage: 'Confirmed' },
  interactionRefused: { id: 'control.interaction.refused', defaultMessage: 'Refused' },
  interactionOnline: { id: 'control.interaction.online', defaultMessage: 'Online' },
  interactionOffline: { id: 'control.interaction.offline', defaultMessage: 'Offline' },
  interactionLastSynced: {
    id: 'control.interaction.lastSynced',
    defaultMessage: 'Last synced {time}',
  },
  interactionNeverSynced: {
    id: 'control.interaction.neverSynced',
    defaultMessage: 'Not yet synced',
  },
  interactionQueuedCount: {
    id: 'control.interaction.queuedCount',
    defaultMessage: '{count, plural, one {# queued action} other {# queued actions}}',
  },
  interactionRefusedCount: {
    id: 'control.interaction.refusedCount',
    defaultMessage: '{count, plural, one {# refused action} other {# refused actions}}',
  },
  matchConsoleClockCommands: {
    id: 'control.matchConsole.clockCommands',
    defaultMessage: 'Clock commands',
  },
  matchConsolePauseClock: { id: 'control.matchConsole.pauseClock', defaultMessage: 'Pause' },
  matchConsoleEndSegment: { id: 'control.matchConsole.endSegment', defaultMessage: 'End segment' },
  matchConsoleStartMatch: { id: 'control.matchConsole.startMatch', defaultMessage: 'Start match' },
  matchConsoleStartSegment: {
    id: 'control.matchConsole.startSegment',
    defaultMessage: 'Start segment',
  },
  matchConsoleResume: { id: 'control.matchConsole.resume', defaultMessage: 'Resume' },
  matchConsoleReopenSegment: {
    id: 'control.matchConsole.reopenSegment',
    defaultMessage: 'Reopen segment…',
  },
  matchConsoleAnotherSegmentRunning: {
    id: 'control.matchConsole.anotherSegmentRunning',
    defaultMessage: '{segment} is running. Pause or end it before starting or resuming another.',
  },
  matchConsoleCorrectTimeLabel: {
    id: 'control.matchConsole.correctTimeLabel',
    defaultMessage: 'Time (mm:ss)',
  },
  matchConsoleCorrectTime: { id: 'control.matchConsole.correctTime', defaultMessage: 'Correct' },
  matchConsoleReopenConfirm: {
    id: 'control.matchConsole.reopenConfirm',
    defaultMessage:
      'Reopen {segment}? It returns to paused with its time kept. The reason is recorded in the audit trail.',
  },
  matchConsoleReopenReason: { id: 'control.matchConsole.reopenReason', defaultMessage: 'Reason' },
  matchConsoleReopenConfirmButton: {
    id: 'control.matchConsole.reopenConfirmButton',
    defaultMessage: 'Reopen segment',
  },
  matchConsoleSegmentStatePaused: {
    id: 'control.matchConsole.segmentStatePaused',
    defaultMessage: 'paused',
  },
  matchConsoleExpandLedger: {
    id: 'control.matchConsole.expandLedger',
    defaultMessage: 'Show full history',
  },
  matchConsoleCollapseLedger: {
    id: 'control.matchConsole.collapseLedger',
    defaultMessage: 'Show less',
  },
  matchConsoleBracketContext: {
    id: 'control.matchConsole.bracketContext',
    defaultMessage: 'Where this match sits',
  },
  matchConsoleExpandBracket: {
    id: 'control.matchConsole.expandBracket',
    defaultMessage: 'Show bracket',
  },
  matchConsoleCollapseBracket: {
    id: 'control.matchConsole.collapseBracket',
    defaultMessage: 'Hide bracket',
  },
  matchConsoleUnnamedEntrant: {
    id: 'control.matchConsole.unnamedEntrant',
    defaultMessage: 'Unnamed entrant',
  },
  matchConsoleRefusedAction: {
    id: 'control.matchConsole.refusedAction',
    defaultMessage: 'Refused ({kind}): {reason}',
  },
  matchConsoleRefusedContents: {
    id: 'control.matchConsole.refusedContents',
    defaultMessage: 'You recorded: {contents}',
  },
  matchConsoleDismiss: { id: 'control.matchConsole.dismiss', defaultMessage: 'Dismiss' },
  matchConsoleControls: {
    id: 'control.matchConsole.controls',
    defaultMessage: 'Match controls',
  },
  matchConsoleCurrentScoreboard: {
    id: 'control.matchConsole.currentScoreboard',
    defaultMessage: 'Current scoreboard',
  },
  matchConsoleClockAndPeriod: {
    id: 'control.matchConsole.clockAndPeriod',
    defaultMessage: 'Clock and segment',
  },
  matchConsoleSegment: { id: 'control.matchConsole.segment', defaultMessage: 'Segment' },
  matchConsoleActiveSegment: {
    id: 'control.matchConsole.activeSegment',
    defaultMessage: 'Active segment',
  },
  matchConsoleNoSegments: {
    id: 'control.matchConsole.noSegments',
    defaultMessage: 'This match has no segments yet.',
  },
  matchConsoleStartCreates: {
    id: 'control.matchConsole.startCreates',
    defaultMessage:
      '{count, plural, one {Start creates # {type} segment} other {Start creates # {type} segments}}',
  },
  matchConsoleAddSegment: {
    id: 'control.matchConsole.addSegment',
    defaultMessage: 'Add segment',
  },
  matchConsoleAddSegmentLabel: {
    id: 'control.matchConsole.addSegmentLabel',
    defaultMessage: 'Segment to add',
  },
  matchConsoleOutsidePlan: {
    id: 'control.matchConsole.outsidePlan',
    defaultMessage: '(outside the plan)',
  },
  matchConsoleNoEvents: {
    id: 'control.matchConsole.noEvents',
    defaultMessage: 'No events to show.',
  },
  matchConsoleRecordEvent: {
    id: 'control.matchConsole.recordEvent',
    defaultMessage: 'Record event',
  },
  matchConsoleParticipant: {
    id: 'control.matchConsole.participant',
    defaultMessage: 'Participant',
  },
  matchConsoleEventParticipant: {
    id: 'control.matchConsole.eventParticipant',
    defaultMessage: 'Event participant',
  },
  matchConsolePerson: { id: 'control.matchConsole.person', defaultMessage: 'Person' },
  matchConsoleEventPerson: {
    id: 'control.matchConsole.eventPerson',
    defaultMessage: 'Event person',
  },
  matchConsoleStaff: { id: 'control.matchConsole.staff', defaultMessage: 'Staff' },
  matchConsoleEventStaff: {
    id: 'control.matchConsole.eventStaff',
    defaultMessage: 'Event staff',
  },
  matchConsoleNoAttribution: {
    id: 'control.matchConsole.noAttribution',
    defaultMessage: 'No attribution',
  },
  matchConsoleEventOutcome: {
    id: 'control.matchConsole.eventOutcome',
    defaultMessage: 'Event outcome',
  },
  matchConsoleDescription: {
    id: 'control.matchConsole.description',
    defaultMessage: 'Description',
  },
  matchConsoleEventDescription: {
    id: 'control.matchConsole.eventDescription',
    defaultMessage: 'Event description',
  },
  matchConsoleFinalize: { id: 'control.matchConsole.finalize', defaultMessage: 'Finalize' },
  matchConsoleFinalizeMatch: {
    id: 'control.matchConsole.finalizeMatch',
    defaultMessage: 'Finalize match',
  },
  matchConsoleFinalizeImmutable: {
    id: 'control.matchConsole.finalizeImmutable',
    defaultMessage: 'The result will be recorded as an immutable fact.',
  },
  matchConsoleFinalizeCorrections: {
    id: 'control.matchConsole.finalizeCorrections',
    defaultMessage: 'Later corrections will preserve the reason and history.',
  },
  matchConsoleCancel: { id: 'control.matchConsole.cancel', defaultMessage: 'Cancel' },
  matchConsoleConfirmFinalization: {
    id: 'control.matchConsole.confirmFinalization',
    defaultMessage: 'Confirm finalization',
  },
  matchConsoleFinalizeWinnerLegend: {
    id: 'control.matchConsole.finalizeWinnerLegend',
    defaultMessage: 'Winner',
  },
  matchConsoleFinalizeNoWinner: {
    id: 'control.matchConsole.finalizeNoWinner',
    defaultMessage: 'No winner recorded',
  },
  matchConsoleLedgerAndStatus: {
    id: 'control.matchConsole.ledgerAndStatus',
    defaultMessage: 'Ledger and status',
  },
  matchConsoleActiveTimers: {
    id: 'control.matchConsole.activeTimers',
    defaultMessage: 'Active timers',
  },
  matchConsoleNoActiveTimers: {
    id: 'control.matchConsole.noActiveTimers',
    defaultMessage: 'No active timers.',
  },
  matchConsoleResolve: { id: 'control.matchConsole.resolve', defaultMessage: 'Resolve' },
  matchConsoleEventLedger: {
    id: 'control.matchConsole.eventLedger',
    defaultMessage: 'Event ledger',
  },
  matchConsoleAll: { id: 'control.matchConsole.all', defaultMessage: 'All' },
  matchConsoleCategoryPositive: {
    id: 'control.matchConsole.categoryPositive',
    defaultMessage: 'Positive',
  },
  matchConsoleCategoryNegative: {
    id: 'control.matchConsole.categoryNegative',
    defaultMessage: 'Negative',
  },
  matchConsoleCategoryNeutral: {
    id: 'control.matchConsole.categoryNeutral',
    defaultMessage: 'Neutral',
  },
  matchConsoleSegmentStatePending: {
    id: 'control.matchConsole.segmentStatePending',
    defaultMessage: 'pending',
  },
  matchConsoleSegmentStateActive: {
    id: 'control.matchConsole.segmentStateActive',
    defaultMessage: 'active',
  },
  matchConsoleSegmentStateCompleted: {
    id: 'control.matchConsole.segmentStateCompleted',
    defaultMessage: 'completed',
  },
  matchConsoleUnknownSegment: {
    id: 'control.matchConsole.unknownSegment',
    defaultMessage: 'Unknown segment',
  },
  matchConsoleSegmentTypeHalf: {
    id: 'control.matchConsole.segmentType.half',
    defaultMessage: 'Half',
  },
  matchConsoleSegmentTypeQuarter: {
    id: 'control.matchConsole.segmentType.quarter',
    defaultMessage: 'Quarter',
  },
  matchConsoleSegmentTypePeriod: {
    id: 'control.matchConsole.segmentType.period',
    defaultMessage: 'Period',
  },
  matchConsoleSegmentTypeSet: {
    id: 'control.matchConsole.segmentType.set',
    defaultMessage: 'Set',
  },
  matchConsoleSegmentTypeExtraTime: {
    id: 'control.matchConsole.segmentType.extraTime',
    defaultMessage: 'Extra time',
  },
  matchConsoleSegmentTypeOvertime: {
    id: 'control.matchConsole.segmentType.overtime',
    defaultMessage: 'Overtime',
  },
  matchConsoleSegmentTypePenalties: {
    id: 'control.matchConsole.segmentType.penalties',
    defaultMessage: 'Penalties',
  },
  matchConsoleShortcutsAriaLabel: {
    id: 'control.matchConsole.shortcutsAriaLabel',
    defaultMessage: 'Keyboard shortcuts',
  },
  matchConsoleShortcutSpaceKey: {
    id: 'control.matchConsole.shortcutSpaceKey',
    defaultMessage: 'Space',
  },
  matchConsoleShortcutSpace: {
    id: 'control.matchConsole.shortcutSpace',
    defaultMessage: 'Clock toggle',
  },
  matchConsoleShortcutEvents: {
    id: 'control.matchConsole.shortcutEvents',
    defaultMessage: 'Quick event',
  },
  matchConsoleShortcutEscapeKey: {
    id: 'control.matchConsole.shortcutEscapeKey',
    defaultMessage: 'Esc',
  },
  matchConsoleShortcutEscape: {
    id: 'control.matchConsole.shortcutEscape',
    defaultMessage: 'Clear selection',
  },
  matchConsoleClockAriaLabel: {
    id: 'control.matchConsole.clockAriaLabel',
    defaultMessage: 'Clock {time}',
  },
  matchConsoleLogNote: { id: 'control.matchConsole.logNote', defaultMessage: 'Log note' },

  // JerseyGrid.tsx
  matchConsoleJerseyGridLabel: {
    id: 'control.matchConsole.jerseyGridLabel',
    defaultMessage: 'Jersey grid',
  },
  matchConsoleOnField: { id: 'control.matchConsole.onField', defaultMessage: 'On field' },
  matchConsoleBench: { id: 'control.matchConsole.bench', defaultMessage: 'Bench' },
  matchConsoleGoalkeeperBadge: {
    id: 'control.matchConsole.goalkeeperBadge',
    defaultMessage: 'Goalkeeper',
  },
  matchConsoleCaptainBadge: {
    id: 'control.matchConsole.captainBadge',
    defaultMessage: 'Captain',
  },
  matchConsoleSentOff: { id: 'control.matchConsole.sentOff', defaultMessage: 'Sent off' },

  // RosterSelectionStep.tsx
  matchConsoleNoRosterSelected: {
    id: 'control.matchConsole.noRosterSelected',
    defaultMessage: 'No roster selected for this match yet.',
  },
  matchConsoleSelectRoster: {
    id: 'control.matchConsole.selectRoster',
    defaultMessage: 'Select roster',
  },
  matchConsoleEditRoster: {
    id: 'control.matchConsole.editRoster',
    defaultMessage: 'Edit roster',
  },
  matchConsoleHideRosterStep: {
    id: 'control.matchConsole.hideRosterStep',
    defaultMessage: 'Hide roster editor',
  },
  matchConsoleLoadMatchData: {
    id: 'control.matchConsole.loadMatchData',
    defaultMessage: 'Load match data',
  },
  matchConsoleRosterStepLabel: {
    id: 'control.matchConsole.rosterStepLabel',
    defaultMessage: 'Roster selection',
  },
  matchConsoleRosterLoading: {
    id: 'control.matchConsole.rosterLoading',
    defaultMessage: 'Loading roster candidates...',
  },
  matchConsoleRosterLoadFailed: {
    id: 'control.matchConsole.rosterLoadFailed',
    defaultMessage: 'Could not load roster candidates.',
  },
  matchConsoleRosterSaveFailed: {
    id: 'control.matchConsole.rosterSaveFailed',
    defaultMessage: 'Could not save the roster.',
  },
  matchConsoleRosterSave: {
    id: 'control.matchConsole.rosterSave',
    defaultMessage: 'Save roster',
  },
  matchConsoleRosterNumber: {
    id: 'control.matchConsole.rosterNumber',
    defaultMessage: 'Shirt number for {name}',
  },
  matchConsoleRosterNumberPlaceholder: {
    id: 'control.matchConsole.rosterNumberPlaceholder',
    defaultMessage: 'No.',
  },
  matchConsoleRosterNoCandidates: {
    id: 'control.matchConsole.rosterNoCandidates',
    defaultMessage: 'This entrant has no registered players yet.',
  },

  // RegistrationReviewPage.tsx
  registrationLoading: {
    id: 'control.registration.loading',
    defaultMessage: 'Loading registrations...',
  },
  registrationLoadFailed: {
    id: 'control.registration.loadFailed',
    defaultMessage: 'Could not load the registrations.',
  },
  registrationImportSection: {
    id: 'control.registration.importSection',
    defaultMessage: 'Import participants',
  },
  registrationCsvLabel: {
    id: 'control.registration.csvLabel',
    defaultMessage: 'Participants CSV',
  },
  registrationImportQueued: {
    id: 'control.registration.importQueued',
    defaultMessage: 'Validation queued.',
  },
  registrationImportCreateFailed: {
    id: 'control.registration.importCreateFailed',
    defaultMessage: 'Could not create the import.',
  },
  registrationPreviewValid: {
    id: 'control.registration.previewValid',
    defaultMessage: 'Valid preview.',
  },
  registrationPreviewInvalid: {
    id: 'control.registration.previewInvalid',
    defaultMessage: 'Preview has errors.',
  },
  registrationRow: {
    id: 'control.registration.row',
    defaultMessage: 'Row {rowNumber}: {errors}',
  },
  registrationImportConfirmed: {
    id: 'control.registration.importConfirmed',
    defaultMessage: 'Import confirmed.',
  },
  registrationConfirmImport: {
    id: 'control.registration.confirmImport',
    defaultMessage: 'Confirm import',
  },
  registrationContactUnavailable: {
    id: 'control.registration.contactUnavailable',
    defaultMessage: 'Not available in this response',
  },
  registrationExperienceUnrecorded: {
    id: 'control.registration.experienceUnrecorded',
    defaultMessage: 'Not recorded',
  },

  // lib/review.ts, RegistrationReviewTemplate.tsx
  reviewLockExplanation: {
    id: 'control.review.lockExplanation',
    defaultMessage:
      'Check-in closed: registered memberships hold eligibility. If this is an error, correct it with a report.',
  },
  reviewFilterAll: { id: 'control.review.filter.all', defaultMessage: 'All' },
  reviewFilterPending: { id: 'control.review.filter.pending', defaultMessage: 'Pending' },
  reviewFilterAccepted: { id: 'control.review.filter.accepted', defaultMessage: 'Accepted' },
  reviewFilterRefused: { id: 'control.review.filter.refused', defaultMessage: 'Refused' },
  reviewStatusPending: { id: 'control.review.status.pending', defaultMessage: 'Pending' },
  reviewStatusAccepted: { id: 'control.review.status.accepted', defaultMessage: 'Accepted' },
  reviewStatusRefused: { id: 'control.review.status.refused', defaultMessage: 'Refused' },
  reviewStatusWithdrawn: { id: 'control.review.status.withdrawn', defaultMessage: 'Withdrawn' },
  reviewStatusCheckedIn: { id: 'control.review.status.checkedIn', defaultMessage: 'Checked in' },
  reviewSectionLabel: {
    id: 'control.review.sectionLabel',
    defaultMessage: 'Registration review',
  },
  reviewTitle: { id: 'control.review.title', defaultMessage: 'Registration review' },
  reviewStatusFieldLabel: { id: 'control.review.statusFieldLabel', defaultMessage: 'Status' },
  reviewApprove: { id: 'control.review.approve', defaultMessage: 'Approve' },
  reviewRefuse: { id: 'control.review.refuse', defaultMessage: 'Refuse' },
  reviewExport: { id: 'control.review.export', defaultMessage: 'Export' },
  reviewSelectVisible: {
    id: 'control.review.selectVisible',
    defaultMessage: 'Select visible',
  },
  reviewColumnName: { id: 'control.review.columnName', defaultMessage: 'Name' },
  reviewColumnStatus: { id: 'control.review.columnStatus', defaultMessage: 'Status' },
  reviewColumnSubmitted: { id: 'control.review.columnSubmitted', defaultMessage: 'Submitted' },
  reviewSelectRow: {
    id: 'control.review.selectRow',
    defaultMessage: 'Select {displayName}',
  },
  reviewContact: { id: 'control.review.contact', defaultMessage: 'Contact' },
  reviewTeamMembers: { id: 'control.review.teamMembers', defaultMessage: 'Team members' },
  reviewTeamMembersUnavailable: {
    id: 'control.review.teamMembersUnavailable',
    defaultMessage: 'Not available in this response',
  },
  reviewExperience: { id: 'control.review.experience', defaultMessage: 'Experience' },
  reviewMessage: { id: 'control.review.message', defaultMessage: 'Message' },
  reviewEditMembers: { id: 'control.review.editMembers', defaultMessage: 'Edit members' },
  reviewEditMembersTitle: {
    id: 'control.review.editMembersTitle',
    defaultMessage: 'Edit team members',
  },
  reviewEditMembersDescription: {
    id: 'control.review.editMembersDescription',
    defaultMessage: 'Change member roles within {team}.',
  },
  reviewSaveMembers: { id: 'control.review.saveMembers', defaultMessage: 'Save members' },
  reviewRevoke: { id: 'control.review.revoke', defaultMessage: 'Revoke' },
  reviewEmptyFilter: {
    id: 'control.review.emptyFilter',
    defaultMessage: 'There are no registrations for this filter.',
  },
  reviewPagination: {
    id: 'control.review.pagination',
    defaultMessage: 'Page {page} of {pageCount}',
  },
  reviewNationalityLabel: {
    id: 'control.review.nationalityLabel',
    defaultMessage: 'Nationality',
  },
  reviewNationalityNone: { id: 'control.review.nationalityNone', defaultMessage: 'Not set' },
  reviewSaveNationality: {
    id: 'control.review.saveNationality',
    defaultMessage: 'Save nationality',
  },
  reviewUploadPhoto: { id: 'control.review.uploadPhoto', defaultMessage: 'Upload photo' },
  reviewViewProfile: { id: 'control.review.viewProfile', defaultMessage: 'View profile' },
  reviewAddParticipant: { id: 'control.review.addParticipant', defaultMessage: 'Add participant' },
  reviewAddParticipantTitle: {
    id: 'control.review.addParticipantTitle',
    defaultMessage: 'Add participant',
  },
  reviewAddParticipantCancel: {
    id: 'control.review.addParticipantCancel',
    defaultMessage: 'Cancel',
  },
  reviewAddParticipantSubmit: {
    id: 'control.review.addParticipantSubmit',
    defaultMessage: 'Register',
  },
  reviewParticipantKindLabel: {
    id: 'control.review.participantKindLabel',
    defaultMessage: 'Type',
  },
  reviewParticipantKindPerson: {
    id: 'control.review.participantKindPerson',
    defaultMessage: 'Person',
  },
  reviewParticipantKindTeam: {
    id: 'control.review.participantKindTeam',
    defaultMessage: 'Team',
  },
  reviewParticipantNameLabel: {
    id: 'control.review.participantNameLabel',
    defaultMessage: 'Name',
  },
  reviewParticipantAliasLabel: {
    id: 'control.review.participantAliasLabel',
    defaultMessage: 'Alias (optional)',
  },
  reviewEditIdentity: { id: 'control.review.editIdentity', defaultMessage: 'Edit identity' },
  reviewEditIdentityTitle: {
    id: 'control.review.editIdentityTitle',
    defaultMessage: 'Edit identity',
  },
  reviewEditIdentityCancel: {
    id: 'control.review.editIdentityCancel',
    defaultMessage: 'Cancel',
  },
  reviewEditIdentitySave: {
    id: 'control.review.editIdentitySave',
    defaultMessage: 'Save identity',
  },
  reviewLinkIdentity: { id: 'control.review.linkIdentity', defaultMessage: 'Link identity' },
  reviewUnlinkIdentity: { id: 'control.review.unlinkIdentity', defaultMessage: 'Unlink' },
  reviewLinkIdentityTitle: {
    id: 'control.review.linkIdentityTitle',
    defaultMessage: 'Link {displayName} to an email',
  },
  reviewLinkIdentityCancel: {
    id: 'control.review.linkIdentityCancel',
    defaultMessage: 'Cancel',
  },
  reviewLinkIdentitySave: { id: 'control.review.linkIdentitySave', defaultMessage: 'Link' },
  reviewLinkIdentityEmailLabel: {
    id: 'control.review.linkIdentityEmailLabel',
    defaultMessage: 'Email',
  },

  // AbbreviationReviewSection.tsx
  abbreviationReviewSectionLabel: {
    id: 'control.abbreviationReview.sectionLabel',
    defaultMessage: 'Entrants needing an abbreviation',
  },
  abbreviationReviewTitle: {
    id: 'control.abbreviationReview.title',
    defaultMessage: 'Entrants needing an abbreviation',
  },
  abbreviationReviewEmpty: {
    id: 'control.abbreviationReview.empty',
    defaultMessage: 'Every entrant already has an abbreviation.',
  },
  abbreviationReviewInputLabel: {
    id: 'control.abbreviationReview.inputLabel',
    defaultMessage: 'Abbreviation for {displayName}',
  },
  abbreviationReviewSet: { id: 'control.abbreviationReview.set', defaultMessage: 'Set' },
  abbreviationReviewFormatError: {
    id: 'control.abbreviationReview.formatError',
    defaultMessage:
      'Uppercase letters and digits only, separated by single spaces, up to {maxLength} characters.',
  },
  abbreviationReviewSetFailed: {
    id: 'control.abbreviationReview.setFailed',
    defaultMessage: 'Could not set the abbreviation.',
  },

  // CountrySelect.tsx
  countrySelectLabel: { id: 'control.country.label', defaultMessage: 'Country' },
  countrySelectSearchPlaceholder: {
    id: 'control.country.searchPlaceholder',
    defaultMessage: 'Search country…',
  },

  // PersonProfilePage.tsx
  personProfileTitle: { id: 'control.personProfile.title', defaultMessage: 'Person profile' },
  personProfileLoading: {
    id: 'control.personProfile.loading',
    defaultMessage: 'Loading profile…',
  },
  personProfileLoadFailed: {
    id: 'control.personProfile.loadFailed',
    defaultMessage: 'Could not load this profile.',
  },
  personProfilePhotoAlt: {
    id: 'control.personProfile.photoAlt',
    defaultMessage: '{displayName}’s photo',
  },
  personProfilePhotoPlaceholderAlt: {
    id: 'control.personProfile.photoPlaceholderAlt',
    defaultMessage: 'No photo uploaded',
  },
  personProfileNaturalKeyLabel: {
    id: 'control.personProfile.naturalKeyLabel',
    defaultMessage: 'Document',
  },
  personProfileNaturalKeyUnavailable: {
    id: 'control.personProfile.naturalKeyUnavailable',
    defaultMessage: 'Not recorded',
  },
  personProfileNationalityLabel: {
    id: 'control.personProfile.nationalityLabel',
    defaultMessage: 'Nationality',
  },
  personProfileHiddenLabel: {
    id: 'control.personProfile.hiddenLabel',
    defaultMessage: 'Hidden from public pages',
  },
  personProfileHiddenHelp: {
    id: 'control.personProfile.hiddenHelp',
    defaultMessage:
      "Hide this person's name, photo, nationality and career from public pages. Results stay unchanged.",
  },
  personProfileVisibilitySaved: {
    id: 'control.personProfile.visibilitySaved',
    defaultMessage: 'Public visibility updated.',
  },
  personProfileBack: {
    id: 'control.personProfile.back',
    defaultMessage: 'Back to registrations',
  },

  // JerseyGrid.tsx
  jerseyGridEmblemAlt: { id: 'control.jerseyGrid.emblemAlt', defaultMessage: 'Club emblem' },
  jerseyGridEmblemPlaceholderAlt: {
    id: 'control.jerseyGrid.emblemPlaceholderAlt',
    defaultMessage: 'No emblem',
  },

  // RolesPermissionsPage.tsx, RolesPermissionsTemplate.tsx
  rolesLoadFailed: {
    id: 'control.roles.loadFailed',
    defaultMessage: 'Could not load the users.',
  },
  rolesChangeFailed: {
    id: 'control.roles.changeFailed',
    defaultMessage: 'Could not apply the change.',
  },
  rolesSectionLabel: { id: 'control.roles.sectionLabel', defaultMessage: 'Roles and permissions' },
  rolesTitle: { id: 'control.roles.title', defaultMessage: 'Roles and permissions' },
  rolesAddUser: { id: 'control.roles.addUser', defaultMessage: 'Invite user' },
  rolesColumnUser: { id: 'control.roles.columnUser', defaultMessage: 'User' },
  rolesColumnRole: { id: 'control.roles.columnRole', defaultMessage: 'Role' },
  rolesColumnStatus: { id: 'control.roles.columnStatus', defaultMessage: 'Status' },
  rolesColumnActions: { id: 'control.roles.columnActions', defaultMessage: 'Actions' },
  rolesLoading: { id: 'control.roles.loading', defaultMessage: 'Loading users...' },
  rolesEmpty: { id: 'control.roles.empty', defaultMessage: 'No users are assigned.' },
  rolesRoleOf: { id: 'control.roles.roleOf', defaultMessage: 'Role of {email}' },
  rolesStatusOf: { id: 'control.roles.statusOf', defaultMessage: 'Status of {email}' },
  rolesActive: { id: 'control.roles.active', defaultMessage: 'Active' },
  rolesInactive: { id: 'control.roles.inactive', defaultMessage: 'Inactive' },
  rolesDeleteOf: { id: 'control.roles.deleteOf', defaultMessage: 'Delete {email}' },
  rolesDelete: { id: 'control.roles.delete', defaultMessage: 'Delete' },
  rolesPendingInvitationsTitle: {
    id: 'control.roles.pendingInvitationsTitle',
    defaultMessage: 'Pending invitations',
  },
  rolesPendingInvitationsEmpty: {
    id: 'control.roles.pendingInvitationsEmpty',
    defaultMessage: 'No pending invitations.',
  },
  rolesRescindInvitation: {
    id: 'control.roles.rescindInvitation',
    defaultMessage: 'Rescind',
  },
  rolesRescindInvitationOf: {
    id: 'control.roles.rescindInvitationOf',
    defaultMessage: 'Rescind invitation for {email}',
  },
  rolesLastActiveAdminNotice: {
    id: 'control.roles.lastActiveAdminNotice',
    defaultMessage: 'This organization must always keep at least one active admin.',
  },
  rolesRoleAdmin: { id: 'control.roles.role.admin', defaultMessage: 'Admin' },
  rolesRoleClubAdmin: { id: 'control.roles.role.clubAdmin', defaultMessage: 'Club admin' },
  rolesRoleTournamentAdmin: {
    id: 'control.roles.role.tournamentAdmin',
    defaultMessage: 'Tournament admin',
  },
  rolesRoleReferee: { id: 'control.roles.role.referee', defaultMessage: 'Referee' },
  rolesRoleBroadcaster: { id: 'control.roles.role.broadcaster', defaultMessage: 'Broadcast' },
  rolesRoleViewer: { id: 'control.roles.role.viewer', defaultMessage: 'Viewer' },
  /**
   * Condensed from each role's own "What this role is for" paragraph in
   * apps/web/src/content/docs/help/roles/*.md — never claims authority that
   * page does not.
   */
  rolesDescriptionAdmin: {
    id: 'control.roles.description.admin',
    defaultMessage:
      'Runs everything the organization does — creating and publishing tournaments, managing every user, administering every club, and operating matches.',
  },
  rolesDescriptionClubAdmin: {
    id: 'control.roles.description.clubAdmin',
    defaultMessage:
      "Manages one club's own identity — its name, alias, abbreviation and emblem — without organization-wide access.",
  },
  rolesDescriptionTournamentAdmin: {
    id: 'control.roles.description.tournamentAdmin',
    defaultMessage: 'Runs one tournament end to end, without organization-wide reach.',
  },
  rolesDescriptionReferee: {
    id: 'control.roles.description.referee',
    defaultMessage:
      'Operates a live match — recording events, controlling the clock, resolving timers, and selecting a roster.',
  },
  rolesDescriptionBroadcaster: {
    id: 'control.roles.description.broadcaster',
    defaultMessage:
      'Marks someone producing a broadcast around a tournament rather than administering it; grants no operator capability today.',
  },
  rolesDescriptionViewer: {
    id: 'control.roles.description.viewer',
    defaultMessage:
      "The least-privileged organization role — belongs to the organization's taxonomy without granting any operator authority.",
  },
  rolesLearnMore: { id: 'control.roles.learnMore', defaultMessage: 'Learn more' },
  rolesInviteDialogClose: { id: 'control.roles.inviteDialog.close', defaultMessage: 'Close' },
  registrationModalClose: {
    id: 'control.registration.modalClose',
    defaultMessage: 'Close',
  },
  shellDrawerClose: { id: 'control.shell.drawerClose', defaultMessage: 'Close menu' },
  rolesInviteDialogEmail: { id: 'control.roles.inviteDialog.email', defaultMessage: 'Email' },
  rolesInviteDialogRole: { id: 'control.roles.inviteDialog.role', defaultMessage: 'Role' },
  rolesInviteDialogRoleAriaLabel: {
    id: 'control.roles.inviteDialog.roleAriaLabel',
    defaultMessage: 'Invitation role',
  },
  rolesInviteDialogActiveOnAccept: {
    id: 'control.roles.inviteDialog.activeOnAccept',
    defaultMessage: 'Active once accepted',
  },
  rolesInviteDialogClub: { id: 'control.roles.inviteDialog.club', defaultMessage: 'Club' },
  rolesInviteDialogClubAriaLabel: {
    id: 'control.roles.inviteDialog.clubAriaLabel',
    defaultMessage: 'Club administered',
  },
  rolesInviteDialogTournament: {
    id: 'control.roles.inviteDialog.tournament',
    defaultMessage: 'Tournament',
  },
  rolesInviteDialogTournamentAriaLabel: {
    id: 'control.roles.inviteDialog.tournamentAriaLabel',
    defaultMessage: 'Tournament administered',
  },
  rolesInviteDialogCancel: { id: 'control.roles.inviteDialog.cancel', defaultMessage: 'Cancel' },
  rolesInviteDialogSubmit: {
    id: 'control.roles.inviteDialog.submit',
    defaultMessage: 'Send invitation',
  },
  rolesSelectClubPlaceholder: {
    id: 'control.roles.selectClubPlaceholder',
    defaultMessage: 'Select club…',
  },
  rolesSelectTournamentPlaceholder: {
    id: 'control.roles.selectTournamentPlaceholder',
    defaultMessage: 'Select tournament…',
  },
  selectPlaceholder: { id: 'control.select.placeholder', defaultMessage: 'Select…' },

  // AuditTrailPage.tsx
  auditTrailTitle: { id: 'control.auditTrail.title', defaultMessage: 'Audit trail' },
  auditTrailDescription: {
    id: 'control.auditTrail.description',
    defaultMessage:
      'What happened in this organization: applied changes and refused attempts alike, newest first.',
  },
  auditTrailBreadcrumb: {
    id: 'control.auditTrail.breadcrumb',
    defaultMessage: '{organizationAlias} / Organization',
  },
  auditTrailLoading: { id: 'control.auditTrail.loading', defaultMessage: 'Loading the trail...' },
  auditTrailEmpty: {
    id: 'control.auditTrail.empty',
    defaultMessage: 'Nothing recorded yet.',
  },
  auditTrailLoadFailed: {
    id: 'control.auditTrail.loadFailed',
    defaultMessage: 'Could not load the audit trail.',
  },
  // the ledger entry a corrected record expands into.
  auditTrailCorrectionTitle: {
    id: 'control.auditTrail.correctionTitle',
    defaultMessage: 'What this record changed',
  },
  auditTrailColumnTime: { id: 'control.auditTrail.columnTime', defaultMessage: 'When' },
  auditTrailColumnActor: { id: 'control.auditTrail.columnActor', defaultMessage: 'Who' },
  auditTrailColumnAction: { id: 'control.auditTrail.columnAction', defaultMessage: 'Action' },
  auditTrailColumnOutcome: { id: 'control.auditTrail.columnOutcome', defaultMessage: 'Outcome' },
  auditTrailColumnReason: { id: 'control.auditTrail.columnReason', defaultMessage: 'Reason' },
  auditTrailOutcomeApplied: {
    id: 'control.auditTrail.outcome.applied',
    defaultMessage: 'Applied',
  },
  auditTrailOutcomeRefused: {
    id: 'control.auditTrail.outcome.refused',
    defaultMessage: 'Refused',
  },
  auditTrailActorFilterLabel: {
    id: 'control.auditTrail.actorFilterLabel',
    defaultMessage: 'Filter by actor',
  },
  auditTrailActorFilterClear: {
    id: 'control.auditTrail.actorFilterClear',
    defaultMessage: 'Clear filter',
  },
  auditTrailPreviousPage: {
    id: 'control.auditTrail.previousPage',
    defaultMessage: 'Previous',
  },
  auditTrailNextPage: { id: 'control.auditTrail.nextPage', defaultMessage: 'Next' },
  auditTrailPageStatus: {
    id: 'control.auditTrail.pageStatus',
    defaultMessage: '{start}–{end} of {total}',
  },

  // audit-log-panel.tsx
  auditLogPanelEventCount: {
    id: 'control.auditLogPanel.eventCount',
    defaultMessage: '{count, plural, one {# event} other {# events}}',
  },
  auditLogPanelLatency: {
    id: 'control.auditLogPanel.latency',
    defaultMessage: '{latencyMs}ms latency',
  },

  // Wizard steps (lib/wizard.ts WIZARD_STEPS)
  wizardStepName: { id: 'control.wizard.step.name', defaultMessage: 'Name' },
  wizardStepDiscipline: { id: 'control.wizard.step.discipline', defaultMessage: 'Discipline' },
  wizardStepFormat: { id: 'control.wizard.step.format', defaultMessage: 'Format' },
  wizardStepRuleset: { id: 'control.wizard.step.ruleset', defaultMessage: 'Discipline rules' },
  wizardRulesetEmpty: {
    id: 'control.wizard.ruleset.empty',
    defaultMessage: 'This discipline declares no additional rules to configure here.',
  },
  wizardStepRules: { id: 'control.wizard.step.rules', defaultMessage: 'Event rules' },
  wizardStepWindow: { id: 'control.wizard.step.window', defaultMessage: 'Window' },
  wizardStepPrivacy: { id: 'control.wizard.step.privacy', defaultMessage: 'Privacy' },
  wizardStepSummary: { id: 'control.wizard.step.summary', defaultMessage: 'Summary' },
  wizardFormatPreviewTitle: {
    id: 'control.wizard.formatPreview.title',
    defaultMessage: 'Structure preview',
  },
  wizardFormatPreviewIllustrative: {
    id: 'control.wizard.formatPreview.illustrative',
    defaultMessage: 'Illustrative preview (8 entrants)',
  },
  wizardFormatPreviewCapacity: {
    id: 'control.wizard.formatPreview.capacity',
    defaultMessage: '{count, plural, one {# entrant} other {# entrants}}',
  },
  stagePreviewUpperBracket: {
    id: 'control.stageEditor.preview.upperBracket',
    defaultMessage: "Winners' bracket",
  },
  stagePreviewLowerBracket: {
    id: 'control.stageEditor.preview.lowerBracket',
    defaultMessage: "Losers' bracket",
  },
  stagePreviewGrandFinal: {
    id: 'control.stageEditor.preview.grandFinal',
    defaultMessage: 'Grand final',
  },
  stagePreviewConditionalReset: {
    id: 'control.stageEditor.preview.conditionalReset',
    defaultMessage: 'Conditional reset final',
  },
  stagePreviewDropFromUpper: {
    id: 'control.stageEditor.preview.dropFromUpper',
    defaultMessage: '↓ Upper R{round}',
  },
  stagePreviewMatchday: {
    id: 'control.stageEditor.preview.matchday',
    defaultMessage: 'Matchday {number}',
  },
  stagePreviewGroup: { id: 'control.stageEditor.preview.group', defaultMessage: 'Group {letter}' },

  // Shared stage editor (lib/stage-authoring.ts, components/StageListEditor.tsx)
  stageEditorTitle: { id: 'control.stageEditor.title', defaultMessage: 'Stages' },
  stageEditorAddStage: { id: 'control.stageEditor.addStage', defaultMessage: 'Add stage' },
  stageEditorZonesSummary: {
    id: 'control.stageEditor.zonesSummary',
    defaultMessage: 'Zones ({count})',
  },
  stageEditorZonesHint: {
    id: 'control.stageEditor.zonesHint',
    defaultMessage:
      'Split this stage into zones. Each zone plays the stage’s format and series unless you change them here. Entrants are assigned to zones after registration, in zone management.',
  },
  stageEditorAddZone: {
    id: 'control.stageEditor.addZone',
    defaultMessage: 'Add zone',
  },
  stageEditorRemoveZone: {
    id: 'control.stageEditor.removeZone',
    defaultMessage: 'Remove zone',
  },
  stageEditorZoneHeading: {
    id: 'control.stageEditor.zoneHeading',
    defaultMessage: 'Zone {number}',
  },
  stageEditorZoneName: {
    id: 'control.stageEditor.zoneName',
    defaultMessage: 'Zone name',
  },
  stageEditorZoneFormat: {
    id: 'control.stageEditor.zoneFormat',
    defaultMessage: 'Zone format',
  },
  stageEditorZoneFormatInherit: {
    id: 'control.stageEditor.zoneFormatInherit',
    defaultMessage: 'Same as the stage ({format})',
  },
  stageEditorZoneSeriesToggle: {
    id: 'control.stageEditor.zoneSeriesToggle',
    defaultMessage: 'Settle this zone’s crosses with a series',
  },
  wizardProblemZoneName: {
    id: 'control.wizard.problem.zoneName',
    defaultMessage: 'Every zone needs a name',
  },
  wizardProblemZoneDuplicate: {
    id: 'control.wizard.problem.zoneDuplicate',
    defaultMessage: 'Two zones of one stage cannot share a name',
  },
  tournamentSummaryStageZonesLine: {
    id: 'control.tournamentSummary.stageZonesLine',
    defaultMessage: 'Zones: {zones}',
  },
  stageEditorRemoveStage: { id: 'control.stageEditor.removeStage', defaultMessage: 'Remove' },
  stageEditorStageHeading: {
    id: 'control.stageEditor.stageHeading',
    defaultMessage: 'Stage {number}',
  },
  stageEditorStageName: { id: 'control.stageEditor.stageName', defaultMessage: 'Stage name' },
  stageEditorStageFormat: {
    id: 'control.stageEditor.stageFormat',
    defaultMessage: 'Stage format',
  },
  stageEditorConfigureGroups: {
    id: 'control.stageEditor.configureGroups',
    defaultMessage: 'Configure groups for this stage',
  },
  stageEditorGroupCount: {
    id: 'control.stageEditor.groupCount',
    defaultMessage: 'Number of groups',
  },
  stageEditorGroupSize: {
    id: 'control.stageEditor.groupSize',
    defaultMessage: 'Nominal group size',
  },
  stageEditorGroupDistribution: {
    id: 'control.stageEditor.groupDistribution',
    defaultMessage: 'Entrant distribution',
  },
  stageEditorGroupBalanced: {
    id: 'control.stageEditor.groupDistribution.balanced',
    defaultMessage: 'Balanced',
  },
  stageEditorGroupExactSize: {
    id: 'control.stageEditor.groupDistribution.exactSize',
    defaultMessage: 'Exact size; leave extras unassigned',
  },
  stageEditorGroupOverflowLast: {
    id: 'control.stageEditor.groupDistribution.overflowLast',
    defaultMessage: 'Put overflow in final group',
  },
  stageEditorGroupManual: {
    id: 'control.stageEditor.groupDistribution.manual',
    defaultMessage: 'Set capacity per group',
  },
  stageEditorManualGroupSize: {
    id: 'control.stageEditor.manualGroupSize',
    defaultMessage: 'Group {number} capacity',
  },
  stageFormatLeague: { id: 'control.stageEditor.format.league', defaultMessage: 'League' },
  matchFormatBestOf: {
    id: 'control.match.format.bestOf',
    defaultMessage: 'Best of {games}',
  },
  stageFormatRoundRobin: {
    id: 'control.stageEditor.format.roundRobin',
    defaultMessage: 'Round robin',
  },
  stageFormatSingleElimination: {
    id: 'control.stageEditor.format.singleElimination',
    defaultMessage: 'Single elimination',
  },
  stageFormatDoubleElimination: {
    id: 'control.stageEditor.format.doubleElimination',
    defaultMessage: 'Double elimination',
  },
  stageFormatRoundRobinSingleLeg: {
    id: 'control.stageEditor.format.roundRobinSingleLeg',
    defaultMessage: 'Single-leg round robin',
  },
  stageFormatRoundRobinHomeAway: {
    id: 'control.stageEditor.format.roundRobinHomeAway',
    defaultMessage: 'Round robin, home and away',
  },
  stageEditorSeriesToggle: {
    id: 'control.stageEditor.seriesToggle',
    defaultMessage: 'Settle this stage’s crosses with a series',
  },
  stageEditorSeriesSpan: { id: 'control.stageEditor.seriesSpan', defaultMessage: 'Matches' },
  stageEditorSeriesResolutionClass: {
    id: 'control.stageEditor.seriesResolutionClass',
    defaultMessage: 'Resolution',
  },
  stageEditorSeriesNeutralGround: {
    id: 'control.stageEditor.seriesNeutralGround',
    defaultMessage: 'Neutral ground',
  },
  stageEditorSeriesAccountPerSeries: {
    id: 'control.stageEditor.seriesAccountPerSeries',
    defaultMessage: 'Count standings per series, not per match',
  },
  stageEditorAllocationLabel: {
    id: 'control.stageEditor.allocationLabel',
    defaultMessage: 'Seeding',
  },
  stageEditorAllocationNone: {
    id: 'control.stageEditor.allocationNone',
    defaultMessage: 'Decide later',
  },
  stageEditorAllocationAutomatic: {
    id: 'control.stageEditor.allocationAutomatic',
    defaultMessage: 'Automatic — prior stage’s cut order',
  },
  stageEditorAllocationManual: {
    id: 'control.stageEditor.allocationManual',
    defaultMessage: 'Manual — I’ll place entrants myself',
  },
  stageEditorAllocationWeighted: {
    id: 'control.stageEditor.allocationWeighted',
    defaultMessage: 'Weighted — rank by an entrant attribute',
  },
  stageEditorAllocationAttributeKey: {
    id: 'control.stageEditor.allocationAttributeKey',
    defaultMessage: 'Attribute',
  },
  stageEditorAllocationDirection: {
    id: 'control.stageEditor.allocationDirection',
    defaultMessage: 'Direction',
  },
  stageEditorAllocationDirectionHigherFirst: {
    id: 'control.stageEditor.allocationDirectionHigherFirst',
    defaultMessage: 'Higher value seeds first',
  },
  stageEditorAllocationDirectionLowerFirst: {
    id: 'control.stageEditor.allocationDirectionLowerFirst',
    defaultMessage: 'Lower value seeds first',
  },
  stageEditorProfilePreviewHint: {
    id: 'control.stageEditor.profilePreviewHint',
    defaultMessage: 'This tournament will use the profile’s own stages, shown here read-only.',
  },

  // Wizard validation problems (lib/wizard.ts stepProblems)
  wizardProblemMissingName: {
    id: 'control.wizard.problem.missingName',
    defaultMessage: 'The name is missing',
  },
  wizardProblemAliasFormat: {
    id: 'control.wizard.problem.aliasFormat',
    defaultMessage: 'The alias uses lowercase letters and hyphens',
  },
  wizardProblemChooseMinors: {
    id: 'control.wizard.problem.chooseMinors',
    defaultMessage: 'Choose whether this tournament includes minors',
  },
  wizardProblemChooseDiscipline: {
    id: 'control.wizard.problem.chooseDiscipline',
    defaultMessage: 'Choose a discipline',
  },
  wizardProblemChooseFormat: {
    id: 'control.wizard.problem.chooseFormat',
    defaultMessage: 'Choose a format',
  },
  wizardProblemFormatNotSupported: {
    id: 'control.wizard.problem.formatNotSupported',
    defaultMessage: 'The chosen discipline does not support that format',
  },
  wizardProblemSeriesOnPlacementFormat: {
    id: 'control.wizard.problem.seriesOnPlacementFormat',
    defaultMessage:
      'This format ranks every entrant rather than pitting two against each other, so it cannot be settled by a series',
  },
  wizardProblemSeriesSpan: {
    id: 'control.wizard.problem.seriesSpan',
    defaultMessage: 'A series spans at least two matches',
  },
  wizardProblemSeriesEvenBestOf: {
    id: 'control.wizard.problem.seriesEvenBestOf',
    defaultMessage:
      'A best-of series needs an odd number of matches so one side can win the majority. Use Aggregate or Points per leg for an even number.',
  },
  wizardProblemAllocationAttributeKey: {
    id: 'control.wizard.problem.allocationAttributeKey',
    defaultMessage: 'Weighted seeding needs an attribute to rank entrants on',
  },
  wizardProblemMinParticipants: {
    id: 'control.wizard.problem.minParticipants',
    defaultMessage: 'A tournament needs at least two participants',
  },
  wizardProblemChooseAction: {
    id: 'control.wizard.problem.chooseAction',
    defaultMessage: 'Choose an action for the event rule',
  },
  wizardProblemCompleteRule: {
    id: 'control.wizard.problem.completeRule',
    defaultMessage: 'Complete required rule values using the accepted schema',
  },

  // TournamentSetupWizard.tsx
  wizardBreadcrumb: {
    id: 'control.wizard.breadcrumb',
    defaultMessage: 'Tournaments > New',
  },
  wizardTitle: { id: 'control.wizard.title', defaultMessage: 'Create tournament' },
  wizardConfigured: { id: 'control.wizard.configured', defaultMessage: 'configured' },
  wizardSteps: { id: 'control.wizard.steps', defaultMessage: 'Steps' },
  wizardFieldName: { id: 'control.wizard.field.name', defaultMessage: 'Name' },
  wizardFieldAlias: { id: 'control.wizard.field.alias', defaultMessage: 'Alias' },
  wizardEmblemHelp: {
    id: 'control.wizard.emblemHelp',
    defaultMessage: 'Optional. It is added once the tournament is created.',
  },
  wizardIncludesMinorsQuestion: {
    id: 'control.wizard.includesMinors.question',
    defaultMessage: 'Do participants in this tournament include minors?',
  },
  wizardIncludesMinorsHelp: {
    id: 'control.wizard.includesMinors.help',
    defaultMessage:
      'Choose yes or no. Youth player profiles stay hidden unless you explicitly allow them in Privacy settings.',
  },
  wizardIncludesMinorsYes: {
    id: 'control.wizard.includesMinors.yes',
    defaultMessage: 'Yes, participants include minors',
  },
  wizardIncludesMinorsNo: {
    id: 'control.wizard.includesMinors.no',
    defaultMessage: 'No, this tournament has no minor participants',
  },
  wizardSummaryReviewPrivacy: {
    id: 'control.wizard.summary.reviewPrivacy',
    defaultMessage: 'Review privacy choice',
  },
  wizardFieldDiscipline: { id: 'control.wizard.field.discipline', defaultMessage: 'Discipline' },
  wizardFieldFormat: { id: 'control.wizard.field.format', defaultMessage: 'Format' },
  wizardEnableSeries: {
    id: 'control.wizard.series.enable',
    defaultMessage: 'Settle each cross with a series of matches',
  },
  wizardSeriesHelp: {
    id: 'control.wizard.series.help',
    defaultMessage:
      'Leave this off to play one match per cross. Turning it on schedules several matches between the same two sides and decides the cross from all of them together.',
  },
  wizardFieldSeriesSpan: {
    id: 'control.wizard.field.seriesSpan',
    defaultMessage: 'Matches per series',
  },
  wizardFieldSeriesResolutionClass: {
    id: 'control.wizard.field.seriesResolutionClass',
    defaultMessage: 'Decided by',
  },
  wizardSeriesClassBestOf: {
    id: 'control.wizard.series.class.bestOf',
    defaultMessage: 'Best of — first side to win the majority',
  },
  wizardSeriesClassAggregate: {
    id: 'control.wizard.series.class.aggregate',
    defaultMessage: 'Aggregate — scores from every match added together',
  },
  wizardSeriesClassPointsPerLeg: {
    id: 'control.wizard.series.class.pointsPerLeg',
    defaultMessage: 'Points per leg — each match awards points',
  },
  wizardFieldSeriesNeutralGround: {
    id: 'control.wizard.field.seriesNeutralGround',
    defaultMessage: 'Played on neutral ground (no home and away)',
  },
  wizardFieldSeriesStandingsAccounting: {
    id: 'control.wizard.field.seriesStandingsAccounting',
    defaultMessage: 'Counts towards standings as',
  },
  wizardSeriesAccountingMatch: {
    id: 'control.wizard.series.accounting.match',
    defaultMessage:
      'One result per match — every game in the series adds its own win, draw or loss to the standings table',
  },
  wizardSeriesAccountingSeries: {
    id: 'control.wizard.series.accounting.series',
    defaultMessage:
      'One result per series — the whole series adds a single win, draw or loss to the standings table, however many games it took',
  },
  wizardEnableCustomRule: {
    id: 'control.wizard.rule.enable',
    defaultMessage: 'Add rule for every recorded event',
  },
  wizardRuleHookHelp: {
    id: 'control.wizard.rule.hookHelp',
    defaultMessage: 'Runs synchronously at event.recorded using vocabulary accepted by server.',
  },
  wizardRuleGiven: { id: 'control.wizard.rule.given', defaultMessage: 'Given' },
  wizardRuleGivenEvent: {
    id: 'control.wizard.rule.givenEvent',
    defaultMessage:
      'The system supplies the recorded discipline-defined event that triggers this rule (event.recorded).',
  },
  wizardRuleWhen: { id: 'control.wizard.rule.when', defaultMessage: 'When' },
  wizardRuleThen: { id: 'control.wizard.rule.then', defaultMessage: 'Then' },
  wizardRuleAnd: { id: 'control.wizard.rule.and', defaultMessage: 'And' },
  wizardRuleAddCondition: {
    id: 'control.wizard.rule.addCondition',
    defaultMessage: 'Add condition',
  },
  wizardRuleAddAction: { id: 'control.wizard.rule.addAction', defaultMessage: 'Add action' },
  wizardRuleMoveActionUp: {
    id: 'control.wizard.rule.moveActionUp',
    defaultMessage: 'Move action up',
  },
  wizardRuleMoveActionDown: {
    id: 'control.wizard.rule.moveActionDown',
    defaultMessage: 'Move action down',
  },
  wizardRuleCondition: { id: 'control.wizard.rule.condition', defaultMessage: 'Condition' },
  wizardRuleAction: { id: 'control.wizard.rule.action', defaultMessage: 'Action' },
  wizardRuleChooseAction: {
    id: 'control.wizard.rule.chooseAction',
    defaultMessage: 'Choose action',
  },
  wizardRuleConditionAlways: {
    id: 'control.wizard.rule.conditionAlways',
    defaultMessage: 'No condition — run for every event',
  },
  wizardRuleConditionlessExplanation: {
    id: 'control.wizard.rule.conditionlessExplanation',
    defaultMessage: 'Without a condition, this rule fires for every recorded event.',
  },
  wizardRuleOptions: { id: 'control.wizard.rule.options', defaultMessage: 'Options (JSON)' },
  wizardRuleAddAnother: {
    id: 'control.wizard.rule.addAnother',
    defaultMessage: 'Add another rule',
  },
  wizardRuleRemove: { id: 'control.wizard.rule.remove', defaultMessage: 'Remove' },
  wizardFieldRegion: { id: 'control.wizard.field.region', defaultMessage: 'Region' },
  wizardFieldCapacity: { id: 'control.wizard.field.capacity', defaultMessage: 'Capacity' },
  wizardFieldProfile: {
    id: 'control.wizard.field.profile',
    defaultMessage: 'Competition Profile',
  },
  wizardProfileNone: {
    id: 'control.wizard.profile.none',
    defaultMessage: 'None (Single stage)',
  },
  wizardFieldCheckInClosesAt: {
    id: 'control.wizard.field.checkInClosesAt',
    defaultMessage: 'Check-in Deadline',
  },
  wizardPublicRegistration: {
    id: 'control.wizard.publicRegistration',
    defaultMessage: 'Open public registration',
  },
  wizardRequiresCheckIn: {
    id: 'control.wizard.requiresCheckIn',
    defaultMessage: 'Requires check-in',
  },
  wizardBack: { id: 'control.wizard.back', defaultMessage: 'Back' },
  wizardCreate: { id: 'control.wizard.create', defaultMessage: 'Create tournament' },
  wizardContinue: { id: 'control.wizard.continue', defaultMessage: 'Continue to the next step' },
  wizardReturnToSummary: {
    id: 'control.wizard.returnToSummary',
    defaultMessage: 'Return to summary',
  },

  // Decision descriptions — what each wizard decision does
  // during the competition, not what the setting is named.
  wizardDecisionDiscipline: {
    id: 'control.wizard.decision.discipline',
    defaultMessage: 'Determines the rules, statistics and events available for this competition.',
  },
  wizardDecisionFormat: {
    id: 'control.wizard.decision.format',
    defaultMessage: 'Decides how fixtures are generated and how entrants advance.',
  },
  wizardDecisionSeriesSpan: {
    id: 'control.wizard.decision.seriesSpan',
    defaultMessage:
      'How many matches the series can play; how they combine into one winner is decided below.',
  },
  wizardDecisionSeriesResolutionClass: {
    id: 'control.wizard.decision.seriesResolutionClass',
    defaultMessage: 'Decides how the matches in a series combine into a single result.',
  },
  wizardDecisionSeriesNeutralGround: {
    id: 'control.wizard.decision.seriesNeutralGround',
    defaultMessage:
      'Marks the series as played at a neutral venue, so no side is recorded as host.',
  },
  wizardDecisionSeriesStandingsAccounting: {
    id: 'control.wizard.decision.seriesStandingsAccounting',
    defaultMessage:
      'Decides whether standings count each match in the series separately or the series as a single result.',
  },
  wizardDecisionRegion: {
    id: 'control.wizard.decision.region',
    defaultMessage:
      'Groups this tournament for regional filtering on public listings; does not restrict where matches are played.',
  },
  wizardDecisionCapacity: {
    id: 'control.wizard.decision.capacity',
    defaultMessage: 'The maximum number of entrants the tournament will accept.',
  },
  wizardDecisionPublicRegistration: {
    id: 'control.wizard.decision.publicRegistration',
    defaultMessage:
      'Allows entrants to register themselves publicly instead of being added only by an organizer.',
  },
  wizardDecisionRequiresCheckIn: {
    id: 'control.wizard.decision.requiresCheckIn',
    defaultMessage:
      'Requires each entrant to check in before the tournament starts, or be marked absent.',
  },
  wizardDecisionCheckInClosesAt: {
    id: 'control.wizard.decision.checkInClosesAt',
    defaultMessage:
      'The moment check-in closes; an entrant who has not checked in by then is marked absent.',
  },

  // Format option descriptions
  wizardFormatDescriptionSingleElimination: {
    id: 'control.wizard.format.singleElimination.description',
    defaultMessage: 'One loss eliminates an entrant from the bracket.',
  },
  wizardFormatDescriptionDoubleElimination: {
    id: 'control.wizard.format.doubleElimination.description',
    defaultMessage:
      'An entrant is eliminated only after two losses, via a winners and a losers bracket.',
  },
  wizardFormatDescriptionRoundRobin: {
    id: 'control.wizard.format.roundRobin.description',
    defaultMessage:
      'Every entrant plays every other entrant once; standings rank by accumulated points.',
  },
  wizardFormatDescriptionLeague: {
    id: 'control.wizard.format.league.description',
    defaultMessage:
      'Every entrant plays every other entrant across a season-length schedule; standings rank by accumulated points.',
  },
  wizardFormatDescriptionRoundRobinSingleLeg: {
    id: 'control.wizard.format.roundRobinSingleLeg.description',
    defaultMessage: 'Every entrant plays every other entrant exactly once, with no return fixture.',
  },
  wizardFormatDescriptionRoundRobinHomeAway: {
    id: 'control.wizard.format.roundRobinHomeAway.description',
    defaultMessage:
      "Every entrant plays every other entrant twice, once at each side's home venue.",
  },
  wizardFormatDescriptionFreeForAll: {
    id: 'control.wizard.format.freeForAll.description',
    defaultMessage:
      'All entrants compete in the same heat at once; standings rank by finishing position.',
  },
  wizardFormatDescriptionHeats: {
    id: 'control.wizard.format.heats.description',
    defaultMessage:
      'Entrants compete across multiple heats; standings rank by finishing position across every heat.',
  },

  // Series resolution class option descriptions
  wizardSeriesClassBestOfDescription: {
    id: 'control.wizard.series.class.bestOf.description',
    defaultMessage:
      'The series ends as soon as one side has won enough matches to make the remaining matches irrelevant.',
  },
  wizardSeriesClassAggregateDescription: {
    id: 'control.wizard.series.class.aggregate.description',
    defaultMessage:
      'The series winner is decided by total score across every match, not by who won more matches.',
  },
  wizardSeriesClassPointsPerLegDescription: {
    id: 'control.wizard.series.class.pointsPerLeg.description',
    defaultMessage:
      'Each match in the series awards its own points; the series winner is whoever accumulates the most across every leg.',
  },

  // Series standings-accounting option descriptions
  wizardSeriesAccountingMatchDescription: {
    id: 'control.wizard.series.accounting.match.description',
    defaultMessage: 'Standings count each match in the series as its own result.',
  },
  wizardSeriesAccountingSeriesDescription: {
    id: 'control.wizard.series.accounting.series.description',
    defaultMessage:
      'Standings count the whole series as a single result, not each match within it.',
  },

  // Reversibility, derived from the field's ConfigFieldPolicies mutation
  // class — never authored per field, so the sentence can never drift from
  // the policy that actually governs the field.
  wizardMutationRequiresRebuild: {
    id: 'control.wizard.mutation.requiresRebuild',
    defaultMessage: 'Changing this after fixtures are generated invalidates and regenerates them.',
  },
  wizardMutationBlockedAfterResults: {
    id: 'control.wizard.mutation.blockedAfterResults',
    defaultMessage:
      'This cannot be changed once a result exists; use the audited correction workflow instead.',
  },

  // Standings (components/StandingsTemplate.tsx)
  standingsSectionLabel: { id: 'control.standings.sectionLabel', defaultMessage: 'Standings' },
  standingsTitle: { id: 'control.standings.title', defaultMessage: 'Standings' },
  standingsUnresolvedTie: {
    id: 'control.standings.unresolvedTie',
    defaultMessage: ' · unresolved tie',
  },
  standingsParticipant: { id: 'control.standings.participant', defaultMessage: 'Participant' },
  standingsTiebreak: { id: 'control.standings.tiebreak', defaultMessage: 'Tiebreak' },
  standingsNoTiebreak: {
    id: 'control.standings.noTiebreak',
    defaultMessage: 'No tiebreak comparator intervened at this position.',
  },
  standingsNoResultsYet: {
    id: 'control.standings.noResultsYet',
    defaultMessage: 'There are no results in this stage yet.',
  },
  standingsTraceFetchFailed: {
    id: 'control.standings.traceFetchFailed',
    defaultMessage: 'Could not retrieve the rules engine trace.',
  },
  standingsTraceLoading: {
    id: 'control.standings.traceLoading',
    defaultMessage: 'Retrieving the trace…',
  },
  standingsTraceOpenRow: {
    id: 'control.standings.traceOpenRow',
    defaultMessage: 'Open the row to see the trace.',
  },
  standingsTraceNoComparators: {
    id: 'control.standings.traceNoComparators',
    defaultMessage: 'The engine recorded no comparators.',
  },
  standingsTraceAriaLabel: {
    id: 'control.standings.traceAriaLabel',
    defaultMessage: 'Tiebreak trace',
  },
  standingsTraceTitle: { id: 'control.standings.traceTitle', defaultMessage: 'Tiebreak trace' },
  standingsDistributionAriaLabel: {
    id: 'control.standings.distributionAriaLabel',
    defaultMessage: 'Points distribution',
  },
  standingsDistributionTitle: {
    id: 'control.standings.distributionTitle',
    defaultMessage: 'Points distribution · Top {count}',
  },
  standingsDistributionEmpty: {
    id: 'control.standings.distributionEmpty',
    defaultMessage: 'No data to chart.',
  },
  // the standings panel's own chrome, distinct from the table's data labels.
  standingsPanelDecidedBy: {
    id: 'control.standings.panelDecidedBy',
    defaultMessage: 'Decided this position',
  },
  standingsTiebreakerSequenceTitle: {
    id: 'control.standings.tiebreakerSequenceTitle',
    defaultMessage: 'Tiebreaker sequence',
  },
  standingsRankColumn: { id: 'control.standings.rankColumn', defaultMessage: 'Position' },
  standingsSharedRank: { id: 'control.standings.sharedRank', defaultMessage: 'Shared position' },
  standingsTieBroken: { id: 'control.standings.tieBroken', defaultMessage: 'Tiebreak applied' },
  standingsExportCsv: { id: 'control.standings.exportCsv', defaultMessage: 'Export CSV' },
  standingsNoLayouts: {
    id: 'control.standings.noLayouts',
    defaultMessage: 'This discipline declares no tables for this tournament.',
  },
  standingsGroupSelector: { id: 'control.standings.groupSelector', defaultMessage: 'Group' },
  standingsGrainSeries: {
    id: 'control.standings.grain.series',
    defaultMessage: 'This table counts one result per series.',
  },
  standingsGrainMatch: {
    id: 'control.standings.grain.match',
    defaultMessage: 'This table counts one result per played match.',
  },
  standingsColumnSeriesLabel: {
    id: 'control.standings.column.series.label',
    defaultMessage: 'Series',
  },
  standingsColumnSeriesShortLabel: {
    id: 'control.standings.column.series.shortLabel',
    defaultMessage: 'S',
  },

  // Zone/Group management, entrant assignment, and promotion plans.
  zoneGroupLoading: { id: 'control.zoneGroup.loading', defaultMessage: 'Loading…' },
  zoneGroupLoadFailed: {
    id: 'control.zoneGroup.loadFailed',
    defaultMessage: 'Could not load zones and groups.',
  },
  zoneGroupSaveFailed: {
    id: 'control.zoneGroup.saveFailed',
    defaultMessage: 'The request was refused.',
  },
  zoneGroupSectionLabel: {
    id: 'control.zoneGroup.sectionLabel',
    defaultMessage: 'Zones and groups',
  },
  zoneGroupBreadcrumb: {
    id: 'control.zoneGroup.breadcrumb',
    defaultMessage: '{tournamentAlias} · Stage {stageNumber}',
  },
  zoneGroupTitle: { id: 'control.zoneGroup.title', defaultMessage: 'Zones and groups' },
  zoneGroupZonesHeading: { id: 'control.zoneGroup.zonesHeading', defaultMessage: 'Zones' },
  zoneGroupNewZoneName: { id: 'control.zoneGroup.newZoneName', defaultMessage: 'New zone name' },
  zoneGroupAddZone: { id: 'control.zoneGroup.addZone', defaultMessage: 'Add zone' },
  zoneGroupAssignZonesHeading: {
    id: 'control.zoneGroup.assignZonesHeading',
    defaultMessage: 'Assign entrants to zones',
  },
  zoneGroupAutomaticDraw: {
    id: 'control.zoneGroup.automaticDraw',
    defaultMessage: 'Automatic draw',
  },
  zoneGroupManualPlacement: {
    id: 'control.zoneGroup.manualPlacement',
    defaultMessage: 'Manual placement',
  },
  zoneGroupChooseAssignmentMode: {
    id: 'control.zoneGroup.chooseAssignmentMode',
    defaultMessage: 'Choose an assignment mode to preview or place entrants.',
  },
  zoneGroupZoneCount: { id: 'control.zoneGroup.zoneCount', defaultMessage: 'Number of zones' },
  zoneGroupGroupCount: { id: 'control.zoneGroup.groupCount', defaultMessage: 'Number of groups' },
  zoneGroupSeed: { id: 'control.zoneGroup.seed', defaultMessage: 'Draw seed' },
  zoneGroupPreviewDraw: { id: 'control.zoneGroup.previewDraw', defaultMessage: 'Preview draw' },
  zoneGroupConfirmDraw: { id: 'control.zoneGroup.confirmDraw', defaultMessage: 'Confirm draw' },
  zoneGroupPlacementNumber: {
    id: 'control.zoneGroup.placementNumber',
    defaultMessage: '{name} — number',
  },
  zoneGroupSaveAssignment: {
    id: 'control.zoneGroup.saveAssignment',
    defaultMessage: 'Save assignment',
  },
  zoneGroupPreviewResult: {
    id: 'control.zoneGroup.previewResult',
    defaultMessage: 'Preview ready — {count} entrant(s) assigned.',
  },
  zoneGroupAssignmentSaved: {
    id: 'control.zoneGroup.assignmentSaved',
    defaultMessage: 'Assignment saved.',
  },
  zoneGroupSelectZone: { id: 'control.zoneGroup.selectZone', defaultMessage: 'Zone' },
  zoneGroupGroupsHeading: { id: 'control.zoneGroup.groupsHeading', defaultMessage: 'Groups' },
  zoneGroupNewGroupName: { id: 'control.zoneGroup.newGroupName', defaultMessage: 'New group name' },
  zoneGroupAddGroup: { id: 'control.zoneGroup.addGroup', defaultMessage: 'Add group' },
  zoneGroupRenameZoneLabel: {
    id: 'control.zoneGroup.renameZoneLabel',
    defaultMessage: 'Rename zone {name}',
  },
  zoneGroupRenameGroupLabel: {
    id: 'control.zoneGroup.renameGroupLabel',
    defaultMessage: 'Rename group {name}',
  },
  zoneGroupRenameZone: { id: 'control.zoneGroup.renameZone', defaultMessage: 'Rename zone' },
  zoneGroupRenameGroup: { id: 'control.zoneGroup.renameGroup', defaultMessage: 'Rename group' },
  zoneGroupDelete: { id: 'control.zoneGroup.delete', defaultMessage: 'Delete' },
  zoneGroupDeleteHelp: {
    id: 'control.zoneGroup.deleteHelp',
    defaultMessage:
      'Removing a zone or group keeps its assignments and can be undone for 10 seconds. Removal is blocked while it contains fixtures.',
  },
  zoneGroupZoneDeleted: { id: 'control.zoneGroup.zoneDeleted', defaultMessage: 'Zone removed.' },
  zoneGroupGroupDeleted: { id: 'control.zoneGroup.groupDeleted', defaultMessage: 'Group removed.' },
  zoneGroupZoneRestored: { id: 'control.zoneGroup.zoneRestored', defaultMessage: 'Zone restored.' },
  zoneGroupGroupRestored: {
    id: 'control.zoneGroup.groupRestored',
    defaultMessage: 'Group restored.',
  },
  zoneGroupZonePlaysInherited: {
    id: 'control.zoneGroup.zonePlaysInherited',
    defaultMessage: 'Plays {format} (the stage’s format)',
  },
  zoneGroupZonePlaysOverridden: {
    id: 'control.zoneGroup.zonePlaysOverridden',
    defaultMessage: 'Plays {format}',
  },
  zoneGroupZoneOverriddenBadge: {
    id: 'control.zoneGroup.zoneOverriddenBadge',
    defaultMessage: 'Overridden',
  },
  zoneGroupZoneSeriesDeclared: {
    id: 'control.zoneGroup.zoneSeriesDeclared',
    defaultMessage: 'Series of {span} matches',
  },
  zoneGroupOverrideZoneFormat: {
    id: 'control.zoneGroup.overrideZoneFormat',
    defaultMessage: 'Override zone format',
  },
  zoneGroupZoneFormatLabel: {
    id: 'control.zoneGroup.zoneFormatLabel',
    defaultMessage: 'Format of {name}',
  },
  zoneGroupZoneFormatInherit: {
    id: 'control.zoneGroup.zoneFormatInherit',
    defaultMessage: 'Stage format ({format})',
  },
  zoneGroupZoneSeriesSave: {
    id: 'control.zoneGroup.zoneSeriesSave',
    defaultMessage: 'Save series',
  },
  zoneGroupZoneSeriesClear: {
    id: 'control.zoneGroup.zoneSeriesClear',
    defaultMessage: 'Use the stage’s series',
  },
  zoneGroupZoneConfigLocked: {
    id: 'control.zoneGroup.zoneConfigLocked',
    defaultMessage:
      'This stage already has fixtures, so its zones can no longer change format or series.',
  },
  zoneGroupZoneConfigSaved: {
    id: 'control.zoneGroup.zoneConfigSaved',
    defaultMessage: 'Zone configuration saved',
  },
  zoneGroupNoEntrantsAssigned: {
    id: 'control.zoneGroup.noEntrantsAssigned',
    defaultMessage: 'No entrants assigned yet',
  },

  // TournamentSettingsTemplate.tsx, TournamentSettingsPage.tsx
  settingsTitle: { id: 'control.settings.title', defaultMessage: 'Tournament settings' },
  settingsLoading: { id: 'control.settings.loading', defaultMessage: 'Loading settings…' },
  settingsLoadFailed: {
    id: 'control.settings.loadFailed',
    defaultMessage: 'Could not load the tournament settings.',
  },
  settingsSections: {
    id: 'control.settings.sections',
    defaultMessage: 'Tournament settings sections',
  },
  settingsTabGeneral: { id: 'control.settings.tab.general', defaultMessage: 'Settings' },
  settingsTabPrivacy: { id: 'control.settings.tab.privacy', defaultMessage: 'Privacy' },
  settingsPrivacyHeading: {
    id: 'control.settings.privacy.heading',
    defaultMessage: 'Public player profiles',
  },
  settingsPrivacyIntro: {
    id: 'control.settings.privacy.intro',
    defaultMessage:
      'The organizer decides whether this tournament includes minors. Birth dates never determine this setting.',
  },
  settingsIncludesMinorsLabel: {
    id: 'control.settings.privacy.includesMinors.label',
    defaultMessage: 'Participants include minors',
  },
  settingsIncludesMinorsHelp: {
    id: 'control.settings.privacy.includesMinors.help',
    defaultMessage:
      'When this is on, player profiles stay hidden unless you enable public youth profiles below.',
  },
  settingsShowYouthProfilesLabel: {
    id: 'control.settings.privacy.showYouthProfiles.label',
    defaultMessage: 'Show youth player profiles publicly',
  },
  settingsShowYouthProfilesHelp: {
    id: 'control.settings.privacy.showYouthProfiles.help',
    defaultMessage:
      'Player names, photos, nationality and profile pages become public, and tournament statistics can contribute to career pages.',
  },
  tournamentSummaryFullRules: {
    id: 'control.tournamentSummary.fullRules',
    defaultMessage: 'Full rules',
  },
  rulesetColumnParameter: { id: 'control.ruleset.column.parameter', defaultMessage: 'Parameter' },
  rulesetColumnValue: { id: 'control.ruleset.column.value', defaultMessage: 'Value' },
  rulesetColumnSource: { id: 'control.ruleset.column.source', defaultMessage: 'Source' },
  rulesetColumnAction: { id: 'control.ruleset.column.action', defaultMessage: 'Action' },
  rulesetSourceOverride: {
    id: 'control.ruleset.source.override',
    defaultMessage: 'Tournament value',
  },
  rulesetSourceModified: { id: 'control.ruleset.source.modified', defaultMessage: 'Modified' },
  rulesetTabAll: { id: 'control.ruleset.tab.all', defaultMessage: 'All' },
  rulesetTabFormat: { id: 'control.ruleset.tab.format', defaultMessage: 'Format' },
  rulesetTabScoring: { id: 'control.ruleset.tab.scoring', defaultMessage: 'Scoring' },
  rulesetTabTiebreakers: { id: 'control.ruleset.tab.tiebreakers', defaultMessage: 'Tiebreakers' },
  tiebreakerPoints: {
    id: 'control.tiebreaker.points',
    defaultMessage: 'Points',
  },
  tiebreakerScoreDifference: {
    id: 'control.tiebreaker.scoreDifference',
    defaultMessage: 'Score difference',
  },
  tiebreakerGoalAverage: {
    id: 'control.tiebreaker.goalAverage',
    defaultMessage: 'Goal average',
  },
  tiebreakerGoalsFor: {
    id: 'control.tiebreaker.goalsFor',
    defaultMessage: 'Goals for',
  },
  tiebreakerGoalsAgainst: {
    id: 'control.tiebreaker.goalsAgainst',
    defaultMessage: 'Goals against',
  },
  tiebreakerMatchesWon: {
    id: 'control.tiebreaker.matchesWon',
    defaultMessage: 'Matches won',
  },
  tiebreakerSetsWon: {
    id: 'control.tiebreaker.setsWon',
    defaultMessage: 'Sets won',
  },
  tiebreakerGamesWon: {
    id: 'control.tiebreaker.gamesWon',
    defaultMessage: 'Games won',
  },
  tiebreakerHeadToHead: {
    id: 'control.tiebreaker.headToHead',
    defaultMessage: 'Head-to-head',
  },
  rulesetTabRegistration: {
    id: 'control.ruleset.tab.registration',
    defaultMessage: 'Registration',
  },
  rulesetTabOther: { id: 'control.ruleset.tab.other', defaultMessage: 'Other' },
  rulesetSections: { id: 'control.ruleset.sections', defaultMessage: 'Ruleset categories' },
  rulesetSourceDefault: {
    id: 'control.ruleset.source.default',
    defaultMessage: 'Discipline default',
  },
  rulesetActionOverride: { id: 'control.ruleset.action.override', defaultMessage: 'Replace value' },
  zoneGroupGroupCountFact: {
    id: 'control.zoneGroup.groupCountFact',
    defaultMessage: '{count, plural, one {# group} other {# groups}}',
  },
  zoneGroupGroupMatches: {
    id: 'control.zoneGroup.groupMatches',
    defaultMessage: '{count, plural, one {# match} other {# matches}}',
  },
  zoneGroupGroupNoMatches: {
    id: 'control.zoneGroup.groupNoMatches',
    defaultMessage: 'No matches yet',
  },
  zoneGroupGroupVenues: {
    id: 'control.zoneGroup.groupVenues',
    defaultMessage: '{count, plural, one {# venue} other {# venues}}',
  },
  promotionColumnPosition: { id: 'control.promotion.column.position', defaultMessage: 'Position' },
  promotionColumnEntrant: { id: 'control.promotion.column.entrant', defaultMessage: 'Entrant' },
  promotionColumnGroupRank: {
    id: 'control.promotion.column.groupRank',
    defaultMessage: 'Position in group',
  },
  promotionColumnBand: { id: 'control.promotion.column.band', defaultMessage: 'Band' },
  promotionSlotTotal: { id: 'control.promotion.slotTotal', defaultMessage: 'slots across bands' },
  seedingFilter: { id: 'control.seeding.filter', defaultMessage: 'Filter participants' },
  wizardNextStep: { id: 'control.wizard.nextStep', defaultMessage: 'Next: {step}' },
  imageCropModalPreview: { id: 'control.imageCropModal.preview', defaultMessage: 'Preview' },
  unsavedChangesSummary: {
    id: 'control.unsavedChanges.summary',
    defaultMessage: '{count, plural, one {# unsaved change} other {# unsaved changes}}',
  },
  unsavedChangesFields: { id: 'control.unsavedChanges.fields', defaultMessage: 'Changed fields' },
  unsavedChangesReset: { id: 'control.unsavedChanges.reset', defaultMessage: 'Reset' },
  unsavedChangesSave: { id: 'control.unsavedChanges.save', defaultMessage: 'Save changes' },
  settingsPrivacySave: {
    id: 'control.settings.privacy.save',
    defaultMessage: 'Save privacy settings',
  },
  rulesetRetry: { id: 'control.ruleset.retry', defaultMessage: 'Retry' },
  settingsNameLabel: { id: 'control.settings.nameLabel', defaultMessage: 'Name' },
  settingsRegionLabel: { id: 'control.settings.regionLabel', defaultMessage: 'Region' },
  settingsCapacityLabel: { id: 'control.settings.capacityLabel', defaultMessage: 'Capacity' },
  settingsCheckInClosesAtLabel: {
    id: 'control.settings.checkInClosesAtLabel',
    defaultMessage: 'Check-in closes at',
  },
  settingsFeaturedLabel: {
    id: 'control.settings.featuredLabel',
    defaultMessage: 'Feature on the organization’s public page',
  },
  settingsPreview: { id: 'control.settings.preview', defaultMessage: 'Preview' },
  settingsSave: { id: 'control.settings.save', defaultMessage: 'Save settings' },
  settingsSaved: { id: 'control.settings.saved', defaultMessage: 'Settings saved.' },
  settingsMutationClass: {
    id: 'control.settings.mutationClass',
    defaultMessage:
      '{mutationClass, select, safe {Safe} requires_rebuild {Requires rebuild} blocked_after_results {Blocked after results} other {Unknown}}',
  },
  tournamentSettingsLink: {
    id: 'control.settings.link',
    defaultMessage: 'Tournament settings',
  },
  settingsEmblemHeading: {
    id: 'control.settings.emblemHeading',
    defaultMessage: 'Tournament emblem',
  },
  settingsEmblemAlt: {
    id: 'control.settings.emblemAlt',
    defaultMessage: 'Tournament emblem',
  },
  settingsEmblemPlaceholderAlt: {
    id: 'control.settings.emblemPlaceholderAlt',
    defaultMessage: 'No tournament emblem uploaded',
  },
  settingsUploadEmblem: {
    id: 'control.settings.uploadEmblem',
    defaultMessage: 'Upload emblem',
  },
  settingsRemoveEmblem: {
    id: 'control.settings.removeEmblem',
    defaultMessage: 'Remove emblem',
  },
  settingsEmblemUploaded: {
    id: 'control.settings.emblemUploaded',
    defaultMessage: 'Tournament emblem uploaded.',
  },
  settingsEmblemRemoved: {
    id: 'control.settings.emblemRemoved',
    defaultMessage: 'Tournament emblem removed.',
  },

  // file-picker.tsx — the atom itself may not call react-intl
  // (R6), so every caller resolves these via `filePickerLabels(intl)` and
  // passes the result down as props.
  filePickerPrompt: {
    id: 'control.filePicker.prompt',
    defaultMessage: 'Choose a file or drag it here.',
  },
  filePickerPromptDragging: {
    id: 'control.filePicker.promptDragging',
    defaultMessage: 'Drop file here',
  },
  filePickerAcceptedFormats: {
    id: 'control.filePicker.acceptedFormats',
    defaultMessage: 'Accepted formats: {formats}',
  },
  filePickerImageFormats: {
    id: 'control.filePicker.imageFormats',
    defaultMessage: 'PNG, JPG, SVG or WebP.',
  },
  filePickerMaxSize: {
    id: 'control.filePicker.maxSize',
    defaultMessage: 'Max size: {size}',
  },
  filePickerClear: {
    id: 'control.filePicker.clear',
    defaultMessage: 'Clear',
  },
  filePickerClearLabel: {
    id: 'control.filePicker.clearLabel',
    defaultMessage: 'Clear selected file',
  },
  filePickerFilesSelected: {
    id: 'control.filePicker.filesSelected',
    defaultMessage: '{count, plural, one {# file selected} other {# files selected}}',
  },

  // TournamentRulesetTemplate.tsx, TournamentRulesetPage.tsx
  rulesetOverridesTitle: { id: 'control.rulesetOverrides.title', defaultMessage: 'Ruleset' },
  rulesetOverridesLink: { id: 'control.rulesetOverrides.link', defaultMessage: 'Ruleset' },
  rulesetOverridesFields: {
    id: 'control.rulesetOverrides.fields',
    defaultMessage: 'Override fields',
  },
  rulesetOverridesRemoveField: {
    id: 'control.rulesetOverrides.removeField',
    defaultMessage: 'Remove',
  },
  rulesetOverridesAddField: {
    id: 'control.rulesetOverrides.addField',
    defaultMessage: 'Add field',
  },
  rulesetOverridesNewFieldLabel: {
    id: 'control.rulesetOverrides.newFieldLabel',
    defaultMessage: 'Field (dot-path)',
  },
  rulesetOverridesNewFieldValueLabel: {
    id: 'control.rulesetOverrides.newFieldValueLabel',
    defaultMessage: 'Value (JSON)',
  },

  // RulesetFieldControl (ui/molecules/ruleset-field-control.tsx)
  rulesetFieldListAdd: { id: 'control.rulesetField.listAdd', defaultMessage: 'Add' },
  rulesetFieldInheritedHeading: {
    id: 'control.rulesetField.inheritedHeading',
    defaultMessage: 'Already includes:',
  },
  rulesetFieldUnrecognized: {
    id: 'control.rulesetField.unrecognized',
    defaultMessage: 'Not governed by a known rule policy; editing is unavailable.',
  },
  rulesetFieldUnknownType: {
    id: 'control.rulesetField.unknownType',
    defaultMessage: "This field's value type has no supported editor.",
  },
  rulesetSeriesClassBestOf: {
    id: 'control.rulesetField.seriesClass.bestOf',
    defaultMessage: 'Best of',
  },
  rulesetSeriesClassAggregate: {
    id: 'control.rulesetField.seriesClass.aggregate',
    defaultMessage: 'Aggregate',
  },
  rulesetSeriesClassPointsPerLeg: {
    id: 'control.rulesetField.seriesClass.pointsPerLeg',
    defaultMessage: 'Points per leg',
  },
  rulesetSeriesAccountingSeries: {
    id: 'control.rulesetField.seriesAccounting.series',
    defaultMessage: 'Per series',
  },
  rulesetSeriesAccountingMatch: {
    id: 'control.rulesetField.seriesAccounting.match',
    defaultMessage: 'Per match',
  },

  // SeedingBuilderPage.tsx — stage rename/format-change/delete
  stageSettingsTitle: { id: 'control.stageSettings.title', defaultMessage: 'Stage settings' },
  stageRenameLabel: { id: 'control.stageSettings.renameLabel', defaultMessage: 'New stage name' },
  stageRenameSubmit: {
    id: 'control.stageSettings.renameSubmit',
    defaultMessage: 'Rename stage',
  },
  stageFormatLabel: { id: 'control.stageSettings.formatLabel', defaultMessage: 'Format' },
  stageFormatSubmit: {
    id: 'control.stageSettings.formatSubmit',
    defaultMessage: 'Change format',
  },
  stageDelete: { id: 'control.stageSettings.delete', defaultMessage: 'Delete stage' },
  stageDeleteTitle: {
    id: 'control.stageSettings.deleteTitle',
    defaultMessage: 'Delete {name}?',
  },
  stageDeleteDescription: {
    id: 'control.stageSettings.deleteDescription',
    defaultMessage: 'This permanently removes this stage and its records.',
  },
  stageDeleteTypeName: {
    id: 'control.stageSettings.deleteTypeName',
    defaultMessage: 'Type the stage name to confirm',
  },
  stageDeleteFixtures: { id: 'control.stageSettings.deleteFixtures', defaultMessage: 'Fixtures' },
  stageDeleteMatches: {
    id: 'control.stageSettings.deleteMatches',
    defaultMessage: 'Matches and results',
  },
  stageDeleteZonesGroups: {
    id: 'control.stageSettings.deleteZonesGroups',
    defaultMessage: 'Zones and groups',
  },
  stageDeleteEvents: {
    id: 'control.stageSettings.deleteEvents',
    defaultMessage: 'Recorded events',
  },
  stageDeleteSchedule: {
    id: 'control.stageSettings.deleteSchedule',
    defaultMessage: 'Schedule placements and official assignments',
  },
  stageDeleteReports: {
    id: 'control.stageSettings.deleteReports',
    defaultMessage: 'Participant reports and evidence',
  },
  stageDeleteStatistics: {
    id: 'control.stageSettings.deleteStatistics',
    defaultMessage: 'Statistics and standings',
  },
  stageDeleteAccess: {
    id: 'control.stageSettings.deleteAccess',
    defaultMessage: 'Match permissions and display tokens',
  },
  stageDeleteConfiguration: {
    id: 'control.stageSettings.deleteConfiguration',
    defaultMessage: 'Stage configurations, rulesets, and thresholds',
  },
  stageDeletePromotionPlans: {
    id: 'control.stageSettings.deletePromotionPlans',
    defaultMessage: 'Promotion plans',
  },
  stageDeleteCommandRecords: {
    id: 'control.stageSettings.deleteCommandRecords',
    defaultMessage: 'Saved command responses',
  },
  stageDeleteUnavailable: {
    id: 'control.stageSettings.deleteUnavailable',
    defaultMessage: 'Stage removal is unavailable.',
  },
  stageSeededExplanation: {
    id: 'control.stageSettings.seededExplanation',
    defaultMessage: 'This stage already has fixtures, so its format is locked.',
  },

  // TournamentHubTemplate.tsx / StageHubTemplate.tsx
  tournamentHubTitle: { id: 'control.tournamentHub.title', defaultMessage: 'Stages' },
  tournamentHubStagesHeading: {
    id: 'control.tournamentHub.stagesHeading',
    defaultMessage: 'Stages',
  },
  tournamentHubEmpty: {
    id: 'control.tournamentHub.empty',
    defaultMessage: 'This tournament has no stages yet.',
  },
  tournamentHubSeeded: { id: 'control.tournamentHub.seeded', defaultMessage: 'Seeded' },
  tournamentHubUnseeded: { id: 'control.tournamentHub.unseeded', defaultMessage: 'Unseeded' },
  tournamentHubOpenStage: {
    id: 'control.tournamentHub.openStage',
    defaultMessage: 'Open stage {number}: {name}',
  },
  tournamentHubLoading: {
    id: 'control.tournamentHub.loading',
    defaultMessage: 'Loading stages…',
  },
  tournamentHubLoadFailed: {
    id: 'control.tournamentHub.loadFailed',
    defaultMessage: 'Could not load this tournament’s stages.',
  },
  tournamentHubOverviewLabel: {
    id: 'control.tournamentHub.overviewLabel',
    defaultMessage: 'Tournament summary',
  },
  tournamentHubKpiStripLabel: {
    id: 'control.tournamentHub.kpiStripLabel',
    defaultMessage: 'Tournament metrics',
  },
  tournamentHubKpiResolvedMatches: {
    id: 'control.tournamentHub.kpiResolvedMatches',
    defaultMessage: 'Resolved matches',
  },
  tournamentHubKpiStages: {
    id: 'control.tournamentHub.kpiStages',
    defaultMessage: 'Stages',
  },
  tournamentHubKpiPendingRegistrations: {
    id: 'control.tournamentHub.kpiPendingRegistrations',
    defaultMessage: 'Pending registrations',
  },
  tournamentHubKpiLiveMatches: {
    id: 'control.tournamentHub.kpiLiveMatches',
    defaultMessage: 'Live matches',
  },
  tournamentHubLinkRegistrations: {
    id: 'control.tournamentHub.linkRegistrations',
    defaultMessage: 'Registrations',
  },
  tournamentHubLinkSettings: {
    id: 'control.tournamentHub.linkSettings',
    defaultMessage: 'Settings',
  },
  tournamentHubLinkRuleset: {
    id: 'control.tournamentHub.linkRuleset',
    defaultMessage: 'Ruleset',
  },
  tournamentHubAttentionHeading: {
    id: 'control.tournamentHub.attentionHeading',
    defaultMessage: 'Needs attention',
  },
  tournamentHubAllClearBadge: {
    id: 'control.tournamentHub.allClearBadge',
    defaultMessage: 'All clear',
  },
  tournamentHubAllClearNote: {
    id: 'control.tournamentHub.allClearNote',
    defaultMessage: 'All clear — no pending operational actions.',
  },
  tournamentHubAttentionLiveBadge: {
    id: 'control.tournamentHub.attentionLiveBadge',
    defaultMessage: 'LIVE',
  },
  tournamentHubAttentionPendingBadge: {
    id: 'control.tournamentHub.attentionPendingBadge',
    defaultMessage: 'Pending',
  },
  tournamentHubAttentionLiveTitle: {
    id: 'control.tournamentHub.attentionLiveTitle',
    defaultMessage: '{count, plural, one {# match live now} other {# matches live now}}',
  },
  tournamentHubAttentionLiveDetail: {
    id: 'control.tournamentHub.attentionLiveDetail',
    defaultMessage: 'Active matches require live scoreboard and event operation.',
  },
  tournamentHubAttentionLiveCta: {
    id: 'control.tournamentHub.attentionLiveCta',
    defaultMessage: 'Open live console',
  },
  tournamentHubAttentionUnseededTitle: {
    id: 'control.tournamentHub.attentionUnseededTitle',
    defaultMessage: 'Stage {number}: {name} needs seeding',
  },
  tournamentHubAttentionUnseededDetail: {
    id: 'control.tournamentHub.attentionUnseededDetail',
    defaultMessage: 'Configure seeding and generate fixtures for this stage.',
  },
  tournamentHubAttentionUnseededCta: {
    id: 'control.tournamentHub.attentionUnseededCta',
    defaultMessage: 'Seed stage',
  },
  tournamentHubAttentionQualificationTitle: {
    id: 'control.tournamentHub.attentionQualificationTitle',
    defaultMessage: 'Stage {number}: {name} awaits qualification',
  },
  tournamentHubAttentionQualificationDetail: {
    id: 'control.tournamentHub.attentionQualificationDetail',
    defaultMessage: 'Prior stage matches settled; confirm promoted entrants.',
  },
  tournamentHubAttentionQualificationCta: {
    id: 'control.tournamentHub.attentionQualificationCta',
    defaultMessage: 'Confirm qualification',
  },
  tournamentHubAttentionRegistrationsTitle: {
    id: 'control.tournamentHub.attentionRegistrationsTitle',
    defaultMessage: '{count, plural, one {# pending registration} other {# pending registrations}}',
  },
  tournamentHubAttentionRegistrationsDetail: {
    id: 'control.tournamentHub.attentionRegistrationsDetail',
    defaultMessage: 'Review submitted entrants before seeding.',
  },
  tournamentHubAttentionRegistrationsCta: {
    id: 'control.tournamentHub.attentionRegistrationsCta',
    defaultMessage: 'Review registrations',
  },
  tournamentHubAttentionUnscheduledTitle: {
    id: 'control.tournamentHub.attentionUnscheduledTitle',
    defaultMessage:
      'Stage {number}: {name} — {count, plural, one {# unscheduled match} other {# unscheduled matches}}',
  },
  tournamentHubAttentionUnscheduledDetail: {
    id: 'control.tournamentHub.attentionUnscheduledDetail',
    defaultMessage: 'Assign venue slots and publish the match schedule.',
  },
  tournamentHubAttentionUnscheduledCta: {
    id: 'control.tournamentHub.attentionUnscheduledCta',
    defaultMessage: 'Open schedule',
  },
  tournamentHubStageTag: {
    id: 'control.tournamentHub.stageTag',
    defaultMessage: 'Stage {number}',
  },
  tournamentHubStageProgressLabel: {
    id: 'control.tournamentHub.stageProgressLabel',
    defaultMessage: 'Match progress for {name}',
  },
  tournamentHubNoMatchesYet: {
    id: 'control.tournamentHub.noMatchesYet',
    defaultMessage: 'No fixtures generated yet.',
  },
  tournamentHubStageUnscheduledNote: {
    id: 'control.tournamentHub.stageUnscheduledNote',
    defaultMessage: '{count, plural, one {# match unscheduled} other {# matches unscheduled}}',
  },
  tournamentHubSeedStageAction: {
    id: 'control.tournamentHub.seedStageAction',
    defaultMessage: 'Seed stage',
  },
  tournamentHubConfirmQualificationAction: {
    id: 'control.tournamentHub.confirmQualificationAction',
    defaultMessage: 'Confirm qualification',
  },
  tournamentHubOpenStageAction: {
    id: 'control.tournamentHub.openStageAction',
    defaultMessage: 'Open stage',
  },
  tournamentHubToolStage: {
    id: 'control.tournamentHub.toolStage',
    defaultMessage: 'Stage',
  },
  tournamentHubToolZones: {
    id: 'control.tournamentHub.toolZones',
    defaultMessage: 'Zones',
  },
  tournamentHubToolMatches: {
    id: 'control.tournamentHub.toolMatches',
    defaultMessage: 'Matches',
  },
  stageHubTitle: { id: 'control.stageHub.title', defaultMessage: 'Stage {number}' },
  stageHubToolsHeading: { id: 'control.stageHub.toolsHeading', defaultMessage: 'Stage tools' },
  stageHubSeedingLink: { id: 'control.stageHub.seedingLink', defaultMessage: 'Seeding' },
  stageHubZoneGroupsLink: {
    id: 'control.stageHub.zoneGroupsLink',
    defaultMessage: 'Zones and groups',
  },
  stageHubStandingsLink: { id: 'control.stageHub.standingsLink', defaultMessage: 'Standings' },
  stageHubScheduleLink: { id: 'control.stageHub.scheduleLink', defaultMessage: 'Schedule' },
  stageRoundsHeading: {
    id: 'control.stageHub.roundsHeading',
    defaultMessage: 'Rounds',
  },
  stageRoundsExplanation: {
    id: 'control.stageHub.roundsExplanation',
    defaultMessage:
      'Swiss and single-elimination zones create each round from the previous one. Finish every match of a zone’s current round, then generate its next round.',
  },
  stageRoundsGenerate: {
    id: 'control.stageHub.roundsGenerate',
    defaultMessage: 'Generate next round for {zone}',
  },
  stageRoundsGenerated: {
    id: 'control.stageHub.roundsGenerated',
    defaultMessage: 'Next round generated for {zone}.',
  },
  stageHubLoading: { id: 'control.stageHub.loading', defaultMessage: 'Loading stage…' },
  stageHubLoadFailed: {
    id: 'control.stageHub.loadFailed',
    defaultMessage: 'Could not load this stage.',
  },
  stageHubNotFound: {
    id: 'control.stageHub.notFound',
    defaultMessage: 'No stage {number} in this tournament.',
  },
  stageHubBreadcrumbLink: {
    id: 'control.stageHub.breadcrumbLink',
    defaultMessage: 'Stage {stageNumber}',
  },
  dashboardStages: { id: 'control.dashboard.stages', defaultMessage: 'Stages' },
  dashboardBroadcasterStudio: {
    id: 'control.dashboard.broadcasterStudio',
    defaultMessage: 'Broadcaster Studio',
  },

  // SeedingBuilderPage.tsx — stage-configuration override editing
  stageConfigurationTitle: {
    id: 'control.stageConfiguration.title',
    defaultMessage: 'Stage configuration',
  },
  stageConfigurationFieldLabel: {
    id: 'control.stageConfiguration.fieldLabel',
    defaultMessage: 'Field (dot-path)',
  },
  stageConfigurationValueLabel: {
    id: 'control.stageConfiguration.valueLabel',
    defaultMessage: 'Value (JSON)',
  },
  stageConfigurationApply: {
    id: 'control.stageConfiguration.apply',
    defaultMessage: 'Apply',
  },
  stageConfigurationSaved: {
    id: 'control.stageConfiguration.saved',
    defaultMessage: 'Stage configuration saved.',
  },
  stageConfigurationSeededExplanation: {
    id: 'control.stageConfiguration.seededExplanation',
    defaultMessage: 'This stage already has fixtures, so its configuration is locked.',
  },
  zoneGroupAssignGroupsHeading: {
    id: 'control.zoneGroup.assignGroupsHeading',
    defaultMessage: 'Assign entrants to groups',
  },
  zoneGroupOpenPromotionPlan: {
    id: 'control.zoneGroup.openPromotionPlan',
    defaultMessage: 'Open promotion plan',
  },

  promotionLoading: { id: 'control.promotion.loading', defaultMessage: 'Loading…' },
  promotionSectionLabel: {
    id: 'control.promotion.sectionLabel',
    defaultMessage: 'Promotion plan',
  },
  promotionBreadcrumb: {
    id: 'control.promotion.breadcrumb',
    defaultMessage: '{tournamentAlias} · {zoneName}',
  },
  promotionTitle: { id: 'control.promotion.title', defaultMessage: 'Promotion plan' },
  promotionConfigHeading: {
    id: 'control.promotion.configHeading',
    defaultMessage: 'Configuration',
  },
  promotionNextStageNumber: {
    id: 'control.promotion.nextStageNumber',
    defaultMessage: 'Next stage number',
  },
  promotionPerGroupAdvance: {
    id: 'control.promotion.perGroupAdvance',
    defaultMessage: 'Entrants advancing per group',
  },
  promotionBandsHeading: {
    id: 'control.promotion.bandsHeading',
    defaultMessage: 'Bands (only if the next stage has more than one zone)',
  },
  promotionBandZoneRef: {
    id: 'control.promotion.bandZoneRef',
    defaultMessage: 'Destination zone name',
  },
  promotionBandCount: { id: 'control.promotion.bandCount', defaultMessage: 'Count' },
  promotionRemoveBand: { id: 'control.promotion.removeBand', defaultMessage: 'Remove band' },
  promotionAddBand: { id: 'control.promotion.addBand', defaultMessage: 'Add band' },
  promotionSavePlan: { id: 'control.promotion.savePlan', defaultMessage: 'Save promotion plan' },
  promotionReviewHeading: {
    id: 'control.promotion.reviewHeading',
    defaultMessage: 'Review — computed candidate order',
  },
  promotionPlanSaved: { id: 'control.promotion.planSaved', defaultMessage: 'Plan saved.' },
  promotionSaveFailed: {
    id: 'control.promotion.saveFailed',
    defaultMessage: 'The plan was refused.',
  },
  promotionNoPlanYet: {
    id: 'control.promotion.noPlanYet',
    defaultMessage: 'No promotion plan saved for this zone yet.',
  },

  // Post-login landing (ControlApp.tsx's LoginLanding)
  landingEmptyTitle: { id: 'control.landing.emptyTitle', defaultMessage: 'No organizations yet' },
  landingEmptyBody: {
    id: 'control.landing.emptyBody',
    defaultMessage:
      'This account has no role in any organization yet. An administrator needs to send an invitation.',
  },
  landingPickerTitle: {
    id: 'control.landing.pickerTitle',
    defaultMessage: 'Choose an organization',
  },
  landingLoading: {
    id: 'control.landing.loading',
    defaultMessage: 'Loading control panel…',
  },
  landingErrorTitle: {
    id: 'control.landing.errorTitle',
    defaultMessage: 'Error loading organizations',
  },
  landingErrorGeneric: {
    id: 'control.landing.errorGeneric',
    defaultMessage: 'Could not load the organization',
  },
  landingBackToLogin: {
    id: 'control.landing.backToLogin',
    defaultMessage: 'Back to sign-in',
  },

  // Not-found screen (ControlApp.tsx's NotFound) — rendered for any path
  // parseControlPath does not recognize.
  notFoundTitle: { id: 'control.notFound.title', defaultMessage: 'Screen not found' },
  notFoundBody: {
    id: 'control.notFound.body',
    defaultMessage: 'There is no control screen for {path}.',
  },

  // OIDC callback screen (ControlApp.tsx's CompletingLogin).
  callbackLoading: {
    id: 'control.callback.loading',
    defaultMessage: 'Completing sign-in…',
  },
  callbackErrorTitle: {
    id: 'control.callback.errorTitle',
    defaultMessage: 'Could not complete sign-in',
  },
  callbackBackHome: {
    id: 'control.callback.backHome',
    defaultMessage: 'Back to home',
  },

  // Load match data — bulk/structured entry for a match played with no live console.
  loadMatchDataTitle: { id: 'control.loadMatchData.title', defaultMessage: 'Load match data' },
  loadMatchDataBreadcrumb: {
    id: 'control.loadMatchData.breadcrumb',
    defaultMessage: '{tournamentAlias} · Match {matchId}',
  },
  loadMatchDataSectionLabel: {
    id: 'control.loadMatchData.sectionLabel',
    defaultMessage: 'Load match data',
  },
  loadMatchDataLoading: { id: 'control.loadMatchData.loading', defaultMessage: 'Loading…' },
  loadMatchDataLoadFailed: {
    id: 'control.loadMatchData.loadFailed',
    defaultMessage: 'Could not load this match.',
  },
  loadMatchDataForbidden: {
    id: 'control.loadMatchData.forbidden',
    defaultMessage: 'You do not hold the capabilities this screen requires for this match.',
  },
  loadMatchDataNotScheduled: {
    id: 'control.loadMatchData.notScheduled',
    defaultMessage:
      'This match already has recorded activity or a result. Use the live console instead — ' +
      'bulk-loading here would create a second, conflicting event history.',
  },
  loadMatchDataRosterHeading: {
    id: 'control.loadMatchData.rosterHeading',
    defaultMessage: 'Roster',
  },
  loadMatchDataRosterCandidatesLoading: {
    id: 'control.loadMatchData.rosterCandidatesLoading',
    defaultMessage: 'Loading roster candidates…',
  },
  loadMatchDataSegmentsHeading: {
    id: 'control.loadMatchData.segmentsHeading',
    defaultMessage: 'Segments',
  },
  loadMatchDataAddSegment: {
    id: 'control.loadMatchData.addSegment',
    defaultMessage: 'Add segment',
  },
  loadMatchDataRemoveSegment: {
    id: 'control.loadMatchData.removeSegment',
    defaultMessage: 'Remove segment',
  },
  loadMatchDataSegmentType: {
    id: 'control.loadMatchData.segmentType',
    defaultMessage: 'Type',
  },
  loadMatchDataSegmentTypePlaceholder: {
    id: 'control.loadMatchData.segmentTypePlaceholder',
    defaultMessage: 'e.g. half, period, set',
  },
  loadMatchDataSegmentElapsedSeconds: {
    id: 'control.loadMatchData.segmentElapsedSeconds',
    defaultMessage: 'Duration (seconds)',
  },
  loadMatchDataEventsHeading: {
    id: 'control.loadMatchData.eventsHeading',
    defaultMessage: 'Events',
  },
  loadMatchDataAddEvent: { id: 'control.loadMatchData.addEvent', defaultMessage: 'Add event' },
  loadMatchDataRemoveEvent: {
    id: 'control.loadMatchData.removeEvent',
    defaultMessage: 'Remove event',
  },
  loadMatchDataMoveEventUp: {
    id: 'control.loadMatchData.moveEventUp',
    defaultMessage: 'Move up',
  },
  loadMatchDataMoveEventDown: {
    id: 'control.loadMatchData.moveEventDown',
    defaultMessage: 'Move down',
  },
  loadMatchDataEventDefinition: {
    id: 'control.loadMatchData.eventDefinition',
    defaultMessage: 'Event',
  },
  loadMatchDataEventSegment: {
    id: 'control.loadMatchData.eventSegment',
    defaultMessage: 'Segment',
  },
  loadMatchDataEventOccurredAt: {
    id: 'control.loadMatchData.eventOccurredAt',
    defaultMessage: 'When',
  },
  loadMatchDataEventSide: { id: 'control.loadMatchData.eventSide', defaultMessage: 'Side' },
  loadMatchDataEventPerson: { id: 'control.loadMatchData.eventPerson', defaultMessage: 'Person' },
  loadMatchDataEventNoAttribution: {
    id: 'control.loadMatchData.eventNoAttribution',
    defaultMessage: 'No attribution',
  },
  loadMatchDataEventNotes: { id: 'control.loadMatchData.eventNotes', defaultMessage: 'Notes' },
  loadMatchDataNoEvents: {
    id: 'control.loadMatchData.noEvents',
    defaultMessage: 'No events yet. Add one, or import a CSV below.',
  },
  loadMatchDataResultHeading: {
    id: 'control.loadMatchData.resultHeading',
    defaultMessage: 'Result',
  },
  loadMatchDataWinner: { id: 'control.loadMatchData.winner', defaultMessage: 'Winner' },
  loadMatchDataNoWinnerDraw: {
    id: 'control.loadMatchData.noWinnerDraw',
    defaultMessage: 'No winner / draw',
  },
  loadMatchDataSubmit: { id: 'control.loadMatchData.submit', defaultMessage: 'Submit match data' },
  loadMatchDataSubmitting: {
    id: 'control.loadMatchData.submitting',
    defaultMessage: 'Submitting…',
  },
  loadMatchDataSubmitSucceeded: {
    id: 'control.loadMatchData.submitSucceeded',
    defaultMessage: 'Match loaded and finalized — {eventCount} event(s) recorded.',
  },
  loadMatchDataSubmitFailed: {
    id: 'control.loadMatchData.submitFailed',
    defaultMessage:
      'Submission was refused. Nothing was recorded — fix the entry below and resubmit.',
  },
  loadMatchDataBackToConsole: {
    id: 'control.loadMatchData.backToConsole',
    defaultMessage: 'Open match console',
  },
  loadMatchDataCsvHeading: {
    id: 'control.loadMatchData.csvHeading',
    defaultMessage: 'Import from CSV',
  },
  loadMatchDataCsvHelp: {
    id: 'control.loadMatchData.csvHelp',
    defaultMessage:
      'Loads a spreadsheet into the builder above for review — nothing submits until you review ' +
      'and press "Submit match data" yourself.',
  },
  loadMatchDataCsvChooseFile: {
    id: 'control.loadMatchData.csvChooseFile',
    defaultMessage: 'Choose CSV file',
  },
  loadMatchDataCsvDownloadTemplate: {
    id: 'control.loadMatchData.csvDownloadTemplate',
    defaultMessage: 'Download template',
  },
  loadMatchDataCsvErrorsHeading: {
    id: 'control.loadMatchData.csvErrorsHeading',
    defaultMessage: '{count} problem(s) found — fix these in the spreadsheet and re-import.',
  },
  loadMatchDataCsvLoaded: {
    id: 'control.loadMatchData.csvLoaded',
    defaultMessage: 'CSV loaded into the builder below for review.',
  },

  // Club management — the first club-related screen in the app.
  clubManagementSectionLabel: {
    id: 'control.clubManagement.sectionLabel',
    defaultMessage: 'Club management',
  },
  clubManagementTitle: { id: 'control.clubManagement.title', defaultMessage: 'Clubs' },
  clubManagementLoading: { id: 'control.clubManagement.loading', defaultMessage: 'Loading…' },
  clubManagementLoadFailed: {
    id: 'control.clubManagement.loadFailed',
    defaultMessage: 'Could not load clubs.',
  },
  clubManagementSaveFailed: {
    id: 'control.clubManagement.saveFailed',
    defaultMessage: 'The request was refused.',
  },
  clubManagementEmpty: {
    id: 'control.clubManagement.empty',
    defaultMessage: 'This organization has no clubs yet.',
  },
  clubManagementEdit: { id: 'control.clubManagement.edit', defaultMessage: 'Edit club' },
  clubManagementNewClubName: {
    id: 'control.clubManagement.newClubName',
    defaultMessage: 'New club name',
  },
  clubManagementNewClubAlias: {
    id: 'control.clubManagement.newClubAlias',
    defaultMessage: 'New club alias',
  },
  clubManagementNewClubAbbreviation: {
    id: 'control.clubManagement.newClubAbbreviation',
    defaultMessage: 'Abbreviation (optional)',
  },
  clubManagementAddClub: { id: 'control.clubManagement.addClub', defaultMessage: 'Add club' },
  clubManagementEditHeading: {
    id: 'control.clubManagement.editHeading',
    defaultMessage: 'Edit club',
  },
  clubManagementName: { id: 'control.clubManagement.name', defaultMessage: 'Name' },
  clubManagementAlias: { id: 'control.clubManagement.alias', defaultMessage: 'Alias' },
  clubManagementAbbreviation: {
    id: 'control.clubManagement.abbreviation',
    defaultMessage: 'Abbreviation',
  },
  clubManagementSaveChanges: {
    id: 'control.clubManagement.saveChanges',
    defaultMessage: 'Save changes',
  },
  clubManagementUploadEmblem: {
    id: 'control.clubManagement.uploadEmblem',
    defaultMessage: 'Upload emblem',
  },
  clubManagementEmblemAlt: {
    id: 'control.clubManagement.emblemAlt',
    defaultMessage: '{name} emblem',
  },
  clubManagementEmblemPlaceholderAlt: {
    id: 'control.clubManagement.emblemPlaceholderAlt',
    defaultMessage: 'No emblem uploaded',
  },
  clubManagementSaved: { id: 'control.clubManagement.saved', defaultMessage: 'Changes saved.' },
  clubManagementCreated: { id: 'control.clubManagement.created', defaultMessage: 'Club created.' },
  clubManagementAliasRequired: {
    id: 'control.clubManagement.aliasRequired',
    defaultMessage: 'Enter an alias.',
  },
  clubManagementAliasHint: {
    id: 'control.clubManagement.aliasHint',
    defaultMessage:
      "The alias is the club's public address. Use lowercase letters, numbers and hyphens.",
  },
  clubManagementAliasTaken: {
    id: 'control.clubManagement.aliasTaken',
    defaultMessage: 'Another club already uses this alias.',
  },
  clubManagementEmblemUploaded: {
    id: 'control.clubManagement.emblemUploaded',
    defaultMessage: 'Emblem uploaded.',
  },

  // Club Portal — a club-admin's own scoped member directory
  // and tournament roster submission.
  clubPortalMembersTitle: { id: 'control.clubPortal.membersTitle', defaultMessage: 'Club members' },
  clubPortalMembersLoading: { id: 'control.clubPortal.membersLoading', defaultMessage: 'Loading…' },
  clubPortalMembersLoadFailed: {
    id: 'control.clubPortal.membersLoadFailed',
    defaultMessage: 'Could not load members.',
  },
  clubPortalMembersEmpty: {
    id: 'control.clubPortal.membersEmpty',
    defaultMessage: 'This club has no members yet.',
  },
  clubPortalMembersEdit: {
    id: 'control.clubPortal.membersEdit',
    defaultMessage: 'Edit members',
  },
  clubPortalMembersNewMemberName: {
    id: 'control.clubPortal.newMemberName',
    defaultMessage: 'New member name',
  },
  clubPortalMembersNewMemberAlias: {
    id: 'control.clubPortal.newMemberAlias',
    defaultMessage: 'Alias (optional)',
  },
  clubPortalMembersNewMemberBirthDate: {
    id: 'control.clubPortal.newMemberBirthDate',
    defaultMessage: 'Birth date (optional)',
  },
  clubPortalMembersAddMember: {
    id: 'control.clubPortal.addMember',
    defaultMessage: 'Add member',
  },
  clubPortalMembersEditHeading: {
    id: 'control.clubPortal.membersEditHeading',
    defaultMessage: 'Edit member',
  },
  clubPortalMembersName: { id: 'control.clubPortal.membersName', defaultMessage: 'Name' },
  clubPortalMembersAlias: { id: 'control.clubPortal.membersAlias', defaultMessage: 'Alias' },
  clubPortalMembersSaveChanges: {
    id: 'control.clubPortal.membersSaveChanges',
    defaultMessage: 'Save changes',
  },
  clubPortalMembersSaved: {
    id: 'control.clubPortal.membersSaved',
    defaultMessage: 'Changes saved.',
  },
  clubPortalMembersCreated: {
    id: 'control.clubPortal.membersCreated',
    defaultMessage: 'Member added.',
  },
  clubPortalRosterTitle: {
    id: 'control.clubPortal.rosterTitle',
    defaultMessage: 'Submit tournament roster',
  },
  clubPortalRosterLoading: { id: 'control.clubPortal.rosterLoading', defaultMessage: 'Loading…' },
  clubPortalRosterLoadFailed: {
    id: 'control.clubPortal.rosterLoadFailed',
    defaultMessage: "Could not load the club's members and teams.",
  },
  clubPortalRosterSubmitted: {
    id: 'control.clubPortal.rosterSubmitted',
    defaultMessage: 'Registration submitted for review.',
  },
  clubPortalRosterTeamHeading: {
    id: 'control.clubPortal.rosterTeamHeading',
    defaultMessage: 'Team',
  },
  clubPortalRosterTeamSelect: {
    id: 'control.clubPortal.rosterTeamSelect',
    defaultMessage: 'Select a team',
  },
  clubPortalRosterNewTeamName: {
    id: 'control.clubPortal.rosterNewTeamName',
    defaultMessage: 'New team name',
  },
  clubPortalRosterCreateTeam: {
    id: 'control.clubPortal.rosterCreateTeam',
    defaultMessage: 'Create team',
  },
  clubPortalRosterSquadHeading: {
    id: 'control.clubPortal.rosterSquadHeading',
    defaultMessage: 'Squad',
  },
  clubPortalRosterRolePlayer: {
    id: 'control.clubPortal.rosterRolePlayer',
    defaultMessage: 'Player',
  },
  clubPortalRosterRoleSubstitute: {
    id: 'control.clubPortal.rosterRoleSubstitute',
    defaultMessage: 'Substitute',
  },
  clubPortalRosterRoleCoach: {
    id: 'control.clubPortal.rosterRoleCoach',
    defaultMessage: 'Coach',
  },
  clubPortalRosterRoleStaff: {
    id: 'control.clubPortal.rosterRoleStaff',
    defaultMessage: 'Staff',
  },
  clubPortalRosterRoleLabel: {
    id: 'control.clubPortal.rosterRoleLabel',
    defaultMessage: "{name}'s role",
  },
  clubPortalRosterNoMembers: {
    id: 'control.clubPortal.rosterNoMembers',
    defaultMessage: 'This club has no members yet.',
  },
  clubPortalRosterSubmit: {
    id: 'control.clubPortal.rosterSubmit',
    defaultMessage: 'Submit registration',
  },
  dashboardClubPortal: {
    id: 'control.clubPortal.dashboardLink',
    defaultMessage: 'Club Portal',
  },

  // Venue/official management — the resource pool a schedule assigns from.
  resourceManagementSectionLabel: {
    id: 'control.resourceManagement.sectionLabel',
    defaultMessage: 'Venue and official management',
  },
  resourceManagementTitle: {
    id: 'control.resourceManagement.title',
    defaultMessage: 'Venues, schedules & officials',
  },
  resourceManagementLoading: {
    id: 'control.resourceManagement.loading',
    defaultMessage: 'Loading…',
  },
  resourceManagementLoadFailed: {
    id: 'control.resourceManagement.loadFailed',
    defaultMessage: 'Could not load venues and officials.',
  },
  resourceManagementSaveFailed: {
    id: 'control.resourceManagement.saveFailed',
    defaultMessage: 'The request was refused.',
  },
  resourceManagementVenuesHeading: {
    id: 'control.resourceManagement.venuesHeading',
    defaultMessage: 'Venues',
  },
  resourceManagementVenuesEmpty: {
    id: 'control.resourceManagement.venuesEmpty',
    defaultMessage: 'This organization has no venues yet.',
  },
  resourceManagementOfficialsHeading: {
    id: 'control.resourceManagement.officialsHeading',
    defaultMessage: 'Officials',
  },
  resourceManagementOfficialsEmpty: {
    id: 'control.resourceManagement.officialsEmpty',
    defaultMessage: 'This organization has no officials yet.',
  },
  resourceManagementEditVenue: {
    id: 'control.resourceManagement.editVenue',
    defaultMessage: 'Edit venue',
  },
  resourceManagementEditSchedule: {
    id: 'control.resourceManagement.editSchedule',
    defaultMessage: 'Edit schedule',
  },
  resourceManagementEditOfficial: {
    id: 'control.resourceManagement.editOfficial',
    defaultMessage: 'Edit official',
  },
  resourceManagementNewVenueName: {
    id: 'control.resourceManagement.newVenueName',
    defaultMessage: 'New venue name',
  },
  resourceManagementNewVenueAlias: {
    id: 'control.resourceManagement.newVenueAlias',
    defaultMessage: 'Alias',
  },
  resourceManagementNewVenueCapacity: {
    id: 'control.resourceManagement.newVenueCapacity',
    defaultMessage: 'Concurrent capacity',
  },
  resourceManagementAddVenue: {
    id: 'control.resourceManagement.addVenue',
    defaultMessage: 'Add venue',
  },
  resourceManagementEditVenueHeading: {
    id: 'control.resourceManagement.editVenueHeading',
    defaultMessage: 'Edit venue',
  },
  resourceManagementVenueName: {
    id: 'control.resourceManagement.venueName',
    defaultMessage: 'Name',
  },
  resourceManagementVenueCapacity: {
    id: 'control.resourceManagement.venueCapacity',
    defaultMessage: 'Concurrent capacity',
  },
  resourceManagementVenueAddress: {
    id: 'control.resourceManagement.venueAddress',
    defaultMessage: 'Address (optional)',
  },
  resourceManagementDetailsHeading: {
    id: 'control.resourceManagement.detailsHeading',
    defaultMessage: 'Details',
  },
  resourceManagementDetailsHint: {
    id: 'control.resourceManagement.detailsHint',
    defaultMessage:
      'Free-form: an address, a playing surface, a server address, a region, a current map — ' +
      'whatever this venue needs recorded. Never validated.',
  },
  resourceManagementDetailKey: {
    id: 'control.resourceManagement.detailKey',
    defaultMessage: 'Detail name',
  },
  resourceManagementDetailValue: {
    id: 'control.resourceManagement.detailValue',
    defaultMessage: 'Value',
  },
  resourceManagementAddDetail: {
    id: 'control.resourceManagement.addDetail',
    defaultMessage: 'Add detail',
  },
  resourceManagementRemoveDetail: {
    id: 'control.resourceManagement.removeDetail',
    defaultMessage: 'Remove',
  },
  resourceManagementSaveVenueChanges: {
    id: 'control.resourceManagement.saveVenueChanges',
    defaultMessage: 'Save venue',
  },
  resourceManagementVenueSaved: {
    id: 'control.resourceManagement.venueSaved',
    defaultMessage: 'Venue saved.',
  },
  resourceManagementVenueCreated: {
    id: 'control.resourceManagement.venueCreated',
    defaultMessage: 'Venue created.',
  },
  resourceManagementDeleteVenue: {
    id: 'control.resourceManagement.deleteVenue',
    defaultMessage: 'Remove venue',
  },
  resourceManagementVenueDeleted: {
    id: 'control.resourceManagement.venueDeleted',
    defaultMessage: 'Venue removed.',
  },
  resourceManagementVenueRestored: {
    id: 'control.resourceManagement.venueRestored',
    defaultMessage: 'Venue restored.',
  },
  resourceManagementNewOfficialName: {
    id: 'control.resourceManagement.newOfficialName',
    defaultMessage: 'New official name',
  },
  resourceManagementAddOfficial: {
    id: 'control.resourceManagement.addOfficial',
    defaultMessage: 'Add official',
  },
  resourceManagementEditOfficialHeading: {
    id: 'control.resourceManagement.editOfficialHeading',
    defaultMessage: 'Edit official',
  },
  resourceManagementOfficialName: {
    id: 'control.resourceManagement.officialName',
    defaultMessage: 'Name',
  },
  resourceManagementOfficialRoles: {
    id: 'control.resourceManagement.officialRoles',
    defaultMessage: 'Roles',
  },
  resourceManagementSaveOfficialChanges: {
    id: 'control.resourceManagement.saveOfficialChanges',
    defaultMessage: 'Save official',
  },
  resourceManagementOfficialSaved: {
    id: 'control.resourceManagement.officialSaved',
    defaultMessage: 'Official saved.',
  },
  resourceManagementOfficialCreated: {
    id: 'control.resourceManagement.officialCreated',
    defaultMessage: 'Official created.',
  },
  resourceManagementRoleReferee: {
    id: 'control.resourceManagement.roleReferee',
    defaultMessage: 'Referee',
  },
  resourceManagementRoleAssistant: {
    id: 'control.resourceManagement.roleAssistant',
    defaultMessage: 'Assistant',
  },
  resourceManagementRoleTableOfficial: {
    id: 'control.resourceManagement.roleTableOfficial',
    defaultMessage: 'Table official',
  },
  resourceManagementRoleObserver: {
    id: 'control.resourceManagement.roleObserver',
    defaultMessage: 'Observer',
  },
  resourceManagementSchedulesHeading: {
    id: 'control.resourceManagement.schedulesHeading',
    defaultMessage: 'Schedules',
  },
  resourceManagementSchedulesEmpty: {
    id: 'control.resourceManagement.schedulesEmpty',
    defaultMessage: 'This organization has no schedules yet.',
  },
  resourceManagementNewScheduleName: {
    id: 'control.resourceManagement.newScheduleName',
    defaultMessage: 'Schedule name',
  },
  resourceManagementNewScheduleStartsAt: {
    id: 'control.resourceManagement.newScheduleStartsAt',
    defaultMessage: 'Starts at',
  },
  resourceManagementNewScheduleEndsAt: {
    id: 'control.resourceManagement.newScheduleEndsAt',
    defaultMessage: 'Ends at',
  },
  resourceManagementNewScheduleSlotMinutes: {
    id: 'control.resourceManagement.newScheduleSlotMinutes',
    defaultMessage: 'Slot minutes',
  },
  resourceManagementNewScheduleTurnaroundMinutes: {
    id: 'control.resourceManagement.newScheduleTurnaroundMinutes',
    defaultMessage: 'Turnaround minutes',
  },
  resourceManagementNewScheduleVenues: {
    id: 'control.resourceManagement.newScheduleVenues',
    defaultMessage: 'Venues',
  },
  resourceManagementAddSchedule: {
    id: 'control.resourceManagement.addSchedule',
    defaultMessage: 'Add schedule',
  },
  resourceManagementScheduleCreated: {
    id: 'control.resourceManagement.scheduleCreated',
    defaultMessage: 'Schedule created.',
  },
  resourceManagementScheduleSaved: {
    id: 'control.resourceManagement.scheduleSaved',
    defaultMessage: 'Schedule saved.',
  },
  resourceManagementScheduleDeleted: {
    id: 'control.resourceManagement.scheduleDeleted',
    defaultMessage: 'Schedule removed.',
  },
  resourceManagementEditScheduleHeading: {
    id: 'control.resourceManagement.editScheduleHeading',
    defaultMessage: 'Edit schedule',
  },
  resourceManagementScheduleSlotsCount: {
    id: 'control.resourceManagement.scheduleSlotsCount',
    defaultMessage: '{count} slots generated',
  },
  resourceManagementSaveScheduleChanges: {
    id: 'control.resourceManagement.saveScheduleChanges',
    defaultMessage: 'Save schedule',
  },
  resourceManagementDeleteSchedule: {
    id: 'control.resourceManagement.deleteSchedule',
    defaultMessage: 'Delete schedule',
  },
  resourceManagementDeleteScheduleConsequences: {
    id: 'control.resourceManagement.deleteScheduleConsequences',
    defaultMessage:
      'Deletes {slots} slots and unassigns {matches} matches. Match results stay unchanged.',
  },

  // Schedule builder — manual assignment of time, venue, and officials to a stage's fixtures.
  scheduleBuilderSectionLabel: {
    id: 'control.scheduleBuilder.sectionLabel',
    defaultMessage: 'Schedule builder',
  },
  scheduleBuilderTitle: { id: 'control.scheduleBuilder.title', defaultMessage: 'Schedule' },
  scheduleBuilderLoading: { id: 'control.scheduleBuilder.loading', defaultMessage: 'Loading…' },
  scheduleBuilderLoadFailed: {
    id: 'control.scheduleBuilder.loadFailed',
    defaultMessage: 'Could not load this stage’s schedule.',
  },
  scheduleBuilderSaveFailed: {
    id: 'control.scheduleBuilder.saveFailed',
    defaultMessage: 'The request was refused.',
  },
  scheduleBuilderCalendarViewLabel: {
    id: 'control.scheduleBuilder.calendarViewLabel',
    defaultMessage: 'Calendar view',
  },
  scheduleBuilderListViewLabel: {
    id: 'control.scheduleBuilder.listViewLabel',
    defaultMessage: 'List view',
  },
  scheduleBuilderDailyScheduleLabel: {
    id: 'control.scheduleBuilder.dailyScheduleLabel',
    defaultMessage: 'Schedule by day',
  },
  scheduleBuilderNoFixtures: {
    id: 'control.scheduleBuilder.noFixtures',
    defaultMessage: 'This stage has no fixtures yet.',
  },
  scheduleBuilderUnassigned: {
    id: 'control.scheduleBuilder.unassigned',
    defaultMessage: 'Unassigned',
  },
  scheduleBuilderFixtureRound: {
    id: 'control.scheduleBuilder.fixtureRound',
    defaultMessage: 'Round {round}',
  },
  scheduleBuilderStartTime: {
    id: 'control.scheduleBuilder.startTime',
    defaultMessage: 'Start time',
  },
  scheduleBuilderDuration: {
    id: 'control.scheduleBuilder.duration',
    defaultMessage: 'Duration (minutes)',
  },
  scheduleBuilderVenue: { id: 'control.scheduleBuilder.venue', defaultMessage: 'Venue' },
  scheduleBuilderFilterDay: {
    id: 'control.scheduleBuilder.filterDay',
    defaultMessage: 'Day',
  },
  scheduleBuilderFilterVenue: {
    id: 'control.scheduleBuilder.filterVenue',
    defaultMessage: 'Venue',
  },
  scheduleBuilderAllDays: {
    id: 'control.scheduleBuilder.allDays',
    defaultMessage: 'All days',
  },
  scheduleBuilderAllVenues: {
    id: 'control.scheduleBuilder.allVenues',
    defaultMessage: 'All venues',
  },
  scheduleBuilderNoVenue: { id: 'control.scheduleBuilder.noVenue', defaultMessage: 'No venue' },
  scheduleBuilderNoMatchesForFilters: {
    id: 'control.scheduleBuilder.noMatchesForFilters',
    defaultMessage: 'No matches fit these filters.',
  },
  scheduleBuilderOfficials: {
    id: 'control.scheduleBuilder.officials',
    defaultMessage: 'Officials',
  },
  scheduleBuilderOfficialsSummary: {
    id: 'control.scheduleBuilder.officialsSummary',
    defaultMessage: 'Officials: {names}',
  },
  scheduleBuilderNoOfficialsAssigned: {
    id: 'control.scheduleBuilder.noOfficialsAssigned',
    defaultMessage: 'No officials assigned',
  },
  scheduleBuilderEditOfficials: {
    id: 'control.scheduleBuilder.editOfficials',
    defaultMessage: 'Edit officials',
  },
  scheduleBuilderDoneOfficials: {
    id: 'control.scheduleBuilder.doneOfficials',
    defaultMessage: 'Done',
  },
  scheduleBuilderChooseDay: {
    id: 'control.scheduleBuilder.chooseDay',
    defaultMessage: 'Choose a day',
  },
  scheduleBuilderSlotOption: {
    id: 'control.scheduleBuilder.slotOption',
    defaultMessage: '{time} · {venue}',
  },
  scheduleBuilderSlotOptionFull: {
    id: 'control.scheduleBuilder.slotOptionFull',
    defaultMessage: '{time} · {venue} · Full',
  },
  scheduleBuilderSlotOccupancy: {
    id: 'control.scheduleBuilder.slotOccupancy',
    defaultMessage: '{count}/{capacity}',
  },
  scheduleBuilderNoOfficialsAvailable: {
    id: 'control.scheduleBuilder.noOfficialsAvailable',
    defaultMessage: 'No officials are available to assign.',
  },
  scheduleBuilderAssignBeforePreview: {
    id: 'control.scheduleBuilder.assignBeforePreview',
    defaultMessage: 'Assign at least one match to a time and venue to preview the schedule.',
  },
  scheduleBuilderPreviewBeforePublish: {
    id: 'control.scheduleBuilder.previewBeforePublish',
    defaultMessage: 'Preview the current assignments before publishing.',
  },
  scheduleBuilderResolveConflictsBeforePublish: {
    id: 'control.scheduleBuilder.resolveConflictsBeforePublish',
    defaultMessage: 'Resolve the listed conflicts before publishing.',
  },
  scheduleBuilderPreview: {
    id: 'control.scheduleBuilder.preview',
    defaultMessage: 'Preview',
  },
  scheduleBuilderStreamUrl: {
    id: 'control.scheduleBuilder.streamUrl',
    defaultMessage: 'Stream link',
  },
  scheduleBuilderStreamUrlInvalid: {
    id: 'control.scheduleBuilder.streamUrlInvalid',
    defaultMessage:
      'Enter a full link, up to 2048 characters, that starts with http:// or https://',
  },
  scheduleBuilderStreamUrlEdit: {
    id: 'control.scheduleBuilder.streamUrlEdit',
    defaultMessage: 'Edit stream',
  },
  scheduleBuilderStreamUrlSave: {
    id: 'control.scheduleBuilder.streamUrlSave',
    defaultMessage: 'Save link',
  },
  scheduleBuilderStreamUrlClear: {
    id: 'control.scheduleBuilder.streamUrlClear',
    defaultMessage: 'Remove link',
  },
  scheduleBuilderPublish: {
    id: 'control.scheduleBuilder.publish',
    defaultMessage: 'Publish schedule',
  },
  scheduleBuilderPublished: {
    id: 'control.scheduleBuilder.published',
    defaultMessage: 'Schedule published.',
  },
  scheduleBuilderConflictsHeading: {
    id: 'control.scheduleBuilder.conflictsHeading',
    defaultMessage: 'Conflicts',
  },
  scheduleBuilderAffectedPublishedHeading: {
    id: 'control.scheduleBuilder.affectedPublishedHeading',
    defaultMessage: 'This batch would move an already-published fixture',
  },
  scheduleBuilderDayOff: {
    id: 'control.scheduleBuilder.dayOff',
    defaultMessage: 'No match scheduled in this range',
  },
  scheduleBuilderEntrantColumn: {
    id: 'control.scheduleBuilder.entrantColumn',
    defaultMessage: 'Entrant',
  },
  scheduleBuilderTimeColumn: {
    id: 'control.scheduleBuilder.timeColumn',
    defaultMessage: 'Time',
  },
  scheduleBuilderVenueColumn: {
    id: 'control.scheduleBuilder.venueColumn',
    defaultMessage: 'Venue',
  },

  // A series in the builder. Every contingency is stated in words: which game will be
  // played, which only if the series is still alive, and which now will not be. Color
  // carries none of it.
  scheduleBuilderSeriesHeading: {
    id: 'control.scheduleBuilder.seriesHeading',
    defaultMessage: 'Series of {span} games — {played} played',
  },
  scheduleBuilderSeriesGame: {
    id: 'control.scheduleBuilder.seriesGame',
    defaultMessage: 'Game {number} of {span}',
  },
  scheduleBuilderContingencyCertain: {
    id: 'control.scheduleBuilder.contingencyCertain',
    defaultMessage: 'Will be played',
  },
  scheduleBuilderContingencyContingent: {
    id: 'control.scheduleBuilder.contingencyContingent',
    defaultMessage: 'Played only if the series is still undecided',
  },
  scheduleBuilderContingencyNotRequired: {
    id: 'control.scheduleBuilder.contingencyNotRequired',
    defaultMessage: 'No longer required — the series is already settled',
  },
  scheduleBuilderReleasedSlot: {
    id: 'control.scheduleBuilder.releasedSlot',
    defaultMessage: 'Had held {slot}. That slot is free.',
  },
  scheduleBuilderReleasedSlotUnknown: {
    id: 'control.scheduleBuilder.releasedSlotUnknown',
    defaultMessage: 'Held no slot when the series settled.',
  },
  scheduleBuilderPendingReleasesHeading: {
    id: 'control.scheduleBuilder.pendingReleasesHeading',
    defaultMessage: 'Slots this series decision would free',
  },
  scheduleBuilderPendingRelease: {
    id: 'control.scheduleBuilder.pendingRelease',
    defaultMessage: 'Game {number} — {slot}',
  },

  // Organization identity — name and emblem, in the org settings surface.
  orgIdentityHeading: {
    id: 'control.orgIdentity.heading',
    defaultMessage: 'Organization identity',
  },
  orgIdentityLoading: { id: 'control.orgIdentity.loading', defaultMessage: 'Loading…' },
  orgIdentityLoadFailed: {
    id: 'control.orgIdentity.loadFailed',
    defaultMessage: 'Could not load organization settings.',
  },
  orgIdentityName: { id: 'control.orgIdentity.name', defaultMessage: 'Name' },
  orgIdentitySave: {
    id: 'control.orgIdentity.save',
    defaultMessage: 'Save organization details',
  },
  orgIdentitySaved: { id: 'control.orgIdentity.saved', defaultMessage: 'Organization updated.' },
  orgIdentitySaveFailed: {
    id: 'control.orgIdentity.saveFailed',
    defaultMessage: 'The request was refused.',
  },
  orgIdentityUploadEmblem: {
    id: 'control.orgIdentity.uploadEmblem',
    defaultMessage: 'Upload emblem',
  },
  orgIdentityEmblemAlt: {
    id: 'control.orgIdentity.emblemAlt',
    defaultMessage: 'Organization emblem',
  },
  orgIdentityEmblemPlaceholderAlt: {
    id: 'control.orgIdentity.emblemPlaceholderAlt',
    defaultMessage: 'No emblem uploaded',
  },
  orgIdentityEmblemUploaded: {
    id: 'control.orgIdentity.emblemUploaded',
    defaultMessage: 'Emblem uploaded.',
  },

  // Statistics rebuild — organizer-triggered recompute, in the org settings surface.
  statisticsRebuildHeading: {
    id: 'control.statisticsRebuild.heading',
    defaultMessage: 'Statistics rebuild',
  },
  statisticsRebuildDescription: {
    id: 'control.statisticsRebuild.description',
    defaultMessage:
      'Recomputes every stored statistic total from recorded events. Matches played before a ' +
      'roster was selected contribute team-level figures only — no player-level figures, ' +
      'because none were ever recorded for them.',
  },
  statisticsRebuildTournamentLabel: {
    id: 'control.statisticsRebuild.tournamentLabel',
    defaultMessage: 'Tournament (optional)',
  },
  statisticsRebuildTournamentPlaceholder: {
    id: 'control.statisticsRebuild.tournamentPlaceholder',
    defaultMessage: 'Whole organization',
  },
  statisticsRebuildTrigger: {
    id: 'control.statisticsRebuild.trigger',
    defaultMessage: 'Rebuild statistics',
  },
  statisticsRebuildMatches: {
    id: 'control.statisticsRebuild.matches',
    defaultMessage: 'Matches to recompute',
  },
  statisticsRebuildFigures: {
    id: 'control.statisticsRebuild.figures',
    defaultMessage: 'Statistic rows to write',
  },
  statisticsRebuildConsequences: {
    id: 'control.statisticsRebuild.consequences',
    defaultMessage:
      'Rebuilds statistics from recorded events. Matches: {matches}; statistic rows to write: {figures}.',
  },
  statisticsRebuildConfirmPrompt: {
    id: 'control.statisticsRebuild.confirmPrompt',
    defaultMessage: 'This recomputes every stored figure in scope. Continue?',
  },
  statisticsRebuildConfirm: {
    id: 'control.statisticsRebuild.confirm',
    defaultMessage: 'Confirm rebuild',
  },
  statisticsRebuildCancel: { id: 'control.statisticsRebuild.cancel', defaultMessage: 'Cancel' },
  statisticsRebuildResult: {
    id: 'control.statisticsRebuild.result',
    defaultMessage: '{matches, plural, one {# match} other {# matches}} processed.',
  },
  statisticsRebuildFailed: {
    id: 'control.statisticsRebuild.failed',
    defaultMessage: 'The rebuild was refused.',
  },

  // Storage usage — aggregate usage report in org settings.
  storageUsageHeading: {
    id: 'control.storageUsage.heading',
    defaultMessage: 'Storage usage',
  },
  storageUsageDescription: {
    id: 'control.storageUsage.description',
    defaultMessage: 'Total storage used by uploaded media and assets in this organization.',
  },
  storageUsageLoading: {
    id: 'control.storageUsage.loading',
    defaultMessage: 'Loading storage usage…',
  },
  storageUsageLoadFailed: {
    id: 'control.storageUsage.loadFailed',
    defaultMessage: 'Could not load storage usage.',
  },
  storageUsageSummary: {
    id: 'control.storageUsage.summary',
    defaultMessage: '{formattedBytes} across {objectCount, plural, one {# file} other {# files}}',
  },
  storageUsageEmpty: {
    id: 'control.storageUsage.empty',
    defaultMessage: '0 MB across 0 files',
  },
  storageUsageUnreferencedHeading: {
    id: 'control.storageUsage.unreferencedHeading',
    defaultMessage: 'Unused uploads',
  },
  storageUsageDeleteObject: {
    id: 'control.storageUsage.deleteObject',
    defaultMessage: 'Delete',
  },

  // Image crop modal — shared by every profile-image upload (org/club emblem, person photo).
  imageCropModalTitle: { id: 'control.imageCropModal.title', defaultMessage: 'Adjust image' },
  imageCropModalZoom: { id: 'control.imageCropModal.zoom', defaultMessage: 'Zoom' },
  imageCropModalRotation: { id: 'control.imageCropModal.rotation', defaultMessage: 'Rotation' },
  imageCropModalCancel: { id: 'control.imageCropModal.cancel', defaultMessage: 'Cancel' },
  imageCropModalConfirm: { id: 'control.imageCropModal.confirm', defaultMessage: 'Apply' },
  imageCropModalClose: { id: 'control.imageCropModal.close', defaultMessage: 'Close' },
  imageCropModalProcessing: {
    id: 'control.imageCropModal.processing',
    defaultMessage: 'Processing…',
  },
  imageCropModalFailed: {
    id: 'control.imageCropModal.failed',
    defaultMessage: 'Could not process this image.',
  },
  imageCropModalRemoving: {
    id: 'control.imageCropModal.removing',
    defaultMessage: 'Removing image background…',
  },
  imageCropModalRemovalFailed: {
    id: 'control.imageCropModal.removalFailed',
    defaultMessage: 'Background removal failed. Retry or choose to keep the original image.',
  },
  imageCropModalRetry: { id: 'control.imageCropModal.retry', defaultMessage: 'Retry' },
  imageCropModalKeepOriginal: {
    id: 'control.imageCropModal.keepOriginal',
    defaultMessage: 'Keep original',
  },

  // Stackable notifications and stable API error localization.
  toastDismiss: { id: 'control.toast.dismiss', defaultMessage: 'Dismiss notification' },
  toastNotifications: { id: 'control.toast.notifications', defaultMessage: 'Notifications' },
  toastDetails: { id: 'control.toast.details', defaultMessage: 'Technical details' },
  toastSeveritySuccess: { id: 'control.toast.severity.success', defaultMessage: 'Success' },
  toastSeverityError: { id: 'control.toast.severity.error', defaultMessage: 'Error' },
  toastSeverityInfo: { id: 'control.toast.severity.info', defaultMessage: 'Information' },
  apiErrorGeneric: {
    id: 'control.apiError.generic',
    defaultMessage: 'The request could not be completed. Try again.',
  },
  apiErrorBadRequest: {
    id: 'control.apiError.badRequest',
    defaultMessage: 'Check the submitted information and try again.',
  },
  apiErrorUnauthorized: {
    id: 'control.apiError.unauthorized',
    defaultMessage: 'Your session has expired. Sign in again.',
  },
  apiErrorForbidden: {
    id: 'control.apiError.forbidden',
    defaultMessage: 'You do not have permission to perform this action.',
  },
  apiErrorNotFound: {
    id: 'control.apiError.notFound',
    defaultMessage: 'The requested item could not be found.',
  },
  apiErrorConflict: {
    id: 'control.apiError.conflict',
    defaultMessage: 'This change conflicts with current tournament data. Refresh and try again.',
  },
  apiErrorUnprocessableEntity: {
    id: 'control.apiError.unprocessableEntity',
    defaultMessage: 'The submitted information could not be processed.',
  },
  apiErrorServiceUnavailable: {
    id: 'control.apiError.serviceUnavailable',
    defaultMessage: 'Service is temporarily unavailable. Try again shortly.',
  },
  apiErrorInternalServer: {
    id: 'control.apiError.internalServer',
    defaultMessage: 'An unexpected server error occurred. Try again.',
  },

  // Discipline descriptor builder
  descriptorWizardTitle: {
    id: 'control.descriptor.wizardTitle',
    defaultMessage: 'Author a discipline',
  },
  descriptorWizardSteps: { id: 'control.descriptor.wizardSteps', defaultMessage: 'Steps' },
  descriptorStepName: { id: 'control.descriptor.stepName', defaultMessage: 'Name' },
  descriptorStepAuthorship: {
    id: 'control.descriptor.stepAuthorship',
    defaultMessage: 'Authorship',
  },
  descriptorStepParticipants: {
    id: 'control.descriptor.stepParticipants',
    defaultMessage: 'Participants',
  },
  descriptorStepStatistics: {
    id: 'control.descriptor.stepStatistics',
    defaultMessage: 'Statistics & events',
  },
  descriptorStepFormats: { id: 'control.descriptor.stepFormats', defaultMessage: 'Formats' },
  descriptorStepWinCondition: {
    id: 'control.descriptor.stepWinCondition',
    defaultMessage: 'Win condition',
  },
  descriptorFieldAlias: { id: 'control.descriptor.fieldAlias', defaultMessage: 'Alias' },
  descriptorDecisionAlias: {
    id: 'control.descriptor.decisionAlias',
    defaultMessage:
      'The stable identity this discipline installs under. Lowercase words separated by hyphens; cannot be changed once installed.',
  },
  descriptorFieldVersion: { id: 'control.descriptor.fieldVersion', defaultMessage: 'Version' },
  descriptorFieldName: { id: 'control.descriptor.fieldName', defaultMessage: 'Name' },
  descriptorFieldDescription: {
    id: 'control.descriptor.fieldDescription',
    defaultMessage: 'Description',
  },
  descriptorTranslationHelp: {
    id: 'control.descriptor.translationHelp',
    defaultMessage:
      'English is required. Any other language left blank falls back to English for that reader.',
  },
  descriptorProblemAliasFormat: {
    id: 'control.descriptor.problemAliasFormat',
    defaultMessage: 'Alias must be lowercase words separated by hyphens.',
  },
  descriptorProblemVersion: {
    id: 'control.descriptor.problemVersion',
    defaultMessage: 'Version is required.',
  },
  descriptorProblemNameEnglish: {
    id: 'control.descriptor.problemNameEnglish',
    defaultMessage: 'An English name is required.',
  },
  descriptorFieldAuthor: { id: 'control.descriptor.fieldAuthor', defaultMessage: 'Author' },
  descriptorDecisionAuthor: {
    id: 'control.descriptor.decisionAuthor',
    defaultMessage:
      'Credited as this discipline’s author. Never defaulted to the installation’s own identity — publication is refused without it.',
  },
  descriptorFieldLicence: { id: 'control.descriptor.fieldLicence', defaultMessage: 'Licence' },
  descriptorDecisionLicence: {
    id: 'control.descriptor.decisionLicence',
    defaultMessage: 'The licence this discipline is published under, e.g. AGPL-3.0-only.',
  },
  descriptorFieldSourceUrl: {
    id: 'control.descriptor.fieldSourceUrl',
    defaultMessage: 'Source URL (optional)',
  },
  descriptorProblemAuthor: {
    id: 'control.descriptor.problemAuthor',
    defaultMessage: 'Author is required.',
  },
  descriptorProblemLicence: {
    id: 'control.descriptor.problemLicence',
    defaultMessage: 'Licence is required.',
  },
  descriptorFieldParticipantTypes: {
    id: 'control.descriptor.fieldParticipantTypes',
    defaultMessage: 'Participant types',
  },
  descriptorDecisionParticipantTypes: {
    id: 'control.descriptor.decisionParticipantTypes',
    defaultMessage:
      'Whether an entrant is one person or a full team. This decides what a roster is built from.',
  },
  descriptorFieldMinPlayers: {
    id: 'control.descriptor.fieldMinPlayers',
    defaultMessage: 'Minimum players',
  },
  descriptorFieldMaxPlayers: {
    id: 'control.descriptor.fieldMaxPlayers',
    defaultMessage: 'Maximum players',
  },
  descriptorDecisionRosterConstraints: {
    id: 'control.descriptor.decisionRosterConstraints',
    defaultMessage: 'How many players a roster may carry — checked at registration and check-in.',
  },
  descriptorFieldAllowMidTournamentChanges: {
    id: 'control.descriptor.fieldAllowMidTournamentChanges',
    defaultMessage: 'Allow roster changes mid-tournament',
  },
  descriptorProblemParticipantTypes: {
    id: 'control.descriptor.problemParticipantTypes',
    defaultMessage: 'Choose at least one participant type.',
  },
  descriptorProblemRosterConstraints: {
    id: 'control.descriptor.problemRosterConstraints',
    defaultMessage: 'Maximum players must be at least the minimum, and both at least 1.',
  },
  descriptorSegmentTypesHeading: {
    id: 'control.descriptor.segmentTypesHeading',
    defaultMessage: 'Segment types',
  },
  descriptorDecisionSegmentTypes: {
    id: 'control.descriptor.decisionSegmentTypes',
    defaultMessage:
      'The segments a match is divided into (halves, sets, rounds). Optional — a discipline decided in one uninterrupted match declares none.',
  },
  descriptorFieldSegmentTypeName: {
    id: 'control.descriptor.fieldSegmentTypeName',
    defaultMessage: 'Segment name',
  },
  descriptorFieldSegmentTypeLabel: {
    id: 'control.descriptor.fieldSegmentTypeLabel',
    defaultMessage: 'Segment label',
  },
  descriptorFieldSegmentTimed: {
    id: 'control.descriptor.fieldSegmentTimed',
    defaultMessage: 'Timed',
  },
  descriptorAdd: { id: 'control.descriptor.add', defaultMessage: 'Add' },
  descriptorRemove: { id: 'control.descriptor.remove', defaultMessage: 'Remove' },
  descriptorStatisticsHeading: {
    id: 'control.descriptor.statisticsHeading',
    defaultMessage: 'Statistics',
  },
  descriptorDecisionStatistics: {
    id: 'control.descriptor.decisionStatistics',
    defaultMessage:
      'What gets counted and how it folds across a competition — this is the vocabulary standings are built from. A discipline that declares nothing declares a discipline with no standings.',
  },
  descriptorFieldStatisticCode: {
    id: 'control.descriptor.fieldStatisticCode',
    defaultMessage: 'Statistic code',
  },
  descriptorFieldStatisticLabel: {
    id: 'control.descriptor.fieldStatisticLabel',
    defaultMessage: 'Statistic label',
  },
  descriptorFieldAggregation: {
    id: 'control.descriptor.fieldAggregation',
    defaultMessage: 'Aggregation mode',
  },
  descriptorEventsHeading: {
    id: 'control.descriptor.eventsHeading',
    defaultMessage: 'Event definitions',
  },
  descriptorDecisionEvents: {
    id: 'control.descriptor.decisionEvents',
    defaultMessage:
      'What can be recorded during a match. An event may award one of the statistics declared above each time it occurs.',
  },
  descriptorFieldEventCode: {
    id: 'control.descriptor.fieldEventCode',
    defaultMessage: 'Event code',
  },
  descriptorFieldEventLabel: {
    id: 'control.descriptor.fieldEventLabel',
    defaultMessage: 'Event label',
  },
  descriptorFieldEventCategory: {
    id: 'control.descriptor.fieldEventCategory',
    defaultMessage: 'Event category',
  },
  descriptorFieldEventActorRequirement: {
    id: 'control.descriptor.fieldEventActorRequirement',
    defaultMessage: 'Actor requirement',
  },
  descriptorFieldEventAwardsStatistic: {
    id: 'control.descriptor.fieldEventAwardsStatistic',
    defaultMessage: 'Awards statistic',
  },
  descriptorFieldEventAwardsDelta: {
    id: 'control.descriptor.fieldEventAwardsDelta',
    defaultMessage: 'Amount awarded',
  },
  descriptorEventAwardsNone: {
    id: 'control.descriptor.eventAwardsNone',
    defaultMessage: 'Awards nothing',
  },
  descriptorProblemNoStatistics: {
    id: 'control.descriptor.problemNoStatistics',
    defaultMessage: 'Declare at least one statistic.',
  },
  descriptorProblemEventUndeclaredStatistic: {
    id: 'control.descriptor.problemEventUndeclaredStatistic',
    defaultMessage:
      'An event awards a statistic that is no longer declared. Remove it or re-declare the statistic.',
  },
  descriptorFieldAvailableFormats: {
    id: 'control.descriptor.fieldAvailableFormats',
    defaultMessage: 'Available formats',
  },
  descriptorDecisionFormats: {
    id: 'control.descriptor.decisionFormats',
    defaultMessage:
      'Which tournament formats an organizer may run this discipline in. Only platform-supported formats can be declared.',
  },
  descriptorProblemNoFormats: {
    id: 'control.descriptor.problemNoFormats',
    defaultMessage: 'Choose at least one format.',
  },
  descriptorScoringInputsHeading: {
    id: 'control.descriptor.scoringInputsHeading',
    defaultMessage: 'Scoring inputs',
  },
  descriptorDecisionScoringInputs: {
    id: 'control.descriptor.decisionScoringInputs',
    defaultMessage:
      'Optional named inputs a match report can carry beyond recorded events — derived from events, or entered by an operator directly.',
  },
  descriptorFieldScoringInputCode: {
    id: 'control.descriptor.fieldScoringInputCode',
    defaultMessage: 'Scoring input code',
  },
  descriptorFieldScoringInputLabel: {
    id: 'control.descriptor.fieldScoringInputLabel',
    defaultMessage: 'Scoring input label',
  },
  descriptorFieldScoringInputSource: {
    id: 'control.descriptor.fieldScoringInputSource',
    defaultMessage: 'Scoring input source',
  },
  descriptorFieldWinConditionMode: {
    id: 'control.descriptor.fieldWinConditionMode',
    defaultMessage: 'Win condition shape',
  },
  descriptorDecisionWinConditionMode: {
    id: 'control.descriptor.decisionWinConditionMode',
    defaultMessage:
      'Simple: one score decides the match (football). Segmented: segments (sets, games) close first and the match is decided by segments won (tennis).',
  },
  descriptorWinConditionModeSimple: {
    id: 'control.descriptor.winConditionModeSimple',
    defaultMessage: 'Simple — one score decides the match',
  },
  descriptorWinConditionModeSegmented: {
    id: 'control.descriptor.winConditionModeSegmented',
    defaultMessage: 'Segmented — segments close first, then the match',
  },
  descriptorFieldSegmentMargin: {
    id: 'control.descriptor.fieldSegmentMargin',
    defaultMessage: 'Margin required to close a segment (optional)',
  },
  descriptorFieldSegmentName: {
    id: 'control.descriptor.fieldSegmentName',
    defaultMessage: 'Segment that closes',
  },
  descriptorFieldSegmentTarget: {
    id: 'control.descriptor.fieldSegmentTarget',
    defaultMessage: 'Units needed to close the segment',
  },
  descriptorFieldTiebreakAt: {
    id: 'control.descriptor.fieldTiebreakAt',
    defaultMessage: 'Tiebreak triggers at (optional)',
  },
  descriptorFieldTiebreakTarget: {
    id: 'control.descriptor.fieldTiebreakTarget',
    defaultMessage: 'Tiebreak target (optional)',
  },
  descriptorFieldTiebreakMargin: {
    id: 'control.descriptor.fieldTiebreakMargin',
    defaultMessage: 'Tiebreak margin (optional)',
  },
  descriptorFieldWinMatchUnitSimple: {
    id: 'control.descriptor.fieldWinMatchUnitSimple',
    defaultMessage: 'Statistic that decides the match',
  },
  descriptorFieldWinMatchUnitSegmented: {
    id: 'control.descriptor.fieldWinMatchUnitSegmented',
    defaultMessage: 'Segment counted to decide the match',
  },
  descriptorDecisionWinMatchUnit: {
    id: 'control.descriptor.decisionWinMatchUnit',
    defaultMessage:
      'What the match is decided on — a declared statistic code in simple mode, or the closed segment’s name in segmented mode.',
  },
  descriptorFieldWinMatchTarget: {
    id: 'control.descriptor.fieldWinMatchTarget',
    defaultMessage: 'Target needed to win (optional)',
  },
  descriptorDecisionWinMatchTarget: {
    id: 'control.descriptor.decisionWinMatchTarget',
    defaultMessage:
      'Leave blank for a match that closes only once regulation ends with a clear leader (a level score draws). Set a number for "first to N".',
  },
  descriptorProblemWinConditionUnit: {
    id: 'control.descriptor.problemWinConditionUnit',
    defaultMessage: 'Choose what decides the match.',
  },
  descriptorProblemSegmentName: {
    id: 'control.descriptor.problemSegmentName',
    defaultMessage: 'Choose which segment closes.',
  },
  descriptorProblemSegmentTarget: {
    id: 'control.descriptor.problemSegmentTarget',
    defaultMessage: 'Units needed to close the segment must be at least 1.',
  },
  descriptorProblemSegmentUndeclared: {
    id: 'control.descriptor.problemSegmentUndeclared',
    defaultMessage: 'The segment that closes must be one declared in the participants step.',
  },
  descriptorBack: { id: 'control.descriptor.back', defaultMessage: 'Back' },
  descriptorContinue: {
    id: 'control.descriptor.continue',
    defaultMessage: 'Continue descriptor setup',
  },
  descriptorAuthorAndInstall: {
    id: 'control.descriptor.authorAndInstall',
    defaultMessage: 'Author and install',
  },

  // Tournament profile builder
  profileWizardTitle: {
    id: 'control.profile.wizardTitle',
    defaultMessage: 'Author a tournament profile',
  },
  profileWizardSteps: { id: 'control.profile.wizardSteps', defaultMessage: 'Steps' },
  profileStepName: { id: 'control.profile.stepName', defaultMessage: 'Name' },
  profileStepAuthorship: { id: 'control.profile.stepAuthorship', defaultMessage: 'Authorship' },
  profileStepStages: { id: 'control.profile.stepStages', defaultMessage: 'Stages' },
  profileStepPoints: { id: 'control.profile.stepPoints', defaultMessage: 'Points' },
  profileFieldAlias: { id: 'control.profile.fieldAlias', defaultMessage: 'Alias' },
  profileDecisionAlias: {
    id: 'control.profile.decisionAlias',
    defaultMessage:
      'The stable identity this profile installs under. Lowercase words separated by hyphens; cannot be changed once installed.',
  },
  profileFieldVersion: { id: 'control.profile.fieldVersion', defaultMessage: 'Version' },
  profileFieldName: { id: 'control.profile.fieldName', defaultMessage: 'Name' },
  profileFieldDescription: {
    id: 'control.profile.fieldDescription',
    defaultMessage: 'Description',
  },
  profileProblemAliasFormat: {
    id: 'control.profile.problemAliasFormat',
    defaultMessage: 'Alias must be lowercase words separated by hyphens.',
  },
  profileProblemVersion: {
    id: 'control.profile.problemVersion',
    defaultMessage: 'Version is required.',
  },
  profileProblemNameEnglish: {
    id: 'control.profile.problemNameEnglish',
    defaultMessage: 'An English name is required.',
  },
  profileFieldAuthor: { id: 'control.profile.fieldAuthor', defaultMessage: 'Author' },
  profileDecisionAuthor: {
    id: 'control.profile.decisionAuthor',
    defaultMessage:
      'Credited as this profile’s author. Never defaulted to the installation’s own identity — publication is refused without it.',
  },
  profileFieldLicence: { id: 'control.profile.fieldLicence', defaultMessage: 'Licence' },
  profileFieldSourceUrl: {
    id: 'control.profile.fieldSourceUrl',
    defaultMessage: 'Source URL (optional)',
  },
  profileProblemAuthor: {
    id: 'control.profile.problemAuthor',
    defaultMessage: 'Author is required.',
  },
  profileProblemLicence: {
    id: 'control.profile.problemLicence',
    defaultMessage: 'Licence is required.',
  },
  profileFieldDiscipline: {
    id: 'control.profile.fieldDiscipline',
    defaultMessage: 'Check stage formats against',
  },
  profileDecisionDiscipline: {
    id: 'control.profile.decisionDiscipline',
    defaultMessage:
      'The installed discipline each stage’s format is checked against. The profile itself never names a discipline — it can be used with any discipline whose formats match.',
  },
  profileProblemDiscipline: {
    id: 'control.profile.problemDiscipline',
    defaultMessage: 'Choose a discipline to check stage formats against.',
  },
  profileStagesHeading: { id: 'control.profile.stagesHeading', defaultMessage: 'Stages' },
  profileDecisionStages: {
    id: 'control.profile.decisionStages',
    defaultMessage:
      'The competition’s phases, in order — a group stage feeding a knockout stage, for example. Each stage’s format must be one the chosen discipline declares.',
  },
  profileFieldStageName: { id: 'control.profile.fieldStageName', defaultMessage: 'Stage name' },
  profileFieldStageFormat: {
    id: 'control.profile.fieldStageFormat',
    defaultMessage: 'Stage format',
  },
  profileProblemNoStages: {
    id: 'control.profile.problemNoStages',
    defaultMessage: 'Declare at least one stage.',
  },
  profileProblemStageFormat: {
    id: 'control.profile.problemStageFormat',
    defaultMessage: 'Every stage’s format must be one the chosen discipline declares.',
  },
  profileFieldPointsWin: {
    id: 'control.profile.fieldPointsWin',
    defaultMessage: 'Points for a win',
  },
  profileFieldPointsDraw: {
    id: 'control.profile.fieldPointsDraw',
    defaultMessage: 'Points for a draw',
  },
  profileFieldPointsLoss: {
    id: 'control.profile.fieldPointsLoss',
    defaultMessage: 'Points for a loss',
  },
  profileProblemNegativePoints: {
    id: 'control.profile.problemNegativePoints',
    defaultMessage: 'Points cannot be negative.',
  },
  profileAdd: { id: 'control.profile.add', defaultMessage: 'Add' },
  profileRemove: { id: 'control.profile.remove', defaultMessage: 'Remove' },
  profileBack: { id: 'control.profile.back', defaultMessage: 'Back' },
  profileContinue: { id: 'control.profile.continue', defaultMessage: 'Continue profile setup' },
  profileAuthorAndInstall: {
    id: 'control.profile.authorAndInstall',
    defaultMessage: 'Author and install',
  },

  // Matches view — MatchesViewPage.tsx, shared MatchCard.tsx
  matchesViewControlTitle: { id: 'control.matchesView.title', defaultMessage: 'Matches' },
  matchesViewListHeading: {
    id: 'control.matchesView.listHeading',
    defaultMessage: 'All matches',
  },
  matchesViewCardHeading: {
    id: 'control.matchesView.cardHeading',
    defaultMessage: 'Match {match}',
  },
  matchesViewControlLoadFailed: {
    id: 'control.matchesView.loadFailed',
    defaultMessage: 'Could not load matches.',
  },
  matchesViewFilterAll: { id: 'control.matchesView.filterAll', defaultMessage: 'All' },
  matchesViewFilterLive: { id: 'control.matchesView.filterLive', defaultMessage: 'Live' },
  matchesViewFilterUpcoming: {
    id: 'control.matchesView.filterUpcoming',
    defaultMessage: 'Upcoming',
  },
  matchesViewFilterFinal: { id: 'control.matchesView.filterFinal', defaultMessage: 'Final' },
  matchesViewEmpty: {
    id: 'control.matchesView.empty',
    defaultMessage: 'No matches in this scope yet.',
  },
  matchesViewClockAriaLabel: {
    id: 'control.matchesView.clockAriaLabel',
    defaultMessage: 'Elapsed time: {time}',
  },
  matchesViewVenueAriaLabel: {
    id: 'control.matchesView.venueAriaLabel',
    defaultMessage: 'Venue: {venue}',
  },
  matchesViewLatestEventAriaLabel: {
    id: 'control.matchesView.latestEventAriaLabel',
    defaultMessage: 'Latest event: {event}',
  },
  matchesViewZoneGroupAriaLabel: {
    id: 'control.matchesView.zoneGroupAriaLabel',
    defaultMessage: 'Zone/group: {scope}',
  },
  matchesViewPositionInGroup: {
    id: 'control.matchesView.positionInGroup',
    defaultMessage: '{group} — position #{position}',
  },
  matchesViewPosition: {
    id: 'control.matchesView.position',
    defaultMessage: 'Position #{position}',
  },
  matchesViewFullTraceHeading: {
    id: 'control.matchesView.fullTraceHeading',
    defaultMessage: 'Full standings comparator trace',
  },
  matchesViewVersus: { id: 'control.matchesView.versus', defaultMessage: 'vs' },
  matchesViewResultStateLive: {
    id: 'control.matchesView.resultState.live',
    defaultMessage: 'LIVE',
  },
  matchesViewResultStateUpcoming: {
    id: 'control.matchesView.resultState.upcoming',
    defaultMessage: 'Upcoming',
  },
  matchesViewResultStateFinal: {
    id: 'control.matchesView.resultState.final',
    defaultMessage: 'FINAL',
  },
  matchesViewResultStateDisputed: {
    id: 'control.matchesView.resultState.disputed',
    defaultMessage: 'Disputed',
  },
  matchesViewResultStateWinner: {
    id: 'control.matchesView.resultState.winner',
    defaultMessage: 'Won',
  },
  matchesViewResultStateLoser: {
    id: 'control.matchesView.resultState.loser',
    defaultMessage: 'Lost',
  },
  matchesViewResultStateTbd: {
    id: 'control.matchesView.resultState.tbd',
    defaultMessage: 'To be determined',
  },
  matchesViewResultStateCancelled: {
    id: 'control.matchesView.resultState.cancelled',
    defaultMessage: 'Cancelled',
  },
  matchesViewSeriesAriaLabel: {
    id: 'control.matchesView.series.ariaLabel',
    defaultMessage: 'Best of {bestOf} series: {home} to {away}',
  },
  matchesViewSeriesPending: {
    id: 'control.matchesView.series.pending',
    defaultMessage: 'Series undecided at {home}–{away}',
  },
  matchesViewSeriesDecided: {
    id: 'control.matchesView.series.decided',
    defaultMessage: '{winner} won the series',
  },
  matchesViewSeriesAggregate: {
    id: 'control.matchesView.series.aggregate',
    defaultMessage: 'On aggregate {home}–{away}',
  },
  matchesViewSeeAll: { id: 'control.matchesView.seeAll', defaultMessage: 'See every match' },

  // Dashboard tournament card
  dashboardOpen: { id: 'control.dashboard.open', defaultMessage: 'Open tournament' },
  dashboardExport: { id: 'control.dashboard.export', defaultMessage: 'Export' },
  dashboardMoreActions: {
    id: 'control.dashboard.moreActions',
    defaultMessage: 'More actions',
  },
  dashboardResumeEditing: {
    id: 'control.dashboard.resumeEditing',
    defaultMessage: 'Resume editing',
  },

  // Live console route.
  liveConsoleSubtitle: {
    id: 'control.liveConsole.subtitle',
    defaultMessage: 'Live operations console for tournaments and matches in play.',
  },
  liveConsoleLoading: {
    id: 'control.liveConsole.loading',
    defaultMessage: 'Loading live operations…',
  },
  liveConsoleNoActiveTournaments: {
    id: 'control.liveConsole.noActiveTournaments',
    defaultMessage: 'No active tournaments in this organization.',
  },
  liveConsoleCreateTournament: {
    id: 'control.liveConsole.createTournament',
    defaultMessage: 'Create tournament',
  },
  liveConsoleViewMatches: {
    id: 'control.liveConsole.viewMatches',
    defaultMessage: 'View matches',
  },
  liveConsoleMatchReports: {
    id: 'control.liveConsole.matchReports',
    defaultMessage: 'Match reports',
  },

  // Preferences route — the personal-access-token
  // list's own loading state. Uses the shared catalogue rather than this
  // file's local `defineMessages` block: that block's ids (`preferences.*`)
  // have no locale translations recorded anywhere, only a `defaultMessage`,
  // so a new id there would not resolve in the other seven catalogues.
  preferencesTokensLoading: {
    id: 'control.preferences.tokensLoading',
    defaultMessage: 'Loading…',
  },
  preferencesTitle: { id: 'preferences.title', defaultMessage: 'Personal Preferences' },
  preferencesThemeTitle: { id: 'control.preferences.theme', defaultMessage: 'Theme' },
  preferencesThemeDark: { id: 'control.preferences.themeDark', defaultMessage: 'Dark' },
  preferencesThemeLight: { id: 'control.preferences.themeLight', defaultMessage: 'Light' },
  preferencesThemeSystem: { id: 'control.preferences.themeSystem', defaultMessage: 'System' },
  preferencesPatTitle: { id: 'preferences.patTitle', defaultMessage: 'Personal Access Tokens' },
  preferencesPatDescription: {
    id: 'preferences.patDescription',
    defaultMessage: 'Generate tokens to access the API directly. Tokens are only shown once.',
  },
  preferencesPatApiReference: {
    id: 'preferences.patApiReference',
    defaultMessage: 'Try the API with a token in the API reference',
  },
  preferencesPatScopes: { id: 'preferences.patScopes', defaultMessage: 'Token permissions' },
  preferencesPatNoScopes: {
    id: 'preferences.patNoScopes',
    defaultMessage: 'Your session has no permissions that can be granted.',
  },
  preferencesPatScopesRequired: {
    id: 'preferences.patScopesRequired',
    defaultMessage: 'Choose at least one permission to generate a token.',
  },
  preferencesPatRevocationTitle: {
    id: 'preferences.patRevocation.title',
    defaultMessage: 'Revoke {label}',
  },
  preferencesPatRevocationDescription: {
    id: 'preferences.patRevocation.description',
    defaultMessage:
      'This token has been used. Revoking it will invalidate it immediately and cannot be undone.',
  },
  preferencesPatRevocationCount: {
    id: 'preferences.patRevocation.count',
    defaultMessage: 'Tokens revoked',
  },
  preferencesPatRevoked: {
    id: 'preferences.patRevocation.revoked',
    defaultMessage: 'Token revoked.',
  },
  preferencesPatRestored: {
    id: 'preferences.patRevocation.restored',
    defaultMessage: 'Token restored.',
  },
  preferencesPatUndo: { id: 'preferences.patRevocation.undo', defaultMessage: 'Undo' },
  consequenceDialogSummary: {
    id: 'control.consequenceDialog.summary',
    defaultMessage: 'Review these changes before confirming.',
  },
  consequenceDialogSlotsDeleted: {
    id: 'control.consequenceDialog.slotsDeleted',
    defaultMessage: 'Schedule slots deleted',
  },
  consequenceDialogMatchesUnassigned: {
    id: 'control.consequenceDialog.matchesUnassigned',
    defaultMessage: 'Matches unassigned',
  },
  consequenceDialogTypeObjectName: {
    id: 'control.consequenceDialog.typeObjectName',
    defaultMessage: 'Type the exact name to confirm',
  },
  preferencesPatCreate: { id: 'preferences.createPat', defaultMessage: 'Generate Token' },
  preferencesPatLabel: { id: 'preferences.patLabel', defaultMessage: 'Token Label' },
  preferencesPatExpiresIn: { id: 'preferences.patExpiresIn', defaultMessage: 'Expires in (days)' },
  preferencesPatCreated: {
    id: 'preferences.patCreated',
    defaultMessage: 'Token created. Copy it now:',
  },
  preferencesPatRevoke: { id: 'preferences.revokePat', defaultMessage: 'Revoke' },
  preferencesPatEmpty: {
    id: 'preferences.noTokens',
    defaultMessage: 'No active personal access tokens.',
  },
  preferencesPatExpiresAt: { id: 'preferences.patExpiresAt', defaultMessage: 'Expires: {date}' },

  // Analytics route.
  analyticsSubtitle: {
    id: 'control.analytics.subtitle',
    defaultMessage: 'Performance and operational-volume metrics for the organization.',
  },
  analyticsLoading: { id: 'control.analytics.loading', defaultMessage: 'Loading analytics…' },
  analyticsTotalTournaments: {
    id: 'control.analytics.totalTournaments',
    defaultMessage: 'Total tournaments',
  },
  analyticsTournamentsBreakdown: {
    id: 'control.analytics.tournamentsBreakdown',
    defaultMessage: '{live} live · {upcoming} upcoming · {finished} finished',
  },
  analyticsFinishedTournaments: {
    id: 'control.analytics.finishedTournaments',
    defaultMessage: 'Finished tournaments',
  },
  analyticsFinishedDetail: {
    id: 'control.analytics.finishedDetail',
    defaultMessage: 'Archived and completed results',
  },
  analyticsStorageUsed: {
    id: 'control.analytics.storageUsed',
    defaultMessage: 'Storage used',
  },
  analyticsMediaFilesCount: {
    id: 'control.analytics.mediaFilesCount',
    defaultMessage: '{count} media files',
  },
  analyticsNoData: { id: 'control.analytics.noData', defaultMessage: 'No data' },
  analyticsStatusChart: {
    id: 'control.analytics.statusChart',
    defaultMessage: 'Tournament status distribution',
  },
  chartLegend: { id: 'control.chart.legend', defaultMessage: 'Legend' },
  chartShowAsChart: { id: 'control.chart.showAsChart', defaultMessage: 'Show as chart' },
  chartShowAsTable: { id: 'control.chart.showAsTable', defaultMessage: 'Show as table' },
  chartOther: { id: 'control.chart.other', defaultMessage: 'Other' },
  chartEntity: { id: 'control.chart.entity', defaultMessage: 'Entrant' },
  chartValue: { id: 'control.chart.value', defaultMessage: 'Value' },
  analyticsTournamentOverview: {
    id: 'control.analytics.tournamentOverview',
    defaultMessage: 'Tournament overview',
  },
  analyticsNoTournaments: {
    id: 'control.analytics.noTournaments',
    defaultMessage: 'No tournaments found.',
  },
  analyticsColumnTournament: {
    id: 'control.analytics.column.tournament',
    defaultMessage: 'Tournament',
  },
  analyticsColumnStatus: { id: 'control.analytics.column.status', defaultMessage: 'Status' },
  analyticsColumnProgress: {
    id: 'control.analytics.column.progress',
    defaultMessage: 'Match progress',
  },
  analyticsColumnLiveMatches: {
    id: 'control.analytics.column.liveMatches',
    defaultMessage: 'Live matches',
  },
  analyticsMatchProgress: {
    id: 'control.analytics.matchProgress',
    defaultMessage: '{resolved} / {total} matches',
  },
  analyticsStatusDraft: { id: 'control.analytics.status.draft', defaultMessage: 'Draft' },
  analyticsStatusUpcoming: { id: 'control.analytics.status.upcoming', defaultMessage: 'Upcoming' },
  analyticsStatusLive: { id: 'control.analytics.status.live', defaultMessage: 'Live' },
  analyticsStatusFinished: { id: 'control.analytics.status.finished', defaultMessage: 'Finished' },
  analyticsStatusArchived: { id: 'control.analytics.status.archived', defaultMessage: 'Archived' },
  analyticsStatusUnknown: { id: 'control.analytics.status.unknown', defaultMessage: 'Unknown' },

  // Roster role selector. `rosterRole*` replace
  // ROSTER_ROLE_LABELS, previously a plain Spanish-only lookup object
  // consumed here and by RegistrationReviewTemplate.tsx.
  rosterRolePlayer: { id: 'control.roster.rolePlayer', defaultMessage: 'Player' },
  rosterRoleSubstitute: { id: 'control.roster.roleSubstitute', defaultMessage: 'Substitute' },
  rosterRoleCoach: { id: 'control.roster.roleCoach', defaultMessage: 'Coach' },
  rosterRoleStaff: { id: 'control.roster.roleStaff', defaultMessage: 'Staff' },
  rosterNoMembersYet: {
    id: 'control.roster.noMembersYet',
    defaultMessage: 'No members on this team yet.',
  },
  rosterRoleFieldLabel: {
    id: 'control.roster.roleFieldLabel',
    defaultMessage: 'Role for {name}',
  },
  tournamentCompletion: {
    id: 'control.tournament.completion',
    defaultMessage: 'Tournament completion',
  },
  tournamentCompletionStage: {
    id: 'control.tournament.completionStage',
    defaultMessage: 'Stage {stageNumber}',
  },
  tournamentCompletionValue: {
    id: 'control.tournament.completionValue',
    defaultMessage: '{resolved, number} of {total, number}',
  },

  // DisciplineSummary (ui/organisms/discipline-summary.tsx) —
  // translates a DisciplineDescriptor's segments/rules/events to plain
  // language, in place of raw JSON.
  disciplineSummarySegmentsHeading: {
    id: 'control.disciplineSummary.segmentsHeading',
    defaultMessage: 'Segments',
  },
  disciplineSummaryNoSegments: {
    id: 'control.disciplineSummary.noSegments',
    defaultMessage: 'This discipline declares no segments.',
  },
  disciplineSummarySegmentTimed: {
    id: 'control.disciplineSummary.segmentTimed',
    defaultMessage: '{name} runs a clock. Default duration: {duration}.',
  },
  disciplineSummarySegmentUntimed: {
    id: 'control.disciplineSummary.segmentUntimed',
    defaultMessage: '{name} has no clock.',
  },
  disciplineSummaryRulesHeading: {
    id: 'control.disciplineSummary.rulesHeading',
    defaultMessage: 'Rules',
  },
  disciplineSummaryNoRules: {
    id: 'control.disciplineSummary.noRules',
    defaultMessage: 'This discipline declares no configurable rules.',
  },
  disciplineSummaryRuleCurrentValue: {
    id: 'control.disciplineSummary.ruleCurrentValue',
    defaultMessage: 'Current value: {value}',
  },
  disciplineSummarySegmentsFieldValue: {
    id: 'control.disciplineSummary.segmentsFieldValue',
    defaultMessage:
      '{count, plural, one {# regulation segment} other {# regulation segments}} ({overtime, select, true {with overtime} other {without overtime}})',
  },
  booleanYes: {
    id: 'control.booleanYes',
    defaultMessage: 'Yes',
  },
  booleanNo: {
    id: 'control.booleanNo',
    defaultMessage: 'No',
  },
  disciplineSummaryPermissionInherited: {
    id: 'control.disciplineSummary.permissionInherited',
    defaultMessage: "Uses the discipline's default unless the tournament replaces it.",
  },
  disciplineSummaryPermissionReplaced: {
    id: 'control.disciplineSummary.permissionReplaced',
    defaultMessage: 'Can be replaced with a tournament-specific value.',
  },
  disciplineSummaryPermissionMerged: {
    id: 'control.disciplineSummary.permissionMerged',
    defaultMessage: "Can be extended with the tournament's own values, on top of the discipline's.",
  },
  disciplineSummaryPermissionForbidden: {
    id: 'control.disciplineSummary.permissionForbidden',
    defaultMessage: 'Cannot be changed per tournament.',
  },
  disciplineSummaryEventsHeading: {
    id: 'control.disciplineSummary.eventsHeading',
    defaultMessage: 'Events',
  },
  disciplineSummaryNoEvents: {
    id: 'control.disciplineSummary.noEvents',
    defaultMessage: 'This discipline declares no events.',
  },
  disciplineSummaryEventAffectsResult: {
    id: 'control.disciplineSummary.eventAffectsResult',
    defaultMessage: 'Changes the result',
  },
  disciplineSummaryEventActorSide: {
    id: 'control.disciplineSummary.eventActorSide',
    defaultMessage: 'Applies to the team.',
  },
  disciplineSummaryEventActorPerson: {
    id: 'control.disciplineSummary.eventActorPerson',
    defaultMessage: 'Applies to a player.',
  },
  disciplineSummaryEventActorPersonOrStaff: {
    id: 'control.disciplineSummary.eventActorPersonOrStaff',
    defaultMessage: 'Applies to a player or staff member.',
  },
  disciplineSummaryEventActorNone: {
    id: 'control.disciplineSummary.eventActorNone',
    defaultMessage: 'Does not apply to a specific team member.',
  },
  disciplineSummaryRawJsonToggleShow: {
    id: 'control.disciplineSummary.rawJsonToggleShow',
    defaultMessage: 'Show raw JSON',
  },
  disciplineSummaryRawJsonToggleHide: {
    id: 'control.disciplineSummary.rawJsonToggleHide',
    defaultMessage: 'Hide raw JSON',
  },
  // TournamentSummary (ui/organisms/tournament-summary.tsx) —
  // the tournament-level facts block composed above DisciplineSummary.
  tournamentSummaryFactsHeading: {
    id: 'control.tournamentSummary.factsHeading',
    defaultMessage: '{name}',
  },
  tournamentSummaryStagesHeading: {
    id: 'control.tournamentSummary.stagesHeading',
    defaultMessage: 'Stages',
  },
  tournamentSummaryStageLine: {
    id: 'control.tournamentSummary.stageLine',
    defaultMessage: '{name}: {format}',
  },
  tournamentSummaryPublicRegistrationOpen: {
    id: 'control.tournamentSummary.publicRegistrationOpen',
    defaultMessage: 'Public registration is open.',
  },
  tournamentSummaryPublicRegistrationClosed: {
    id: 'control.tournamentSummary.publicRegistrationClosed',
    defaultMessage: 'Public registration is closed; entrants are added by the organizer.',
  },
  tournamentSummaryCheckInRequired: {
    id: 'control.tournamentSummary.checkInRequired',
    defaultMessage: 'Check-in is required.',
  },
  tournamentSummaryCheckInNotRequired: {
    id: 'control.tournamentSummary.checkInNotRequired',
    defaultMessage: 'Check-in is not required.',
  },
  tournamentSummaryCheckInClosesAt: {
    id: 'control.tournamentSummary.checkInClosesAt',
    defaultMessage: 'Check-in closes at {closesAt}.',
  },
  tournamentSummaryRegion: {
    id: 'control.tournamentSummary.region',
    defaultMessage: 'Region: {region}',
  },
  tournamentSummaryCapacity: {
    id: 'control.tournamentSummary.capacity',
    defaultMessage: 'Capacity: {capacity} entrants',
  },
  disciplineDocumentLoading: {
    id: 'control.disciplineDocument.loading',
    defaultMessage: 'Loading discipline…',
  },
  disciplineDocumentLoadFailed: {
    id: 'control.disciplineDocument.loadFailed',
    defaultMessage: 'Could not load this discipline.',
  },
  platformViewDiscipline: {
    id: 'control.platform.viewDiscipline',
    defaultMessage: 'View',
  },

  // Invitation acceptance (AcceptInvitationForm.tsx / accept.astro)
  invitationRequiresJavascript: {
    id: 'invitation.requiresJavascript',
    defaultMessage:
      'Accepting an invitation requires JavaScript. Turn it on and open the link again.',
  },
  invitationMissingToken: {
    id: 'invitation.missingToken',
    defaultMessage: 'The invitation token was not found in the link.',
  },
  invitationPasswordTooShort: {
    id: 'invitation.passwordTooShort',
    defaultMessage: 'The password must be at least 8 characters.',
  },
  invitationPasswordMismatch: {
    id: 'invitation.passwordMismatch',
    defaultMessage: 'Passwords do not match.',
  },
  invitationAcceptFailed: {
    id: 'invitation.acceptFailed',
    defaultMessage: 'Failed to accept the invitation ({status}).',
  },
  invitationUnexpectedError: {
    id: 'invitation.unexpectedError',
    defaultMessage: 'Unexpected error accepting the invitation.',
  },
  invitationTitle: { id: 'invitation.title', defaultMessage: 'Accept invitation' },
  invitationSubtitle: {
    id: 'invitation.subtitle',
    defaultMessage: 'Choose a password to join your organization on CopaLibre',
  },
  invitationSuccessHeading: {
    id: 'invitation.successHeading',
    defaultMessage: 'Account set up!',
  },
  invitationSuccessBody: {
    id: 'invitation.successBody',
    defaultMessage: 'Redirecting to the control console…',
  },
  invitationNameLabel: {
    id: 'invitation.nameLabel',
    defaultMessage: 'Full name (optional)',
  },
  invitationNamePlaceholder: {
    id: 'invitation.namePlaceholder',
    defaultMessage: 'E.g. Ana Pérez',
  },
  invitationPasswordLabel: {
    id: 'invitation.passwordLabel',
    defaultMessage: 'Password (minimum 8 characters)',
  },
  invitationConfirmPasswordLabel: {
    id: 'invitation.confirmPasswordLabel',
    defaultMessage: 'Confirm password',
  },
  invitationSubmitLoading: {
    id: 'invitation.submitLoading',
    defaultMessage: 'Setting up account…',
  },
  invitationSubmit: { id: 'invitation.submit', defaultMessage: 'Accept and start' },

  // Broadcaster Studio
  broadcasterStudioTitle: { id: 'broadcasterStudio.title', defaultMessage: 'Broadcaster Studio' },
  broadcasterStudioIntro: {
    id: 'broadcasterStudio.intro',
    defaultMessage:
      'Generate a streaming-ready overlay link for OBS Studio or any other browser-source capable software — no administrator required.',
  },
  broadcasterStudioLoading: {
    id: 'broadcasterStudio.loading',
    defaultMessage: 'Generating your streaming link…',
  },
  broadcasterStudioLoadError: {
    id: 'broadcasterStudio.loadError',
    defaultMessage: 'Could not generate a streaming link. Try reloading this page.',
  },
  broadcasterStudioModeLabel: {
    id: 'broadcasterStudio.modeLabel',
    defaultMessage: 'Overlay mode',
  },
  broadcasterStudioModeLower: {
    id: 'broadcasterStudio.modeLower',
    defaultMessage: 'Lower third (over your camera)',
  },
  broadcasterStudioModeFull: {
    id: 'broadcasterStudio.modeFull',
    defaultMessage: 'Full screen (no camera needed)',
  },
  broadcasterStudioChromaLabel: {
    id: 'broadcasterStudio.chromaLabel',
    defaultMessage: 'Preview background',
  },
  broadcasterStudioChromaTransparent: {
    id: 'broadcasterStudio.chromaTransparent',
    defaultMessage: 'Transparent',
  },
  broadcasterStudioChromaGreen: {
    id: 'broadcasterStudio.chromaGreen',
    defaultMessage: 'Green screen',
  },
  broadcasterStudioChromaMagenta: {
    id: 'broadcasterStudio.chromaMagenta',
    defaultMessage: 'Magenta screen',
  },
  broadcasterStudioChromaDark: {
    id: 'broadcasterStudio.chromaDark',
    defaultMessage: 'Dark stadium',
  },
  broadcasterStudioUrlLabel: {
    id: 'broadcasterStudio.urlLabel',
    defaultMessage: 'OBS Browser Source URL',
  },
  broadcasterStudioCopyButton: {
    id: 'broadcasterStudio.copyButton',
    defaultMessage: 'Copy OBS Browser Source URL',
  },
  broadcasterStudioCopySuccess: {
    id: 'broadcasterStudio.copySuccess',
    defaultMessage: 'URL copied to clipboard',
  },
  broadcasterStudioCopyFailure: {
    id: 'broadcasterStudio.copyFailure',
    defaultMessage: 'Could not copy — copy the URL manually',
  },
  broadcasterStudioResolutionHeading: {
    id: 'broadcasterStudio.resolutionHeading',
    defaultMessage: 'Recommended OBS Browser Source settings',
  },
  broadcasterStudioPreviewLabel: {
    id: 'broadcasterStudio.previewLabel',
    defaultMessage: 'Live preview',
  },
  platformTabOverview: {
    id: 'control.platform.tab.overview',
    defaultMessage: 'Overview',
  },
  platformTabDiagnostics: {
    id: 'control.platform.tab.diagnostics',
    defaultMessage: 'System Diagnostics',
  },
  platformDiagnosticsHeading: {
    id: 'control.platform.diagnostics.heading',
    defaultMessage: 'System Health & Diagnostics',
  },
  platformDiagnosticsDescription: {
    id: 'control.platform.diagnostics.description',
    defaultMessage: 'Live telemetry, process health, and dead-letter queue remediation.',
  },
  platformDiagnosticsRefresh: {
    id: 'control.platform.diagnostics.refresh',
    defaultMessage: 'Refresh',
  },
  platformDiagnosticsAutoPoll: {
    id: 'control.platform.diagnostics.autoPoll',
    defaultMessage: 'Auto-refresh (30s)',
  },
  platformDiagnosticsStatus: {
    id: 'control.platform.diagnostics.status',
    defaultMessage: 'System status',
  },
  platformDiagnosticsHealthy: {
    id: 'control.platform.diagnostics.status.healthy',
    defaultMessage: 'Healthy',
  },
  platformDiagnosticsDegraded: {
    id: 'control.platform.diagnostics.status.degraded',
    defaultMessage: 'Degraded',
  },
  platformDiagnosticsCritical: {
    id: 'control.platform.diagnostics.status.critical',
    defaultMessage: 'Critical',
  },
  platformDiagnosticsDatabase: {
    id: 'control.platform.diagnostics.database',
    defaultMessage: 'Database',
  },
  platformDiagnosticsDbConnected: {
    id: 'control.platform.diagnostics.db.connected',
    defaultMessage: 'Connected',
  },
  platformDiagnosticsDbDisconnected: {
    id: 'control.platform.diagnostics.db.disconnected',
    defaultMessage: 'Disconnected',
  },
  platformDiagnosticsDbLatency: {
    id: 'control.platform.diagnostics.db.latency',
    defaultMessage: '{ms} ms probe',
  },
  platformDiagnosticsDbPool: {
    id: 'control.platform.diagnostics.db.pool',
    defaultMessage: 'Pool: {active} active, {idle} idle, {waiting} waiting',
  },
  platformDiagnosticsStorage: {
    id: 'control.platform.diagnostics.storage',
    defaultMessage: 'Object Storage',
  },
  platformDiagnosticsStorageConnected: {
    id: 'control.platform.diagnostics.storage.connected',
    defaultMessage: 'Connected ({profile})',
  },
  platformDiagnosticsStorageDisconnected: {
    id: 'control.platform.diagnostics.storage.disconnected',
    defaultMessage: 'Disconnected ({profile})',
  },
  platformDiagnosticsStorageObjects: {
    id: 'control.platform.diagnostics.storage.objects',
    defaultMessage: '{count} objects',
  },
  platformDiagnosticsStorageBytes: {
    id: 'control.platform.diagnostics.storage.bytes',
    defaultMessage: '{bytes} stored',
  },
  platformDiagnosticsOutbox: {
    id: 'control.platform.diagnostics.outbox',
    defaultMessage: 'Transactional Outbox',
  },
  platformDiagnosticsOutboxPending: {
    id: 'control.platform.diagnostics.outbox.pending',
    defaultMessage: 'Pending: {count}',
  },
  platformDiagnosticsOutboxProcessed: {
    id: 'control.platform.diagnostics.outbox.processed',
    defaultMessage: 'Processed 24h: {count}',
  },
  platformDiagnosticsOutboxFailed: {
    id: 'control.platform.diagnostics.outbox.failed',
    defaultMessage: 'Dead letters: {count}',
  },
  platformDiagnosticsRealtime: {
    id: 'control.platform.diagnostics.realtime',
    defaultMessage: 'Realtime Streams',
  },
  platformDiagnosticsRealtimeActive: {
    id: 'control.platform.diagnostics.realtime.active',
    defaultMessage: '{count} subscribers',
  },
  platformDiagnosticsRealtimeBreakdown: {
    id: 'control.platform.diagnostics.realtime.breakdown',
    defaultMessage: '{kiosks} kiosks, {overlays} overlays, {spectators} public, {control} control',
  },
  platformDiagnosticsRealtimeReplicas: {
    id: 'control.platform.diagnostics.realtime.replicas',
    defaultMessage: '{active} reporting replicas ({stale} stale)',
  },
  platformDiagnosticsRealtimeUnavailable: {
    id: 'control.platform.diagnostics.realtime.unavailable',
    defaultMessage: 'No reporting replicas',
  },
  platformDiagnosticsFailuresHeading: {
    id: 'control.platform.diagnostics.failures.heading',
    defaultMessage: 'Dead-Lettered Outbox Events',
  },
  platformDiagnosticsFailuresDescription: {
    id: 'control.platform.diagnostics.failures.description',
    defaultMessage:
      'Events that exhausted retry attempts. Select events to re-enqueue for delivery.',
  },
  platformDiagnosticsNoFailures: {
    id: 'control.platform.diagnostics.failures.empty',
    defaultMessage: 'No dead-lettered events in the outbox queue.',
  },
  platformDiagnosticsRetrySelected: {
    id: 'control.platform.diagnostics.retry.selected',
    defaultMessage: 'Retry selected events',
  },
  platformDiagnosticsRetryModalTitle: {
    id: 'control.platform.diagnostics.retryModal.title',
    defaultMessage: 'Retry dead-lettered events',
  },
  platformDiagnosticsRetryModalDescription: {
    id: 'control.platform.diagnostics.retryModal.description',
    defaultMessage:
      'Re-enqueuing {count, plural, one {1 dead letter} other {# dead letters}} will reset their attempt counter to 0 and make them immediately eligible for outbox relay. An audit ledger record will be written atomically.',
  },
  platformDiagnosticsRetryConfirm: {
    id: 'control.platform.diagnostics.retryModal.confirm',
    defaultMessage: 'Confirm re-enqueue',
  },
  platformDiagnosticsRetryCancel: {
    id: 'control.platform.diagnostics.retryModal.cancel',
    defaultMessage: 'Cancel',
  },
  platformDiagnosticsRetrySuccess: {
    id: 'control.platform.diagnostics.retry.success',
    defaultMessage:
      'Re-enqueued {count, plural, one {1 event} other {# events}} ({skipped} skipped).',
  },
  platformDiagnosticsRetryModalClose: {
    id: 'control.platform.diagnostics.retryModal.close',
    defaultMessage: 'Close retry dialog',
  },
  platformDiagnosticsColEventId: {
    id: 'control.platform.diagnostics.col.eventId',
    defaultMessage: 'Event ID',
  },
  platformDiagnosticsColEventType: {
    id: 'control.platform.diagnostics.col.eventType',
    defaultMessage: 'Type',
  },
  platformDiagnosticsColAttempts: {
    id: 'control.platform.diagnostics.col.attempts',
    defaultMessage: 'Attempts',
  },
  platformDiagnosticsColError: {
    id: 'control.platform.diagnostics.col.error',
    defaultMessage: 'Error message',
  },
  platformDiagnosticsColFailedAt: {
    id: 'control.platform.diagnostics.col.failedAt',
    defaultMessage: 'Dead-lettered at',
  },
  platformDiagnosticsSelectEvent: {
    id: 'control.platform.diagnostics.selectEvent',
    defaultMessage: 'Select event {id}',
  },
  platformDiagnosticsSelectAllEvents: {
    id: 'control.platform.diagnostics.selectAllEvents',
    defaultMessage: 'Select all dead-lettered events',
  },
  platformDiagnosticsUptime: {
    id: 'control.platform.diagnostics.uptime',
    defaultMessage: 'Uptime: {hours}h {minutes}m',
  },
  platformDiagnosticsVersion: {
    id: 'control.platform.diagnostics.version',
    defaultMessage: 'Version {version}',
  },
  platformDiagnosticsLoading: {
    id: 'control.platform.diagnostics.loading',
    defaultMessage: 'Loading platform diagnostics…',
  },
  settingsMinimumRestLabel: {
    id: 'control.settings.minimumRestLabel',
    defaultMessage: 'Minimum rest between matches (minutes)',
  },
  settingsMinimumRestHelp: {
    id: 'control.settings.minimumRestHelp',
    defaultMessage:
      "Checked whenever this tournament's matches are scheduled: an entrant's next match must start at least this long after their previous one ends. Leave it empty for no rule. Changing it moves no match.",
  },
  tournamentSummaryMinimumRest: {
    id: 'control.tournamentSummary.minimumRest',
    defaultMessage: "Minimum rest between an entrant's matches: {minutes} minutes",
  },
  scheduleBuilderWithdraw: {
    id: 'control.scheduleBuilder.withdraw',
    defaultMessage: 'Withdraw from slot',
  },
  scheduleBuilderKeepPlacement: {
    id: 'control.scheduleBuilder.keepPlacement',
    defaultMessage: 'Keep in slot',
  },
  scheduleBuilderWithdrawn: {
    id: 'control.scheduleBuilder.withdrawn',
    defaultMessage: 'Withdrawn — it will have no scheduled time once published',
  },
  scheduleBuilderFreedSlotsHeading: {
    id: 'control.scheduleBuilder.freedSlotsHeading',
    defaultMessage: 'Slots this batch frees',
  },
  scheduleBuilderLiveLocked: {
    id: 'control.scheduleBuilder.liveLocked',
    defaultMessage: 'In progress — it cannot be moved or withdrawn while it is played',
  },
  scheduleBuilderConcludedLocked: {
    id: 'control.scheduleBuilder.concludedLocked',
    defaultMessage: 'Played — its schedule is a record; use the correction workflow',
  },
  reasonPromptTitle: {
    id: 'control.reasonPrompt.title',
    defaultMessage: 'Why are these published matches changing?',
  },
  reasonPromptDescription: {
    id: 'control.reasonPrompt.description',
    defaultMessage:
      'Entrants and spectators already saw these times. Give one reason for the batch, or mark a match as an exception with its own reason.',
  },
  reasonPromptBatchLabel: {
    id: 'control.reasonPrompt.batchLabel',
    defaultMessage: 'Reason for this batch',
  },
  reasonPromptPlaceholder: {
    id: 'control.reasonPrompt.placeholder',
    defaultMessage: 'Pick a reason or type one',
  },
  reasonPromptExceptionToggle: {
    id: 'control.reasonPrompt.exceptionToggle',
    defaultMessage: 'Different reason',
  },
  reasonPromptExceptionLabel: {
    id: 'control.reasonPrompt.exceptionLabel',
    defaultMessage: 'Reason for {match}',
  },
  reasonPromptSelectRow: {
    id: 'control.reasonPrompt.selectRow',
    defaultMessage: 'Select {match}',
  },
  reasonPromptMarkSelected: {
    id: 'control.reasonPrompt.markSelected',
    defaultMessage: 'Mark selected as exception',
  },
  reasonPromptSharedLabel: {
    id: 'control.reasonPrompt.sharedLabel',
    defaultMessage:
      'Reason for the {count, plural, one {selected match} other {# selected matches}}',
  },
  reasonPromptSummary: {
    id: 'control.reasonPrompt.summary',
    defaultMessage:
      '{total, plural, one {# match} other {# matches}} · {batch} with batch reason · {exceptions, plural, one {# exception} other {# exceptions}}',
  },
  reasonPromptUncovered: {
    id: 'control.reasonPrompt.uncovered',
    defaultMessage:
      '{count, plural, one {# match still needs a reason} other {# matches still need a reason}}',
  },
  reasonPromptKeyboardHint: {
    id: 'control.reasonPrompt.keyboardHint',
    defaultMessage:
      '↑/↓ move between matches · Space selects · E marks an exception · Enter publishes · Esc closes',
  },
  reasonPromptChange: {
    id: 'control.reasonPrompt.change',
    defaultMessage: '{from} → {to}',
  },
  reasonPromptWithdrawnChange: {
    id: 'control.reasonPrompt.withdrawnChange',
    defaultMessage: '{from} → withdrawn',
  },
  reasonPromptPublish: {
    id: 'control.reasonPrompt.publish',
    defaultMessage: 'Publish changes',
  },
  reasonPromptCancel: {
    id: 'control.reasonPrompt.cancel',
    defaultMessage: 'Back to the builder',
  },
  reasonPromptClose: {
    id: 'control.reasonPrompt.close',
    defaultMessage: 'Close',
  },
  reasonPromptPresetsGroup: {
    id: 'control.reasonPrompt.presetsGroup',
    defaultMessage: 'Common reasons',
  },
  reasonPromptRecentGroup: {
    id: 'control.reasonPrompt.recentGroup',
    defaultMessage: 'Recently used',
  },
  reasonPromptExceptionBadge: {
    id: 'control.reasonPrompt.exceptionBadge',
    defaultMessage: 'Exception',
  },
  scheduleReasonVenueUnavailable: {
    id: 'control.scheduleReason.venueUnavailable',
    defaultMessage: 'Venue unavailable',
  },
  scheduleReasonWeather: {
    id: 'control.scheduleReason.weather',
    defaultMessage: 'Weather',
  },
  scheduleReasonEntrantRequest: {
    id: 'control.scheduleReason.entrantRequest',
    defaultMessage: 'Requested by an entrant',
  },
  scheduleReasonOfficialsUnavailable: {
    id: 'control.scheduleReason.officialsUnavailable',
    defaultMessage: 'Officials unavailable',
  },
  scheduleReasonPriorMatchOverran: {
    id: 'control.scheduleReason.priorMatchOverran',
    defaultMessage: 'A previous match ran long',
  },
  scheduleReasonBroadcast: {
    id: 'control.scheduleReason.broadcast',
    defaultMessage: 'Broadcast schedule',
  },
  scheduleReasonDataCorrection: {
    id: 'control.scheduleReason.dataCorrection',
    defaultMessage: 'Correcting a mistake',
  },
  scheduleReasonOther: {
    id: 'control.scheduleReason.other',
    defaultMessage: 'Other',
  },
  seedingAheadTitle: {
    id: 'control.seeding.ahead.title',
    defaultMessage: 'Generate ahead',
  },
  seedingAheadDescription: {
    id: 'control.seeding.ahead.description',
    defaultMessage:
      'A reviewed promotion plan routes qualifiers to this stage. Generate its bracket now with qualifier positions; entrants are confirmed once the prior stage completes.',
  },
  seedingAheadGenerate: {
    id: 'control.seeding.ahead.generate',
    defaultMessage: 'Generate ahead',
  },
  seedingAheadGenerated: {
    id: 'control.seeding.ahead.generated',
    defaultMessage: 'Generated ahead. Confirm the qualification once the prior stage completes.',
  },
  seedingAheadPreview: {
    id: 'control.seeding.ahead.preview',
    defaultMessage: 'Bracket preview',
  },
  seedingAheadConfirmLink: {
    id: 'control.seeding.ahead.confirmLink',
    defaultMessage: 'Confirm qualification',
  },
  qualificationTitle: {
    id: 'control.qualification.title',
    defaultMessage: 'Qualification',
  },
  qualificationLoading: {
    id: 'control.qualification.loading',
    defaultMessage: 'Loading qualification…',
  },
  qualificationLoadFailed: {
    id: 'control.qualification.loadFailed',
    defaultMessage: 'Could not load the qualification.',
  },
  qualificationEmpty: {
    id: 'control.qualification.empty',
    defaultMessage: 'No promotion plan routes qualifiers to this stage.',
  },
  qualificationIncomplete: {
    id: 'control.qualification.incomplete',
    defaultMessage:
      '{count, plural, one {# match of the prior stage is} other {# matches of the prior stage are}} still unresolved. Entrants can be confirmed once it completes.',
  },
  qualificationNotStarted: {
    id: 'control.qualification.notStarted',
    defaultMessage:
      'The prior stage has no matches yet. Entrants can be confirmed once it completes.',
  },
  qualificationTie: {
    id: 'control.qualification.tie',
    defaultMessage:
      '{entrants} are tied at the cut line{group, select, none {} other { of {group}}} for {positions}. Resolve the tie before confirming.',
  },
  qualificationStale: {
    id: 'control.qualification.stale',
    defaultMessage: 'A result changed after the confirmation. Re-confirm needed.',
  },
  qualificationConfirmed: {
    id: 'control.qualification.confirmed',
    defaultMessage: 'Qualification confirmed. Every qualifier side shows its entrant.',
  },
  qualificationReady: {
    id: 'control.qualification.ready',
    defaultMessage: 'Review each position, then confirm. Every side is filled in one step.',
  },
  qualificationPositionColumn: {
    id: 'control.qualification.positionColumn',
    defaultMessage: 'Position',
  },
  qualificationZoneColumn: {
    id: 'control.qualification.zoneColumn',
    defaultMessage: 'Zone',
  },
  qualificationEntrantColumn: {
    id: 'control.qualification.entrantColumn',
    defaultMessage: 'Entrant',
  },
  qualificationConfirmedColumn: {
    id: 'control.qualification.confirmedColumn',
    defaultMessage: 'Confirmed',
  },
  qualificationConfirm: {
    id: 'control.qualification.confirm',
    defaultMessage: 'Confirm qualification',
  },
  qualificationReconfirm: {
    id: 'control.qualification.reconfirm',
    defaultMessage: 'Re-confirm qualification',
  },
  qualificationConfirmSucceeded: {
    id: 'control.qualification.confirmSucceeded',
    defaultMessage:
      'Qualification confirmed: {count, plural, one {# side} other {# sides}} filled.',
  },
  qualificationPreviewMoved: {
    id: 'control.qualification.previewMoved',
    defaultMessage: 'The standings changed since this preview. Review it again before confirming.',
  },
  qualificationSeedingLink: {
    id: 'control.qualification.seedingLink',
    defaultMessage: 'Back to seeding',
  },
  promotionPlanRequiresRebuild: {
    id: 'control.promotion.planRequiresRebuild',
    defaultMessage:
      'Stage {stage} was generated ahead from this plan. Generate it again so its positions match before confirming.',
  },
  scheduleBuilderArisenHeading: {
    id: 'control.scheduleBuilder.arisenHeading',
    defaultMessage: 'Conflicts that arose after publication',
  },
  scheduleBuilderArisenDescription: {
    id: 'control.scheduleBuilder.arisenDescription',
    defaultMessage:
      'Each placement was valid when published, and nothing was moved. Move a match, preview and publish to resolve a conflict.',
  },
  scheduleBuilderConflictRest: {
    id: 'control.scheduleBuilder.conflictRest',
    defaultMessage: '{entrant} lacks the required rest between {match} and {other}',
  },
  scheduleBuilderConflictVenue: {
    id: 'control.scheduleBuilder.conflictVenue',
    defaultMessage: 'The venue is over capacity for {match} and {other}',
  },
  scheduleBuilderConflictOfficial: {
    id: 'control.scheduleBuilder.conflictOfficial',
    defaultMessage: 'An official is booked for both {match} and {other}',
  },
  scheduleBuilderOtherMatch: {
    id: 'control.scheduleBuilder.otherMatch',
    defaultMessage: 'a match outside this stage',
  },
  scheduleBuilderConflictFinalized: {
    id: 'control.scheduleBuilder.conflictFinalized',
    defaultMessage: '{match} is finalized: its schedule is a record and can no longer change',
  },
  scheduleBuilderConflictInProgress: {
    id: 'control.scheduleBuilder.conflictInProgress',
    defaultMessage: '{match} is being played: it cannot be moved or withdrawn now',
  },
  scheduleBuilderPublishRefused: {
    id: 'control.scheduleBuilder.publishRefused',
    defaultMessage: 'The schedule was not published: it now has conflicts, listed below.',
  },
  copyIdButton: { id: 'control.copyId.button', defaultMessage: 'Copy ID' },
  copyIdSuccess: { id: 'control.copyId.success', defaultMessage: 'ID copied' },
  copyIdFailure: { id: 'control.copyId.failure', defaultMessage: 'Could not copy ID' },
  infoAbout: { id: 'control.info.about', defaultMessage: 'About {subject}' },
  auditCopyEntityId: { id: 'control.auditTrail.copyEntityId', defaultMessage: 'Copy record ID' },
  auditCopyActorId: { id: 'control.auditTrail.copyActorId', defaultMessage: 'Copy actor ID' },
  rolesDescription: {
    id: 'control.roles.description',
    defaultMessage: 'Choose who can operate this organization and what each role can do.',
  },
  rolesKpiLabel: { id: 'control.roles.kpiLabel', defaultMessage: 'Operators summary' },
  rolesKpiOperators: { id: 'control.roles.kpiOperators', defaultMessage: 'Operators' },
  rolesSearchLabel: { id: 'control.roles.searchLabel', defaultMessage: 'Search operators' },
  rolesSearchPlaceholder: {
    id: 'control.roles.searchPlaceholder',
    defaultMessage: 'Email address',
  },
  rolesFiltersLabel: { id: 'control.roles.filtersLabel', defaultMessage: 'Filter by role' },
  rolesFilterAll: { id: 'control.roles.filterAll', defaultMessage: 'All' },
  rolesResultCount: {
    id: 'control.roles.resultCount',
    defaultMessage: '{count, plural, one {# operator} other {# operators}}',
  },
  rolesNoMatches: {
    id: 'control.roles.noMatches',
    defaultMessage: 'No operators match this filter.',
  },
  rolesScopeOrganization: {
    id: 'control.roles.scopeOrganization',
    defaultMessage: 'Whole organization',
  },
  rolesScopeClub: { id: 'control.roles.scopeClub', defaultMessage: 'Club: {name}' },
  rolesScopeTournament: {
    id: 'control.roles.scopeTournament',
    defaultMessage: 'Tournament: {name}',
  },
  auditTrailKpiLabel: { id: 'control.auditTrail.kpiLabel', defaultMessage: 'Audit trail summary' },
  auditTrailKpiEvents: { id: 'control.auditTrail.kpiEvents', defaultMessage: 'Events' },
  auditTrailKpiApplied: {
    id: 'control.auditTrail.kpiApplied',
    defaultMessage: 'Applied on this page',
  },
  auditTrailKpiRefused: {
    id: 'control.auditTrail.kpiRefused',
    defaultMessage: 'Refused on this page',
  },
  auditTrailFiltersLabel: {
    id: 'control.auditTrail.filtersLabel',
    defaultMessage: 'Filter by result',
  },
  auditTrailFilterAll: { id: 'control.auditTrail.filterAll', defaultMessage: 'All' },
  auditTrailResultCount: {
    id: 'control.auditTrail.resultCount',
    defaultMessage: '{count, plural, one {# event on this page} other {# events on this page}}',
  },
  analyticsKpiLabel: { id: 'control.analytics.kpiLabel', defaultMessage: 'Tournament summary' },
  analyticsInProgress: { id: 'control.analytics.inProgress', defaultMessage: 'In progress' },
  analyticsOperationsTitle: {
    id: 'control.analytics.operationsTitle',
    defaultMessage: 'Match progress',
  },
  analyticsMatchesResolvedRatio: {
    id: 'control.analytics.matchesResolvedRatio',
    defaultMessage: 'Matches resolved',
  },
  analyticsTournamentsFinishedRatio: {
    id: 'control.analytics.tournamentsFinishedRatio',
    defaultMessage: 'Tournaments finished',
  },
  analyticsRatioOf: { id: 'control.analytics.ratioOf', defaultMessage: '{value} / {total}' },
  analyticsColumnAction: { id: 'control.analytics.column.action', defaultMessage: 'Open' },
  analyticsOpenTournament: {
    id: 'control.analytics.openTournament',
    defaultMessage: 'Open {name}',
  },
  analyticsPaginationLabel: {
    id: 'control.analytics.paginationLabel',
    defaultMessage: 'Tournaments pages',
  },
  analyticsExportCsv: { id: 'control.analytics.exportCsv', defaultMessage: 'Export CSV' },
  paginationPrevious: { id: 'control.pagination.previous', defaultMessage: 'Previous' },
  paginationNext: { id: 'control.pagination.next', defaultMessage: 'Next' },
  preferencesDescription: {
    id: 'control.preferences.description',
    defaultMessage: 'Your theme and the access tokens you use with the API.',
  },
  orgPageDescription: {
    id: 'control.orgPage.description',
    defaultMessage:
      "The organization's name, emblem, language and time zone, its storage and statistics, and its access tokens.",
  },
  preferencesPatCreatedColumn: {
    id: 'control.preferences.patCreatedColumn',
    defaultMessage: 'Created',
  },
  preferencesPatExpiresColumn: {
    id: 'control.preferences.patExpiresColumn',
    defaultMessage: 'Expires',
  },
  resourceManagementDescription: {
    id: 'control.resourceManagement.description',
    defaultMessage: 'Where matches are played, when they can be scheduled and who officiates them.',
  },
  resourceManagementVenueMeta: {
    id: 'control.resourceManagement.venueMeta',
    defaultMessage: 'Capacity {count}',
  },
  resourceManagementOfficialsKpiLabel: {
    id: 'control.resourceManagement.officialsKpiLabel',
    defaultMessage: 'Officials summary',
  },
  resourceManagementKpiOfficials: {
    id: 'control.resourceManagement.kpiOfficials',
    defaultMessage: 'Officials',
  },
  resourceManagementKpiReferees: {
    id: 'control.resourceManagement.kpiReferees',
    defaultMessage: 'Referees',
  },
  resourceManagementRailLabel: {
    id: 'control.resourceManagement.railLabel',
    defaultMessage: 'Register venues, schedules and officials',
  },
  resourceManagementRegisterVenueHeading: {
    id: 'control.resourceManagement.registerVenueHeading',
    defaultMessage: 'Register a venue',
  },
  resourceManagementNewScheduleHeading: {
    id: 'control.resourceManagement.newScheduleHeading',
    defaultMessage: 'Create a schedule',
  },
  resourceManagementAddOfficialHeading: {
    id: 'control.resourceManagement.addOfficialHeading',
    defaultMessage: 'Register an official',
  },
  scheduleBuilderDescription: {
    id: 'control.scheduleBuilder.description',
    defaultMessage: 'Place each match in a slot, check conflicts, then publish.',
  },
  scheduleBuilderKpiLabel: {
    id: 'control.scheduleBuilder.kpiLabel',
    defaultMessage: 'Schedule progress',
  },
  scheduleBuilderKpiMatches: {
    id: 'control.scheduleBuilder.kpiMatches',
    defaultMessage: 'Matches to place',
  },
  scheduleBuilderKpiPlaced: { id: 'control.scheduleBuilder.kpiPlaced', defaultMessage: 'Placed' },
  scheduleBuilderKpiConflicts: {
    id: 'control.scheduleBuilder.kpiConflicts',
    defaultMessage: 'Conflicts found',
  },
  auditTrailShowDetails: { id: 'control.auditTrail.showDetails', defaultMessage: 'Show details' },
  auditTrailHideDetails: { id: 'control.auditTrail.hideDetails', defaultMessage: 'Hide details' },
  auditTrailColumnDetails: { id: 'control.auditTrail.columnDetails', defaultMessage: 'Details' },
  analyticsPrimaryLabel: {
    id: 'control.analytics.primaryLabel',
    defaultMessage: 'Tournament status panel',
  },
  dataTableMoreColumns: { id: 'control.dataTable.moreColumns', defaultMessage: 'More columns' },
  dataTableShowDetails: { id: 'control.dataTable.showDetails', defaultMessage: 'Show details' },
  dataTableHideDetails: { id: 'control.dataTable.hideDetails', defaultMessage: 'Hide details' },
  orgIdentityLanguage: {
    id: 'control.orgIdentity.language',
    defaultMessage: 'Primary language',
  },
  orgIdentityLanguageHelp: {
    id: 'control.orgIdentity.languageHelp',
    defaultMessage: "Language of the organization's public pages, TV and emails.",
  },
  orgIdentityTimezone: {
    id: 'control.orgIdentity.timezone',
    defaultMessage: 'Time zone',
  },
  orgIdentityTimezoneHelp: {
    id: 'control.orgIdentity.timezoneHelp',
    defaultMessage: 'Decides which day each match falls on in schedules and kick-off times.',
  },
  orgIdentityWithheld: {
    id: 'control.orgIdentity.withheld',
    defaultMessage:
      '{roleCount, plural, one {Only the {roles} role can edit these details.} other {Only the {roles} roles can edit these details.}}',
  },
  orgSectionWithheld: {
    id: 'control.orgSection.withheld',
    defaultMessage:
      '{roleCount, plural, one {Only the {roles} role can use this section.} other {Only the {roles} roles can use this section.}}',
  },
  storageUsageObjectMeta: {
    id: 'control.storageUsage.objectMeta',
    defaultMessage: '{contentType} · {size} · {date}',
  },
  storageUsageDeleteObjectLabel: {
    id: 'control.storageUsage.deleteObjectLabel',
    defaultMessage: 'Delete {contentType} file of {size}, uploaded {date}',
  },
  storageUsageDeleteTitle: {
    id: 'control.storageUsage.deleteTitle',
    defaultMessage: 'Delete this file?',
  },
  storageUsageDeleteDescription: {
    id: 'control.storageUsage.deleteDescription',
    defaultMessage:
      'This {contentType} file ({size}, uploaded {date}) is not used anywhere. Deleting it frees the space and cannot be undone.',
  },
  preferencesAppearanceHeading: {
    id: 'control.preferences.appearanceHeading',
    defaultMessage: 'Appearance',
  },
  ruleCanvasNewRule: { id: 'control.ruleCanvas.newRule', defaultMessage: 'New rule' },
  ruleCanvasDuplicateRule: {
    id: 'control.ruleCanvas.duplicateRule',
    defaultMessage: 'Duplicate rule {number}',
  },
  ruleCanvasRemoveRule: {
    id: 'control.ruleCanvas.removeRule',
    defaultMessage: 'Remove rule {number}',
  },
  ruleCanvasExpandRule: {
    id: 'control.ruleCanvas.expandRule',
    defaultMessage: 'Expand rule {number}',
  },
  ruleCanvasCollapseRule: {
    id: 'control.ruleCanvas.collapseRule',
    defaultMessage: 'Collapse rule {number}',
  },
  ruleCanvasEmptyTitle: {
    id: 'control.ruleCanvas.emptyTitle',
    defaultMessage: 'No event rules yet',
  },
  ruleCanvasEmptyDescription: {
    id: 'control.ruleCanvas.emptyDescription',
    defaultMessage:
      'Add a rule to automate notifications, timers, or outcomes whenever an event is recorded.',
  },
  ruleCanvasAlwaysChip: { id: 'control.ruleCanvas.alwaysChip', defaultMessage: 'Always' },
  ruleCanvasChooseCondition: {
    id: 'control.ruleCanvas.chooseCondition',
    defaultMessage: 'Choose condition',
  },
  ruleCanvasHookLabel: { id: 'control.ruleCanvas.hookLabel', defaultMessage: 'Trigger event' },
  ruleCanvasSentenceLabel: {
    id: 'control.ruleCanvas.sentenceLabel',
    defaultMessage: 'Rule summary',
  },
  ruleCanvasRemoveCondition: {
    id: 'control.ruleCanvas.removeCondition',
    defaultMessage: 'Remove condition {number}',
  },
  ruleCanvasRemoveAction: {
    id: 'control.ruleCanvas.removeAction',
    defaultMessage: 'Remove action {number}',
  },
  ruleCanvasMissingAction: {
    id: 'control.ruleCanvas.missingAction',
    defaultMessage: 'Add at least one action to this rule.',
  },
  ruleCanvasInvalidHook: {
    id: 'control.ruleCanvas.invalidHook',
    defaultMessage: 'Trigger "{hook}" is not supported.',
  },
  ruleCanvasUnregisteredCondition: {
    id: 'control.ruleCanvas.unregisteredCondition',
    defaultMessage: 'Condition "{type}" is not registered.',
  },
  ruleCanvasUnregisteredAction: {
    id: 'control.ruleCanvas.unregisteredAction',
    defaultMessage: 'Action "{type}" is not registered.',
  },
  ruleCanvasMissingParameter: {
    id: 'control.ruleCanvas.missingParameter',
    defaultMessage: 'Parameter "{name}" is required.',
  },
  ruleCanvasInvalidParameter: {
    id: 'control.ruleCanvas.invalidParameter',
    defaultMessage: 'Parameter "{name}" has an invalid value.',
  },
  ruleCanvasInvalidOptions: {
    id: 'control.ruleCanvas.invalidOptions',
    defaultMessage: 'Options JSON does not match the expected schema.',
  },
  rulesetCustomRulesHeading: {
    id: 'control.ruleset.customRulesHeading',
    defaultMessage: 'Per-event automation rules',
  },
  rulesetCustomRulesDescription: {
    id: 'control.ruleset.customRulesDescription',
    defaultMessage: 'Configure rules evaluated automatically when match events are recorded.',
  },
  rulesetCustomRulesChangedLabel: {
    id: 'control.ruleset.customRulesChangedLabel',
    defaultMessage: 'Per-event rules',
  },
  // 0489 4-step Tournament Setup Wizard
  wizardStepDisciplineAndTemplate: {
    id: 'control.wizard.step.disciplineAndTemplate',
    defaultMessage: 'Discipline & template',
  },
  wizardStepIdentityAndCapacity: {
    id: 'control.wizard.step.identityAndCapacity',
    defaultMessage: 'Identity & capacity',
  },
  wizardStepStructureAndRules: {
    id: 'control.wizard.step.structureAndRules',
    defaultMessage: 'Stages & rules',
  },
  wizardStepRegistrationAndReview: {
    id: 'control.wizard.step.registrationAndReview',
    defaultMessage: 'Registration & review',
  },
  wizardStep1DisciplineHeading: {
    id: 'control.wizard.step1.disciplineHeading',
    defaultMessage: 'Choose a discipline',
  },
  wizardStep1TemplateHeading: {
    id: 'control.wizard.step1.templateHeading',
    defaultMessage: 'Choose a starting structure',
  },
  wizardStep1TemplateHint: {
    id: 'control.wizard.step1.templateHint',
    defaultMessage: 'Start from a ready-made template or build every stage yourself in Step 3.',
  },
  wizardProfileCustomTitle: {
    id: 'control.wizard.profile.customTitle',
    defaultMessage: 'Build structure from scratch',
  },
  wizardProfileCustomDescription: {
    id: 'control.wizard.profile.customDescription',
    defaultMessage: 'Choose your own stage formats, groups, zones, and seeding in Step 3.',
  },
  wizardPublicUrlPreview: {
    id: 'control.wizard.publicUrlPreview',
    defaultMessage: 'Public URL: .../tournaments/{alias}',
  },
  wizardEditUrl: {
    id: 'control.wizard.editUrl',
    defaultMessage: 'Edit URL',
  },
  wizardHideUrl: {
    id: 'control.wizard.hideUrl',
    defaultMessage: 'Hide URL field',
  },
  wizardStep3StagesHeading: {
    id: 'control.wizard.step3.stagesHeading',
    defaultMessage: 'Stage structure',
  },
  wizardCustomizeStages: {
    id: 'control.wizard.customizeStages',
    defaultMessage: 'Customize stages',
  },
  wizardStep3RulesHeading: {
    id: 'control.wizard.step3.rulesHeading',
    defaultMessage: 'Discipline rules',
  },
  wizardCustomizeRulesDisclosure: {
    id: 'control.wizard.step3.customizeRulesDisclosure',
    defaultMessage: 'Customize discipline rules',
  },
  wizardRuleOverrideCount: {
    id: 'control.wizard.step3.ruleOverrideCount',
    defaultMessage: '{count, plural, one {# change} other {# changes}}',
  },
  wizardRulesGroupScoring: {
    id: 'control.wizard.rulesGroup.scoring',
    defaultMessage: 'Scoring',
  },
  wizardRulesGroupTiming: {
    id: 'control.wizard.rulesGroup.timing',
    defaultMessage: 'Duration & segments',
  },
  wizardRulesGroupStandings: {
    id: 'control.wizard.rulesGroup.standings',
    defaultMessage: 'Tiebreakers & standings',
  },
  wizardRulesGroupEligibility: {
    id: 'control.wizard.rulesGroup.eligibility',
    defaultMessage: 'Rosters & eligibility',
  },
  wizardRulesGroupOther: {
    id: 'control.wizard.rulesGroup.other',
    defaultMessage: 'Other rules',
  },
  wizardAdvancedEventRulesDisclosure: {
    id: 'control.wizard.step3.advancedEventRulesDisclosure',
    defaultMessage: 'Advanced: Event rules',
  },
  wizardCustomRuleCount: {
    id: 'control.wizard.step3.customRuleCount',
    defaultMessage: '{count, plural, one {# rule} other {# rules}}',
  },
  wizardStep4RegistrationHeading: {
    id: 'control.wizard.step4.registrationHeading',
    defaultMessage: 'Registration and check-in',
  },
  wizardStep4ReviewHeading: {
    id: 'control.wizard.step4.reviewHeading',
    defaultMessage: 'Tournament summary',
  },
  wizardSummaryDisciplineSection: {
    id: 'control.wizard.summary.disciplineSection',
    defaultMessage: 'Discipline & template',
  },
  wizardSummaryIdentitySection: {
    id: 'control.wizard.summary.identitySection',
    defaultMessage: 'Identity, capacity & minors',
  },
  wizardSummaryStructureSection: {
    id: 'control.wizard.summary.structureSection',
    defaultMessage: 'Stages & rules',
  },
  wizardSummaryRegistrationSection: {
    id: 'control.wizard.summary.registrationSection',
    defaultMessage: 'Registration',
  },
  wizardSummaryEditDiscipline: {
    id: 'control.wizard.summary.editDiscipline',
    defaultMessage: 'Edit discipline',
  },
  wizardSummaryEditIdentity: {
    id: 'control.wizard.summary.editIdentity',
    defaultMessage: 'Edit identity',
  },
  wizardSummaryEditStructure: {
    id: 'control.wizard.summary.editStructure',
    defaultMessage: 'Edit stages & rules',
  },
  wizardSummaryEditRegistration: {
    id: 'control.wizard.summary.editRegistration',
    defaultMessage: 'Edit registration',
  },
  wizardSummaryTemplateSelected: {
    id: 'control.wizard.summary.templateSelected',
    defaultMessage: 'Template: {name}',
  },
  wizardSummaryTemplateCustom: {
    id: 'control.wizard.summary.templateCustom',
    defaultMessage: 'Structure: Custom from scratch',
  },
  wizardSummaryEmblemSelected: {
    id: 'control.wizard.summary.emblemSelected',
    defaultMessage: 'Emblem: Added',
  },
  wizardSummaryEmblemNone: {
    id: 'control.wizard.summary.emblemNone',
    defaultMessage: 'Emblem: None',
  },
  wizardSummaryCapacityOpen: {
    id: 'control.wizard.summary.capacityOpen',
    defaultMessage: 'Capacity: Open',
  },
  wizardSummaryRuleOverridesLine: {
    id: 'control.wizard.summary.ruleOverridesLine',
    defaultMessage: 'Discipline rule overrides: {count}',
  },
  wizardSummaryEventRulesLine: {
    id: 'control.wizard.summary.eventRulesLine',
    defaultMessage: 'Per-event rules: {count}',
  },
  // 0493 Rule canvas built-in condition and action localization
  ruleCanvasVocabUnsetPlaceholder: {
    id: 'control.ruleCanvas.vocab.unsetPlaceholder',
    defaultMessage: '…',
  },
  ruleCanvasVocabCondCompareNumbersLabel: {
    id: 'control.ruleCanvas.vocab.cond.compareTwoNumbers.label',
    defaultMessage: 'Compare numbers',
  },
  ruleCanvasVocabCondCompareNumbersHint: {
    id: 'control.ruleCanvas.vocab.cond.compareTwoNumbers.hint',
    defaultMessage: 'Compares two numeric values or expressions with an operator.',
  },
  ruleCanvasVocabCondCompareNumbersPhrase: {
    id: 'control.ruleCanvas.vocab.cond.compareTwoNumbers.phrase',
    defaultMessage: '{op1} {comp} {op2}',
  },
  ruleCanvasVocabCondCompareStringsLabel: {
    id: 'control.ruleCanvas.vocab.cond.compareTwoStrings.label',
    defaultMessage: 'Compare text',
  },
  ruleCanvasVocabCondCompareStringsHint: {
    id: 'control.ruleCanvas.vocab.cond.compareTwoStrings.hint',
    defaultMessage: 'Compares two text values for equality or alphabetical order.',
  },
  ruleCanvasVocabCondCompareStringsPhrase: {
    id: 'control.ruleCanvas.vocab.cond.compareTwoStrings.phrase',
    defaultMessage: '{op1} {comp} {op2}',
  },
  ruleCanvasVocabCondValueInSetLabel: {
    id: 'control.ruleCanvas.vocab.cond.valueInSet.label',
    defaultMessage: 'Value in list',
  },
  ruleCanvasVocabCondValueInSetHint: {
    id: 'control.ruleCanvas.vocab.cond.valueInSet.hint',
    defaultMessage: 'Checks whether a value matches any item in the configured list.',
  },
  ruleCanvasVocabCondValueInSetPhrase: {
    id: 'control.ruleCanvas.vocab.cond.valueInSet.phrase',
    defaultMessage: '{value} is in the declared list',
  },
  ruleCanvasVocabCondValueExistsLabel: {
    id: 'control.ruleCanvas.vocab.cond.valueExists.label',
    defaultMessage: 'Field recorded',
  },
  ruleCanvasVocabCondValueExistsHint: {
    id: 'control.ruleCanvas.vocab.cond.valueExists.hint',
    defaultMessage: 'Checks whether a data path was recorded (not missing or empty).',
  },
  ruleCanvasVocabCondValueExistsPhrase: {
    id: 'control.ruleCanvas.vocab.cond.valueExists.phrase',
    defaultMessage: '{path} was recorded',
  },
  ruleCanvasVocabCondCompareInstantsLabel: {
    id: 'control.ruleCanvas.vocab.cond.compareTwoInstants.label',
    defaultMessage: 'Compare timestamps',
  },
  ruleCanvasVocabCondCompareInstantsHint: {
    id: 'control.ruleCanvas.vocab.cond.compareTwoInstants.hint',
    defaultMessage: 'Compares two timestamps chronologically.',
  },
  ruleCanvasVocabCondCompareInstantsPhrase: {
    id: 'control.ruleCanvas.vocab.cond.compareTwoInstants.phrase',
    defaultMessage: '{op1} {comp} {op2}',
  },
  ruleCanvasVocabActNotifyLabel: {
    id: 'control.ruleCanvas.vocab.act.notify.label',
    defaultMessage: 'Send notification',
  },
  ruleCanvasVocabActNotifyHint: {
    id: 'control.ruleCanvas.vocab.act.notify.hint',
    defaultMessage: 'Publishes an alert with title, message, severity, and target role.',
  },
  ruleCanvasVocabActNotifyPhrase: {
    id: 'control.ruleCanvas.vocab.act.notify.phrase',
    defaultMessage: 'Notify: {title}',
  },
  ruleCanvasVocabActStartTimerLabel: {
    id: 'control.ruleCanvas.vocab.act.startTimer.label',
    defaultMessage: 'Start timer',
  },
  ruleCanvasVocabActStartTimerHint: {
    id: 'control.ruleCanvas.vocab.act.startTimer.hint',
    defaultMessage: 'Starts a named countdown anchored to the event timestamp.',
  },
  ruleCanvasVocabActStartTimerPhrase: {
    id: 'control.ruleCanvas.vocab.act.startTimer.phrase',
    defaultMessage: 'Start timer {timerId} for {durationSeconds}s',
  },
  ruleCanvasVocabActStopTimerLabel: {
    id: 'control.ruleCanvas.vocab.act.stopTimer.label',
    defaultMessage: 'Stop timer',
  },
  ruleCanvasVocabActStopTimerHint: {
    id: 'control.ruleCanvas.vocab.act.stopTimer.hint',
    defaultMessage: 'Stops an active timer at the event timestamp.',
  },
  ruleCanvasVocabActStopTimerPhrase: {
    id: 'control.ruleCanvas.vocab.act.stopTimer.phrase',
    defaultMessage: 'Stop timer {timerId}',
  },
  ruleCanvasVocabActAdjustStatisticLabel: {
    id: 'control.ruleCanvas.vocab.act.adjustStatistic.label',
    defaultMessage: 'Adjust statistic',
  },
  ruleCanvasVocabActAdjustStatisticHint: {
    id: 'control.ruleCanvas.vocab.act.adjustStatistic.hint',
    defaultMessage: 'Applies a positive or negative delta to a statistic collector.',
  },
  ruleCanvasVocabActAdjustStatisticPhrase: {
    id: 'control.ruleCanvas.vocab.act.adjustStatistic.phrase',
    defaultMessage: 'Adjust {collectorCode} for {actorGranularity} {actorId} by {delta}',
  },
  ruleCanvasVocabActApplyTagLabel: {
    id: 'control.ruleCanvas.vocab.act.applyTag.label',
    defaultMessage: 'Apply tag',
  },
  ruleCanvasVocabActApplyTagHint: {
    id: 'control.ruleCanvas.vocab.act.applyTag.hint',
    defaultMessage: 'Applies or lifts a status tag for an actor in a competition scope.',
  },
  ruleCanvasVocabActApplyTagPhrase: {
    id: 'control.ruleCanvas.vocab.act.applyTag.phrase',
    defaultMessage: 'Apply tag {code} to {actorGranularity} {actorId}',
  },
  ruleCanvasVocabActWinSeriesLabel: {
    id: 'control.ruleCanvas.vocab.act.winSeries.label',
    defaultMessage: 'Declare series winner',
  },
  ruleCanvasVocabActWinSeriesHint: {
    id: 'control.ruleCanvas.vocab.act.winSeries.hint',
    defaultMessage: 'Resolves the series by recording the winning entrant and reason.',
  },
  ruleCanvasVocabActWinSeriesPhrase: {
    id: 'control.ruleCanvas.vocab.act.winSeries.phrase',
    defaultMessage: 'Declare {winner} winner of the series ({reason})',
  },
  ruleCanvasVocabParamNumberOp1: {
    id: 'control.ruleCanvas.vocab.param.numberOp1',
    defaultMessage: 'Left value',
  },
  ruleCanvasVocabParamNumberOp2: {
    id: 'control.ruleCanvas.vocab.param.numberOp2',
    defaultMessage: 'Right value',
  },
  ruleCanvasVocabParamStringOp1: {
    id: 'control.ruleCanvas.vocab.param.stringOp1',
    defaultMessage: 'Left text',
  },
  ruleCanvasVocabParamStringOp2: {
    id: 'control.ruleCanvas.vocab.param.stringOp2',
    defaultMessage: 'Right text',
  },
  ruleCanvasVocabParamInstantOp1: {
    id: 'control.ruleCanvas.vocab.param.instantOp1',
    defaultMessage: 'Left time',
  },
  ruleCanvasVocabParamInstantOp2: {
    id: 'control.ruleCanvas.vocab.param.instantOp2',
    defaultMessage: 'Right time',
  },
  ruleCanvasVocabParamComp: {
    id: 'control.ruleCanvas.vocab.param.comp',
    defaultMessage: 'Operator',
  },
  ruleCanvasVocabParamValue: {
    id: 'control.ruleCanvas.vocab.param.value',
    defaultMessage: 'Value to find',
  },
  ruleCanvasVocabParamTitle: {
    id: 'control.ruleCanvas.vocab.param.title',
    defaultMessage: 'Notification title',
  },
  ruleCanvasVocabParamMessage: {
    id: 'control.ruleCanvas.vocab.param.message',
    defaultMessage: 'Notification message',
  },
  ruleCanvasVocabParamSeverity: {
    id: 'control.ruleCanvas.vocab.param.severity',
    defaultMessage: 'Severity',
  },
  ruleCanvasVocabParamTargetRole: {
    id: 'control.ruleCanvas.vocab.param.targetRole',
    defaultMessage: 'Recipient role',
  },
  ruleCanvasVocabParamTimerId: {
    id: 'control.ruleCanvas.vocab.param.timerId',
    defaultMessage: 'Timer ID',
  },
  ruleCanvasVocabParamStopTimerId: {
    id: 'control.ruleCanvas.vocab.param.stopTimerId',
    defaultMessage: 'Timer ID to stop',
  },
  ruleCanvasVocabParamDurationSeconds: {
    id: 'control.ruleCanvas.vocab.param.durationSeconds',
    defaultMessage: 'Duration (seconds)',
  },
  ruleCanvasVocabParamCollectorCode: {
    id: 'control.ruleCanvas.vocab.param.collectorCode',
    defaultMessage: 'Statistic code',
  },
  ruleCanvasVocabParamActorGranularity: {
    id: 'control.ruleCanvas.vocab.param.actorGranularity',
    defaultMessage: 'Actor scope',
  },
  ruleCanvasVocabParamActorId: {
    id: 'control.ruleCanvas.vocab.param.actorId',
    defaultMessage: 'Actor ID',
  },
  ruleCanvasVocabParamDelta: {
    id: 'control.ruleCanvas.vocab.param.delta',
    defaultMessage: 'Adjustment amount',
  },
  ruleCanvasVocabParamReason: {
    id: 'control.ruleCanvas.vocab.param.reason',
    defaultMessage: 'Reason',
  },
  ruleCanvasVocabParamWinSeriesReason: {
    id: 'control.ruleCanvas.vocab.param.winSeriesReason',
    defaultMessage: 'Victory reason',
  },
  ruleCanvasVocabParamTagCode: {
    id: 'control.ruleCanvas.vocab.param.tagCode',
    defaultMessage: 'Tag code',
  },
  ruleCanvasVocabParamCompetitionGranularity: {
    id: 'control.ruleCanvas.vocab.param.competitionGranularity',
    defaultMessage: 'Competition scope',
  },
  ruleCanvasVocabParamCompetitionId: {
    id: 'control.ruleCanvas.vocab.param.competitionId',
    defaultMessage: 'Competition ID',
  },
  ruleCanvasVocabParamTagAction: {
    id: 'control.ruleCanvas.vocab.param.tagAction',
    defaultMessage: 'Tag action',
  },
  ruleCanvasVocabParamWinner: {
    id: 'control.ruleCanvas.vocab.param.winner',
    defaultMessage: 'Winner entrant ID',
  },
  rulesetFieldWinCondition: {
    id: 'control.rulesetField.winCondition',
    defaultMessage: 'Win condition',
  },
  rulesetFieldTableLayouts: {
    id: 'control.rulesetField.tableLayouts',
    defaultMessage: 'Table layouts',
  },
  winConditionSummaryHeading: {
    id: 'control.winCondition.summaryHeading',
    defaultMessage: 'Rule summary',
  },
  winConditionCustomSummary: {
    id: 'control.winCondition.customSummary',
    defaultMessage: 'Custom win condition',
  },
  winConditionSummaryMatchFullTime: {
    id: 'control.winCondition.summary.matchFullTime',
    defaultMessage: 'Highest {unit} at full time',
  },
  winConditionSummaryMatchTarget: {
    id: 'control.winCondition.summary.matchTarget',
    defaultMessage: 'First to {target} {unit}',
  },
  winConditionSummaryWithMargin: {
    id: 'control.winCondition.summary.withMargin',
    defaultMessage: '{rule} (min. margin {margin})',
  },
  winConditionSummarySegment: {
    id: 'control.winCondition.summary.segment',
    defaultMessage: '{segment} to {target}',
  },
  winConditionSummarySegmentTiebreak: {
    id: 'control.winCondition.summary.segmentTiebreak',
    defaultMessage: 'tiebreak at {tiebreakAt} to {tiebreakTarget}',
  },
  winConditionMatchSection: {
    id: 'control.winCondition.matchSection',
    defaultMessage: 'Match victory rule',
  },
  winConditionModeLabel: {
    id: 'control.winCondition.modeLabel',
    defaultMessage: 'Victory mode',
  },
  winConditionModeFullTime: {
    id: 'control.winCondition.modeFullTime',
    defaultMessage: 'Highest score at full time',
  },
  winConditionModeTarget: {
    id: 'control.winCondition.modeTarget',
    defaultMessage: 'First to target',
  },
  winConditionUnitLabel: {
    id: 'control.winCondition.unitLabel',
    defaultMessage: 'Counted unit',
  },
  winConditionTargetLabel: {
    id: 'control.winCondition.targetLabel',
    defaultMessage: 'Target',
  },
  winConditionMarginLabel: {
    id: 'control.winCondition.marginLabel',
    defaultMessage: 'Minimum margin (optional)',
  },
  winConditionSegmentsSection: {
    id: 'control.winCondition.segmentsSection',
    defaultMessage: 'Segment rules',
  },
  winConditionAddSegment: {
    id: 'control.winCondition.addSegment',
    defaultMessage: 'Add segment rule',
  },
  winConditionRemoveSegment: {
    id: 'control.winCondition.removeSegment',
    defaultMessage: 'Remove segment rule',
  },
  winConditionSegmentNameLabel: {
    id: 'control.winCondition.segmentNameLabel',
    defaultMessage: 'Segment name',
  },
  winConditionSegmentTargetLabel: {
    id: 'control.winCondition.segmentTargetLabel',
    defaultMessage: 'Segment target',
  },
  winConditionSegmentMarginLabel: {
    id: 'control.winCondition.segmentMarginLabel',
    defaultMessage: 'Segment margin (optional)',
  },
  winConditionTiebreakAtLabel: {
    id: 'control.winCondition.tiebreakAtLabel',
    defaultMessage: 'Tiebreak at (optional)',
  },
  winConditionTiebreakTargetLabel: {
    id: 'control.winCondition.tiebreakTargetLabel',
    defaultMessage: 'Tiebreak target (optional)',
  },
  winConditionTiebreakMarginLabel: {
    id: 'control.winCondition.tiebreakMarginLabel',
    defaultMessage: 'Tiebreak margin (optional)',
  },
  winConditionCustomScriptNotice: {
    id: 'control.winCondition.customNotice',
    defaultMessage:
      'This discipline defines a custom win condition script that cannot be edited with the guided form.',
  },
  winConditionReplaceWithGuided: {
    id: 'control.winCondition.replaceWithGuided',
    defaultMessage: 'Replace with guided configuration',
  },
  tableLayoutsNoneEnabled: {
    id: 'control.tableLayouts.noneEnabled',
    defaultMessage: 'No active tables',
  },
  tableLayoutsEmptyHeading: {
    id: 'control.tableLayouts.emptyHeading',
    defaultMessage: 'No declared tables',
  },
  tableLayoutsEmptyDescription: {
    id: 'control.tableLayouts.emptyDescription',
    defaultMessage: 'This discipline does not declare standard rankings or tables to configure.',
  },
  tableLayoutsEnableTable: {
    id: 'control.tableLayouts.enableTable',
    defaultMessage: 'Include table',
  },
  tableLayoutsColumnsSummary: {
    id: 'control.tableLayouts.columnsSummary',
    defaultMessage: '{count, plural, one {# column} other {# columns}}: {columns}',
  },
  tableLayoutsMoveUp: {
    id: 'control.tableLayouts.moveUp',
    defaultMessage: 'Move up',
  },
  tableLayoutsMoveDown: {
    id: 'control.tableLayouts.moveDown',
    defaultMessage: 'Move down',
  },
  tableLayoutsDefaultSortColumn: {
    id: 'control.tableLayouts.defaultSortColumn',
    defaultMessage: 'Default sort column',
  },
  tableLayoutsDefaultSortDirection: {
    id: 'control.tableLayouts.defaultSortDirection',
    defaultMessage: 'Sort direction',
  },
  tableLayoutsSortDesc: {
    id: 'control.tableLayouts.sortDesc',
    defaultMessage: 'Descending (highest first)',
  },
  tableLayoutsSortAsc: {
    id: 'control.tableLayouts.sortAsc',
    defaultMessage: 'Ascending (lowest first)',
  },
  tableLayoutsDisabledBadge: {
    id: 'control.tableLayouts.disabledBadge',
    defaultMessage: 'Hidden',
  },
});
