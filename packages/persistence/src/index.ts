/**
 * @copalibre/persistence — PostgreSQL authority for CopaLibre: Kysely
 * repositories (the only path to the database), the transactional outbox, and
 * the audit trail. No ORM lifecycle hooks: transaction boundaries, locking,
 * audit writes, and outbox writes are explicit, per the architecture doc.
 */

export type { Database } from './schema.js';
export {
  createDatabase,
  databaseConfigFromEnv,
  databasePoolMetrics,
  destroyDatabase,
  isDatabasePoolEnded,
  migrationDatabaseConfigFromEnv,
  type DatabaseConfig,
} from './database.js';
export {
  RealtimeReplicaRepository,
  type RealtimeCounts,
  type RealtimeSummary,
} from './realtime-replicas.js';
export { newId } from './ids.js';
export { lockRowsForMutation } from './row-lock.js';
export {
  ReversibleRemovalRepository,
  type ReversibleRemovalPurgeCounts,
} from './repositories/reversible-removal-repository.js';

export {
  PersistenceError,
  InvariantViolationError,
  ScheduleReasonRequiredError,
  SchemaVersionMismatchError,
  NotFoundError,
} from './errors.js';

export {
  withTransaction,
  recordAuditRefusal,
  recordAuditRead,
  type UnitOfWork,
  type AuditEntry,
  type AuditRefusalEntry,
  type AuditReadEntry,
  type OutboxEvent,
} from './transaction.js';

export {
  MIGRATIONS,
  EXPECTED_SCHEMA_VERSION,
  createMigrator,
  migrateToLatest,
  migrateDownOneStep,
  readAppliedSchemaVersion,
  isSchemaReady,
} from './migrations/index.js';
export {
  applyRuntimeGrants,
  RUNTIME_ROLE,
  MIGRATION_BOOKKEEPING_TABLES,
  APPEND_ONLY_TABLES,
} from './migrations/runtime-grants.js';
export {
  applyDatabaseRoles,
  databaseRolePasswordsFromEnv,
  renderRolesScript,
  type DatabaseRolePasswords,
} from './database-roles.js';
export {
  runtimePrivilegeProblems,
  RUNTIME_PRIVILEGE_WARNING,
  warnWhenRuntimeCredentialIsPrivileged,
  createRuntimeDatabase,
} from './runtime-privileges.js';

export {
  AuditReader,
  isRefusal,
  type AuditRecord,
  type AuditPage,
  type AuditPageOptions,
} from './audit.js';
export { OutboxReader, type EventOrigin, type OutboxRecord } from './outbox.js';

export {
  OrganizationRepository,
  type CreateOrganizationInput,
} from './repositories/organization-repository.js';
export {
  OrganizationAccessRepository,
  type AccessAuditContext,
  type AcceptOrganizationInvitationInput,
  type ChangeOrganizationRoleInput,
  type CreateOrganizationInvitationInput,
  type DeleteOrganizationRoleInput,
  type PrincipalOrganizationMembership,
  type RescindOrganizationInvitationInput,
} from './repositories/organization-access-repository.js';
export {
  InstallationRoleRepository,
  type CreateSuperAdminInput,
  type FirstSuperAdminOutcome,
  type FirstSuperAdminRefusal,
  type GrantFirstSuperAdminInput,
  type ChangeInstallationRoleStatusInput,
  type DeleteInstallationRoleInput,
} from './repositories/installation-role-repository.js';
export { IdentityPrincipalRepository } from './repositories/identity-principal-repository.js';
export {
  DisplayTokenRepository,
  type DisplayToken,
  type DisplayTokenScope,
  type IssueDisplayTokenInput,
  type RevokeDisplayTokenInput,
} from './repositories/display-token-repository.js';
export {
  PersonalAccessTokenRepository,
  hashToken,
  generateTokenString,
  type PersonalAccessToken,
  type PatScope,
  type CreatePatInput,
  type RevokePatInput,
} from './repositories/personal-access-token-repository.js';
export {
  AuthVerificationTokenRepository,
  type AuthVerificationToken,
  type CreateVerificationTokenInput,
  type VerificationKind,
} from './repositories/auth-verification-token-repository.js';
export {
  EmailDispatchSecretRepository,
  type EmailDispatchSecretKind,
  type StoreEmailDispatchSecretInput,
} from './repositories/email-dispatch-secret-repository.js';
export {
  ParticipantReportRepository,
  EVIDENCE_VALIDATION_REQUESTED_EVENT,
  type ParticipantReport,
  type EvidenceFile,
  type SubmitReportInput as StoreReportSubmissionInput,
  type AttachEvidenceInput,
  type ReviewReportInput,
} from './repositories/participant-report-repository.js';
export {
  InstallationBootstrapRepository,
  type BootstrapAdministratorInput,
  type BootstrapAdministratorResult,
} from './repositories/installation-bootstrap-repository.js';
export {
  TournamentRepository,
  type CreateTournamentInput,
  type CreateRulesetInput,
} from './repositories/tournament-repository.js';
export { DisciplineDescriptorRepository } from './repositories/tournament/discipline-descriptor-repository.js';
export { RulesetRepository } from './repositories/tournament/ruleset-repository.js';
export { TournamentLifecycleRepository } from './repositories/tournament/tournament-lifecycle-repository.js';
export { TournamentQueryRepository } from './repositories/tournament/tournament-queries.js';
export {
  EnrollmentRepository,
  type AuditContext,
  type ParticipantReportedResult,
  type ParticipantTeamMembership,
} from './repositories/enrollment-repository.js';
export { ClubTeamRepository } from './repositories/enrollment/club-team-repository.js';
export { EntrantRepository } from './repositories/enrollment/entrant-repository.js';
export { ParticipantQueryRepository } from './repositories/enrollment/participant-queries.js';
export { EntrantNameRepository } from './repositories/enrollment/entrant-names.js';
export { CompetitionRepository } from './repositories/competition-repository.js';
export { SeasonRepository } from './repositories/competition/season-repository.js';
export { ZoneGroupRepository } from './repositories/competition/zone-group-repository.js';
export { PromotionPlanRepository } from './repositories/competition/promotion-plan-repository.js';
export { DrawRepository } from './repositories/competition/draw-repository.js';
export { FixtureRepository } from './repositories/competition/fixture-repository.js';
export { FixtureSurplusRepository } from './repositories/competition/fixture-surplus-repository.js';
export { StageRepository } from './repositories/competition/stage-repository.js';
export { MatchRepository } from './repositories/competition/match-repository.js';
export { SegmentTimerRepository } from './repositories/competition/segment-timer-repository.js';
export { MatchEventRepository } from './repositories/competition/match-event-repository.js';
export { MatchRosterRepository } from './repositories/competition/match-roster-repository.js';
export {
  isPersistedGraph,
  type FixtureGraphBracket,
  type FixtureGraphSlotSource,
  type PersistedFixtureNode,
  type PersistedFixtureResolution,
  type PersistedNodeOutcome,
  type QualifierEntrants,
  type ResolvedFixtureSide,
  type ZoneEntrantResolver,
  type ZoneResolutionInput,
  type ZoneSeriesLookup,
} from './fixture-graph.js';
export {
  ZoneEntrantResolution,
  type ZoneEntrantResolutionOutcome,
} from './zone-entrant-resolution.js';
export {
  ScheduleRepository,
  type SchedulePreview,
  type ScheduleAssignmentDetail,
  type ScheduleBatch,
  type SchedulePlacement,
  type SchedulePlacementHistory,
  type ScheduleReason,
  type ScheduleWithdrawal,
  type OrganizationScheduleEntry,
} from './repositories/schedule-repository.js';
export { VenueRepository } from './repositories/schedule/venue-repository.js';
export { OfficialRepository } from './repositories/schedule/official-repository.js';
export { ScheduleQueryRepository } from './repositories/schedule/schedule-queries.js';
export { SchedulePublicationRepository } from './repositories/schedule/schedule-publication.js';
export { ScheduleDefinitionRepository } from './repositories/schedule/schedule-definition-repository.js';
export { MatchAssignmentRepository } from './repositories/match-assignment-repository.js';
export {
  MatchCommandIdempotencyRepository,
  type StoredMatchCommandResponse,
} from './repositories/match-command-idempotency-repository.js';
export {
  PersonRepository,
  type PersonCompetitionHistoryItem,
  type PersonCareerStatisticTotal,
  type PersonCareerDisciplineTotals,
} from './repositories/person-repository.js';
export {
  CsvImportRepository,
  hashSource,
  type CsvImportSession,
  type CsvImportStatus,
} from './repositories/csv-import-repository.js';
export {
  StatisticProjection,
  PROJECTED_EVENT_TYPES,
  type ProjectionEvent,
  type ProjectedEventType,
  type Refold,
  type ProjectionOutcome,
} from './projections/statistic-projection.js';
export {
  StageReadModel,
  stageMatchOrdinals,
  type StageRecord,
  type StageMatchRecord,
} from './projections/stage-read-model.js';
export {
  PublicOverviewReadModel,
  type PublicOverviewMatch,
} from './projections/public-overview-read-model.js';
export { TagRepository, type TagQuery } from './repositories/tag-repository.js';
export { AliasRepository, type AliasScopeName } from './repositories/alias-repository.js';
export {
  OutboxRelay,
  type ClaimedJob,
  type JobFailure,
  type DeadLetter,
  type RelayMetrics,
} from './relay/outbox-relay.js';
export { SchedulerLeaseStore, type Lease } from './relay/scheduler-lease.js';
export { ProjectionStore, type ProjectionVersion } from './relay/projection-store.js';
export {
  EventStreamReader,
  DEFAULT_REPLAY_WINDOW,
  type StreamQuery,
  type ReplayResolution,
  type ReplayWindow,
} from './relay/event-stream.js';
export {
  ScheduledJobStore,
  SYSTEM_ORGANIZATION,
  type ScheduledJob,
} from './relay/scheduled-jobs.js';
export {
  StatisticRepository,
  type StoredFigure,
  type TotalsQuery,
  type ReadTotal,
} from './repositories/statistic-repository.js';
export { CollectorThresholdConsumptionRepository } from './repositories/collector-threshold-consumption-repository.js';
export {
  DeclaredEffectRepository,
  type DeclaredEffectRecord,
  type RecordDeclaredEffectInput,
} from './repositories/declared-effect-repository.js';
/** Re-exported so an API layer can tell a caller's conflict from a fault. */
export { ScheduleConflictError } from '@copalibre/domain';
export {
  CompetitionRecordRepository,
  type StoredCompiledRuleset,
  type StandingsSnapshot,
  type StoredStandings,
} from './repositories/competition-record-repository.js';
export {
  TournamentProfileRepository,
  type StoredProfile,
} from './repositories/tournament-profile-repository.js';
export {
  InstalledModuleRepository,
  type InstalledModule,
  type InstalledModuleAsset,
  type InstalledModuleKind,
  type ModuleSourceKind,
} from './repositories/installed-module-repository.js';
export {
  ObjectMetadataRepository,
  OBJECT_PROCESSING_REQUESTED_EVENT,
  type ObjectMetadata,
  type ObjectStorageMetadataProfile,
  type ObjectStorageMetadataStatus,
  type OrganizationStorageUsage,
} from './repositories/object-metadata-repository.js';

export {
  toOrganization,
  toIdentityPrincipal,
  toOrganizationInvitation,
  toOrganizationRoleAssignment,
  toTournament,
  toTeam,
  toClub,
  toEntrant,
  toStage,
  toMatch,
  toSegment,
  toRecordedEvent,
  toIsoString,
} from './mapping.js';
export {
  SECURITY_ALERT_ACTION,
  recordSecurityAlert,
  refusalBursts,
  securityAlertRaisedSince,
  type RefusalBurst,
} from './security-signals.js';
