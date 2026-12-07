/**
 * @copalibre/contracts — the single API contract every client surface consumes
 * (public web, control web, TV, CLI, future mobile/PWA/MCP). Types are generated
 * from the OpenAPI artifact that `apps/api` produces from its decorated
 * controllers, so no hand-maintained client type can drift from the server.
 *
 * Regenerate with:
 *   yarn workspace @copalibre/api run openapi:generate   # spec from controllers
 *   yarn workspace @copalibre/contracts run generate     # types from spec
 */

export type { paths, components, operations } from './generated/v1.js';

import type { components, paths } from './generated/v1.js';

/** Convenience aliases so callers don't index into `components` by hand. */
export type OrganizationResponse = components['schemas']['OrganizationResponse'];
export type OrganizationStorageUsageResponse =
  components['schemas']['OrganizationStorageUsageResponse'];
export type CreateOrganizationRequest = components['schemas']['CreateOrganizationRequest'];
export type TournamentResponse = components['schemas']['TournamentResponse'];
export type TournamentCompletionResponse = components['schemas']['TournamentCompletionResponse'];
export type StageCompletionResponse = components['schemas']['StageCompletionResponse'];
export type CreateTournamentRequest = components['schemas']['CreateTournamentRequest'];
export type ProblemResponse = components['schemas']['ProblemResponse'];
export type HealthResponse = components['schemas']['HealthResponse'];
export type ReadinessResponse = components['schemas']['ReadinessResponse'];
export type DiagnosticsSummary = components['schemas']['DiagnosticsSummary'];
export type DiagnosticsFailure = components['schemas']['DiagnosticsFailure'];
export type DiagnosticsDatabase = components['schemas']['DiagnosticsDatabase'];
export type DiagnosticsOutbox = components['schemas']['DiagnosticsOutbox'];
export type DiagnosticsStorage = components['schemas']['DiagnosticsStorage'];
export type DiagnosticsRealtime = components['schemas']['DiagnosticsRealtime'];
export type RetryOutboxRequest = components['schemas']['RetryOutboxRequest'];
export type RetryOutboxResponse = components['schemas']['RetryOutboxResponse'];
export type PlayerStatisticsDrilldownResponse =
  components['schemas']['PlayerStatisticsDrilldownResponse'];
export type PlayerStatisticsMatchRowResponse =
  components['schemas']['PlayerStatisticsMatchRowResponse'];
export type PublicBracketResponse = components['schemas']['PublicBracketResponse'];
export type PublicClubPlacementResponse = components['schemas']['PublicClubPlacementResponse'];
export type PublicLiveResponse = components['schemas']['PublicLiveResponse'];
export type PublicMatchOfficialResponse = components['schemas']['PublicMatchOfficialResponse'];
export type PublicMatchReportResponse = components['schemas']['PublicMatchReportResponse'];
export type PublicMatchRosterMemberResponse =
  components['schemas']['PublicMatchRosterMemberResponse'];
export type PublicMatchesViewResponse = components['schemas']['PublicMatchesViewResponse'];
export type PublicOrganizationClubHistoryResponse =
  components['schemas']['PublicOrganizationClubHistoryResponse'];
export type PublicOrganizationClubResponse =
  components['schemas']['PublicOrganizationClubResponse'];
export type PublicOrganizationClubTournamentResponse =
  components['schemas']['PublicOrganizationClubTournamentResponse'];
export type PublicOrganizationTournamentListResponse =
  components['schemas']['PublicOrganizationTournamentListResponse'];
export type PublicOverviewClubResponse = components['schemas']['PublicOverviewClubResponse'];
export type PublicOverviewMatchResponse = components['schemas']['PublicOverviewMatchResponse'];
export type PublicOverviewResponse = components['schemas']['PublicOverviewResponse'];
export type PublicOverviewStageResponse = components['schemas']['PublicOverviewStageResponse'];
export type PublicPersonCompetitionHistoryResponse =
  components['schemas']['PublicPersonCompetitionHistoryResponse'];
export type PublicPersonProfileResponse = components['schemas']['PublicPersonProfileResponse'];
export type PublicSitemapCatalogResponse = components['schemas']['PublicSitemapCatalogResponse'];
export type PublicSitemapClubResponse = components['schemas']['PublicSitemapClubResponse'];
export type PublicSitemapOrganizationResponse =
  components['schemas']['PublicSitemapOrganizationResponse'];
export type PublicSitemapTournamentResponse =
  components['schemas']['PublicSitemapTournamentResponse'];
export type PublicStandingsRowResponse = components['schemas']['PublicStandingsRowResponse'];
export type PublicTournamentEntrantPodiumResponse =
  components['schemas']['PublicTournamentEntrantPodiumResponse'];
export type PublicTournamentListingItemResponse =
  components['schemas']['PublicTournamentListingItemResponse'];
export type PublicTournamentWinnerZoneResponse =
  components['schemas']['PublicTournamentWinnerZoneResponse'];
export type TableCellResponse = components['schemas']['TableCellResponse'];
export type TableColumnResponse = components['schemas']['TableColumnResponse'];
export type TableLayoutListResponse = components['schemas']['TableLayoutListResponse'];
export type TableLayoutSummaryResponse = components['schemas']['TableLayoutSummaryResponse'];
export type TableProjectionResponse = components['schemas']['TableProjectionResponse'];
export type TableRowResponse = components['schemas']['TableRowResponse'];

/** Every path the API exposes, as a literal union — useful for typed clients. */
export type ApiPath = keyof paths;

/**
 * The bearer scheme name declared in the artifact. Clients must send the access
 * token in the `Authorization` header; a token in the query string is ignored by
 * the API on purpose, because URLs leak into proxy logs, browser history,
 * metrics, traces and screenshots.
 */
export const BEARER_SECURITY_SCHEME = 'bearer';

/** Coarse scopes the API's security planes require. */
export const SCOPES = {
  participant: 'copalibre.participant',
  control: 'copalibre.control',
  integration: 'copalibre.integration',
} as const;
