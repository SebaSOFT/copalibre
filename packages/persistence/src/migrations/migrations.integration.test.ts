import { checkReadinessAgainst } from '../test-support/readiness-probe.js';
import {
  createMigratedDatabase,
  createScratchDatabase,
  type ScratchDatabase,
} from '../test-support/scratch-database.js';
import { sql, type Kysely } from 'kysely';
import {
  createMigrator,
  EXPECTED_SCHEMA_VERSION,
  migrateDownOneStep,
  migrateToLatest,
  readAppliedSchemaVersion,
} from './index.js';
import { rosterTerminology } from './0004-roster-terminology.js';
import { resultReasonBackfill } from './0016-result-reason-backfill.js';
import { fixtureGraphSources } from './0042-fixture-graph-sources.js';
import { idempotencyClaim } from './0047-idempotency-claim.js';
import { requiredClubAlias } from './0048-required-club-alias.js';
import { matchStreamUrl } from './0049-match-stream-url.js';

interface LegacyRosterSchema {
  match_lineups: {
    readonly match_id: string;
    readonly entrant_id: string;
    readonly person_ids: string;
    readonly updated_at: Date;
  };
}

interface LegacyClubsSchema {
  clubs: {
    readonly club_id: string;
    readonly organization_id: string;
    alias: string | null;
    readonly name: string;
    readonly abbreviation: string | null;
    readonly emblem_object_id: string | null;
    readonly created_at: Date;
  };
}

interface MinimalMatchesSchema {
  matches: {
    readonly match_id: string;
    result: string | null;
  };
}

interface MinimalFixtureGraphSchema {
  fixtures: {
    readonly fixture_id: string;
    readonly stage_id: string;
    readonly zone_id: string | null;
    readonly round: number;
    readonly home_entrant_id: string | null;
    readonly away_entrant_id: string | null;
    readonly created_at: string;
  };
  matches: {
    readonly match_id: string;
    readonly fixture_id: string;
    readonly result: string | null;
  };
  match_schedule_assignments: { readonly match_id: string };
  match_schedule_officials: { readonly match_id: string };
}

describe('migrations (integration)', () => {
  let scratch: ScratchDatabase;

  beforeEach(async () => {
    scratch = await createScratchDatabase('migrate');
  });

  afterEach(async () => {
    await scratch?.drop();
  });

  it('reports null before migrating, applies every migration once, is idempotent on re-run, and rolls back cleanly', async () => {
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBeNull();

    const { error, results } = await migrateToLatest(scratch.db);
    expect(error).toBeUndefined();
    expect(results?.every((result) => result.status === 'Success')).toBe(true);
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(EXPECTED_SCHEMA_VERSION);

    const tables = await scratch.db.introspection.getTables();
    const names = tables.map((table) => table.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'organizations',
        'organization_role_assignments',
        'organization_invites',
        'tournaments',
        'tournament_rulesets',
        'match_events',
        'audit_log',
        'outbox_events',
        'event_cursors',
        'projection_versions',
        'schema_version',
      ]),
    );

    const second = await migrateToLatest(scratch.db);
    expect(second.error).toBeUndefined();
    expect(second.results ?? []).toHaveLength(0);
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(EXPECTED_SCHEMA_VERSION);

    const afterUpTables = await scratch.db.introspection.getTables();
    const afterUp = afterUpTables.map((table) => table.name);
    expect(afterUp).toContain('organizations');
    expect(afterUp).toContain('organization_role_assignments');
    expect(afterUp).toContain('organization_invites');
    expect(afterUp).toContain('match_command_idempotency');
    expect(afterUp).toContain('match_timer_resolutions');
    expect(afterUp).toContain('csv_import_sessions');
    expect(afterUpTables.find((table) => table.name === 'discipline_descriptors')?.columns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'alias' })]),
    );
    expect(afterUpTables.find((table) => table.name === 'tournament_profiles')?.columns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'alias' })]),
    );
    expect(afterUp).toContain('display_tokens');
    expect(afterUp).toContain('participant_reports');
    expect(afterUp).toContain('report_evidence');
    expect(afterUp).toContain('installed_modules');
    expect(afterUp).toContain('module_assets');
    expect(afterUp).toContain('object_metadata');
    expect(afterUp).toContain('installation_role_assignments');
    expect(afterUpTables.find((table) => table.name === 'tournaments')?.columns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'archived_at' })]),
    );
    expect(afterUpTables.find((table) => table.name === 'organizations')?.columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'primary_language' }),
        expect.objectContaining({ name: 'timezone' }),
        expect.objectContaining({ name: 'emblem_object_id' }),
      ]),
    );
    expect(afterUpTables.find((table) => table.name === 'match_events')?.columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'notes' }),
        expect.objectContaining({ name: 'segment_elapsed_seconds' }),
      ]),
    );
    expect(afterUpTables.find((table) => table.name === 'match_rosters')?.columns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'roster_members' })]),
    );
    expect(afterUpTables.find((table) => table.name === 'match_rosters')?.columns).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'person_ids' })]),
    );
    expect(afterUp).toContain('collector_threshold_consumption');
    expect(afterUp).toContain('zones');
    expect(afterUp).toContain('groups');
    expect(afterUp).toContain('promotion_plans');
    expect(afterUp).toContain('zone_entrants');
    expect(afterUp).toContain('group_entrants');
    expect(afterUpTables.find((table) => table.name === 'fixtures')?.columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'zone_id' }),
        expect.objectContaining({ name: 'group_id' }),
      ]),
    );
    expect(afterUpTables.find((table) => table.name === 'persons')?.columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'nationality' }),
        expect.objectContaining({ name: 'birth_date' }),
        expect.objectContaining({ name: 'photo_object_id' }),
        expect.objectContaining({ name: 'club_id' }),
      ]),
    );
    expect(afterUpTables.find((table) => table.name === 'clubs')?.columns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'emblem_object_id' })]),
    );
    expect(afterUpTables.find((table) => table.name === 'entrants')?.columns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'abbreviation' })]),
    );
    expect(afterUpTables.find((table) => table.name === 'venues')?.columns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'details' })]),
    );
    expect(afterUp).toContain('declared_effects');
    expect(afterUp).toContain('shared_rate_limit_counters');
    expect(afterUp).toContain('schedules');
    expect(afterUp).toContain('schedule_venues');
    expect(afterUp).toContain('schedule_slots');
    expect(afterUp).toContain('match_schedule_assignments');
    expect(afterUp).toContain('match_schedule_officials');
    expect(afterUp).not.toContain('fixture_schedules');
    expect(afterUp).not.toContain('fixture_schedule_officials');
    expect(afterUpTables.find((table) => table.name === 'fixtures')?.columns).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'scheduled_at' })]),
    );
    const customScriptsColumn = afterUpTables
      .find((table) => table.name === 'tournament_rulesets')
      ?.columns.find((column) => column.name === 'custom_scripts');
    expect(customScriptsColumn).toMatchObject({ name: 'custom_scripts', isNullable: false });
    const defaultExpression =
      scratch.dialect === 'postgres'
        ? (
            await sql<{ column_default: string }>`
              select column_default
              from information_schema.columns
              where table_name = 'tournament_rulesets' and column_name = 'custom_scripts'
            `.execute(scratch.db)
          ).rows[0]?.column_default
        : (
            await sql<{ dflt_value: string }>`
              select dflt_value from pragma_table_info('tournament_rulesets')
              where name = 'custom_scripts'
            `.execute(scratch.db)
          ).rows[0]?.dflt_value;
    expect(defaultExpression).toContain('[]');
    expect(
      afterUpTables.find((table) => table.name === 'organization_role_assignments')?.columns,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'club_id' }),
        expect.objectContaining({ name: 'tournament_id' }),
      ]),
    );
    expect(afterUpTables.find((table) => table.name === 'organization_invites')?.columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'club_id' }),
        expect.objectContaining({ name: 'tournament_id' }),
        expect.objectContaining({ name: 'rescinded_at' }),
      ]),
    );
    expect(afterUpTables.find((table) => table.name === 'tournaments')?.columns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'featured' })]),
    );
    expect(afterUpTables.find((table) => table.name === 'stage_configurations')?.columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'allocation' }),
        expect.objectContaining({ name: 'group_configuration' }),
      ]),
    );
    expect(afterUp).toContain('realtime_replicas');
    expect(afterUpTables.find((table) => table.name === 'zones')?.columns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'format', isNullable: true })]),
    );

    expect(afterUpTables.find((table) => table.name === 'fixtures')?.columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'role', isNullable: true }),
        expect.objectContaining({ name: 'node_key', isNullable: true }),
        expect.objectContaining({ name: 'bracket', isNullable: true }),
        expect.objectContaining({ name: 'position', isNullable: true }),
        expect.objectContaining({ name: 'branch', isNullable: true }),
        expect.objectContaining({ name: 'label', isNullable: true }),
        expect.objectContaining({ name: 'home_source', isNullable: true }),
        expect.objectContaining({ name: 'away_source', isNullable: true }),
        expect.objectContaining({ name: 'contingency', isNullable: true }),
      ]),
    );

    expect(afterUp).toContain('match_schedule_history');
    expect(afterUpTables.find((table) => table.name === 'tournaments')?.columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'minimum_rest_minutes', isNullable: true }),
      ]),
    );

    expect(afterUpTables.find((table) => table.name === 'promotion_plans')?.columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'confirmed_resolution', isNullable: true }),
      ]),
    );
    expect(afterUpTables.find((table) => table.name === 'tournaments')?.columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'includes_minors', isNullable: false }),
        expect.objectContaining({ name: 'show_youth_profiles', isNullable: false }),
      ]),
    );
    expect(afterUpTables.find((table) => table.name === 'persons')?.columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'hidden_from_public', isNullable: false }),
      ]),
    );
    for (const table of ['venues', 'zones', 'groups', 'personal_access_tokens']) {
      expect(afterUpTables.find((candidate) => candidate.name === table)?.columns).toEqual(
        expect.arrayContaining([expect.objectContaining({ name: 'deleted_at' })]),
      );
    }

    expect(afterUp).toContain('email_dispatch_secrets');
    for (const table of ['organizations', 'tournaments', 'clubs']) {
      expect(afterUpTables.find((candidate) => candidate.name === table)?.columns).toEqual(
        expect.arrayContaining([expect.objectContaining({ name: 'updated_at' })]),
      );
    }

    const sitemapCatalogUpdatedAtDown = await migrateDownOneStep(scratch.db);
    expect(sitemapCatalogUpdatedAtDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0050-email-dispatch-secrets');
    const afterSitemapDownTables = await scratch.db.introspection.getTables();
    for (const table of ['organizations', 'tournaments', 'clubs']) {
      expect(
        afterSitemapDownTables
          .find((candidate) => candidate.name === table)
          ?.columns.map((column) => column.name),
      ).not.toContain('updated_at');
    }

    const emailDispatchSecretsDown = await migrateDownOneStep(scratch.db);
    expect(emailDispatchSecretsDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0049-match-stream-url');
    expect((await scratch.db.introspection.getTables()).map((t) => t.name)).not.toContain(
      'email_dispatch_secrets',
    );

    const matchStreamUrlDown = await migrateDownOneStep(scratch.db);
    expect(matchStreamUrlDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0048-required-club-alias');

    const requiredClubAliasDown = await migrateDownOneStep(scratch.db);
    expect(requiredClubAliasDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0047-idempotency-claim');
    expect(
      (await scratch.db.introspection.getTables())
        .find((candidate) => candidate.name === 'clubs')
        ?.columns.find((column) => column.name === 'alias')?.isNullable,
    ).toBe(true);

    const idempotencyClaimDown = await migrateDownOneStep(scratch.db);
    expect(idempotencyClaimDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0046-reversible-removals');

    const reversibleRemovalsDown = await migrateDownOneStep(scratch.db);
    expect(reversibleRemovalsDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(
      '0045-personal-data-publication',
    );
    const afterReversibleRemovalsDown = await scratch.db.introspection.getTables();
    for (const table of ['venues', 'zones', 'groups', 'personal_access_tokens']) {
      expect(
        afterReversibleRemovalsDown.find((candidate) => candidate.name === table)?.columns,
      ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'deleted_at' })]));
    }

    const personalDataPublicationDown = await migrateDownOneStep(scratch.db);
    expect(personalDataPublicationDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(
      '0044-promotion-plan-confirmation',
    );
    const afterPrivacyDown = await scratch.db.introspection.getTables();
    expect(afterPrivacyDown.find((table) => table.name === 'tournaments')?.columns).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'includes_minors' })]),
    );
    expect(afterPrivacyDown.find((table) => table.name === 'persons')?.columns).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'hidden_from_public' })]),
    );

    const promotionPlanConfirmationDown = await migrateDownOneStep(scratch.db);
    expect(promotionPlanConfirmationDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0043-schedule-integrity');
    expect(
      (await scratch.db.introspection.getTables()).find((table) => table.name === 'promotion_plans')
        ?.columns,
    ).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'confirmed_resolution' })]),
    );

    const scheduleIntegrityDown = await migrateDownOneStep(scratch.db);
    expect(scheduleIntegrityDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0042-fixture-graph-sources');
    const afterScheduleIntegrityDown = await scratch.db.introspection.getTables();
    expect(afterScheduleIntegrityDown.map((table) => table.name)).not.toContain(
      'match_schedule_history',
    );
    expect(
      afterScheduleIntegrityDown.find((table) => table.name === 'tournaments')?.columns,
    ).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'minimum_rest_minutes' })]),
    );

    const fixtureGraphSourcesDown = await migrateDownOneStep(scratch.db);
    expect(fixtureGraphSourcesDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0041-fixture-role');
    const afterFixtureGraphSourcesDown = await scratch.db.introspection.getTables();
    expect(
      afterFixtureGraphSourcesDown.find((table) => table.name === 'fixtures')?.columns,
    ).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'role' })]));
    expect(
      afterFixtureGraphSourcesDown.find((table) => table.name === 'fixtures')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'node_key' })]));

    const fixtureRoleDown = await migrateDownOneStep(scratch.db);
    expect(fixtureRoleDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0040-zone-format');
    const afterFixtureRoleDownTables = await scratch.db.introspection.getTables();
    expect(
      afterFixtureRoleDownTables.find((table) => table.name === 'fixtures')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'role' })]));
    // The column beneath it survives the step down.
    expect(afterFixtureRoleDownTables.find((table) => table.name === 'zones')?.columns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'format' })]),
    );

    const zoneFormatDown = await migrateDownOneStep(scratch.db);
    expect(zoneFormatDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(
      '0039-stage-group-configuration',
    );
    const afterZoneFormatDownTables = await scratch.db.introspection.getTables();
    expect(afterZoneFormatDownTables.find((table) => table.name === 'zones')?.columns).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'format' })]),
    );
    // The column beneath it survives the step down.
    expect(
      afterZoneFormatDownTables.find((table) => table.name === 'stage_configurations')?.columns,
    ).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'group_configuration' })]));

    const stageGroupConfigurationDown = await migrateDownOneStep(scratch.db);
    expect(stageGroupConfigurationDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0038-realtime-replicas');
    const afterStageGroupConfigurationDownTables = await scratch.db.introspection.getTables();
    expect(
      afterStageGroupConfigurationDownTables.find((table) => table.name === 'stage_configurations')
        ?.columns,
    ).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'group_configuration' })]),
    );

    const realtimeReplicasDown = await migrateDownOneStep(scratch.db);
    expect(realtimeReplicasDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(
      '0037-person-club-affiliation',
    );
    const afterRealtimeReplicasDownTables = await scratch.db.introspection.getTables();
    expect(afterRealtimeReplicasDownTables.map((t) => t.name)).not.toContain('realtime_replicas');
    expect(
      afterRealtimeReplicasDownTables.find((table) => table.name === 'persons')?.columns,
    ).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'club_id' })]));

    const personClubAffiliationDown = await migrateDownOneStep(scratch.db);
    expect(personClubAffiliationDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0036-stage-allocation');
    const afterPersonClubAffiliationDownTables = await scratch.db.introspection.getTables();
    expect(
      afterPersonClubAffiliationDownTables.find((table) => table.name === 'persons')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'club_id' })]));
    // The column beneath it survives the step down.
    expect(
      afterPersonClubAffiliationDownTables.find((table) => table.name === 'persons')?.columns,
    ).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'photo_object_id' })]));

    const stageAllocationDown = await migrateDownOneStep(scratch.db);
    expect(stageAllocationDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0035-tournament-featured');
    const afterStageAllocationDownTables = await scratch.db.introspection.getTables();
    expect(
      afterStageAllocationDownTables.find((table) => table.name === 'stage_configurations')
        ?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'allocation' })]));
    // The column beneath it survives the step down.
    expect(
      afterStageAllocationDownTables.find((table) => table.name === 'tournaments')?.columns,
    ).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'featured' })]));

    const tournamentFeaturedDown = await migrateDownOneStep(scratch.db);
    expect(tournamentFeaturedDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0034-tournament-emblem');
    const afterTournamentFeaturedDownTables = await scratch.db.introspection.getTables();
    const tournamentsAfterFeaturedDown = afterTournamentFeaturedDownTables.find(
      (table) => table.name === 'tournaments',
    );
    expect(tournamentsAfterFeaturedDown?.columns).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'featured' })]),
    );
    // The column beneath it survives the step down — a reversible migration
    // takes back only its own column.
    expect(tournamentsAfterFeaturedDown?.columns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'emblem_object_id' })]),
    );

    const tournamentEmblemDown = await migrateDownOneStep(scratch.db);
    expect(tournamentEmblemDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(
      '0033-organization-invite-rescission',
    );
    const afterTournamentEmblemDownTables = await scratch.db.introspection.getTables();
    expect(
      afterTournamentEmblemDownTables.find((table) => table.name === 'tournaments')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'emblem_object_id' })]));

    const inviteRescissionDown = await migrateDownOneStep(scratch.db);
    expect(inviteRescissionDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0032-role-scope-columns');
    const afterInviteRescissionDownTables = await scratch.db.introspection.getTables();
    expect(
      afterInviteRescissionDownTables.find((table) => table.name === 'organization_invites')
        ?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'rescinded_at' })]));

    const roleScopeColumnsDown = await migrateDownOneStep(scratch.db);
    expect(roleScopeColumnsDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0031-schedules');
    const afterRoleScopeColumnsDownTables = await scratch.db.introspection.getTables();
    expect(
      afterRoleScopeColumnsDownTables.find(
        (table) => table.name === 'organization_role_assignments',
      )?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'club_id' })]));

    const schedulesDown = await migrateDownOneStep(scratch.db);
    expect(schedulesDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(
      '0030-shared-rate-limit-counters',
    );
    const afterSchedulesDownTables = await scratch.db.introspection.getTables();
    const afterSchedulesDown = afterSchedulesDownTables.map((t) => t.name);
    expect(afterSchedulesDown).not.toContain('schedules');
    expect(afterSchedulesDown).not.toContain('schedule_venues');
    expect(afterSchedulesDown).not.toContain('schedule_slots');
    expect(afterSchedulesDown).not.toContain('match_schedule_assignments');
    expect(afterSchedulesDown).not.toContain('match_schedule_officials');
    expect(afterSchedulesDown).toContain('fixture_schedules');
    expect(afterSchedulesDown).toContain('fixture_schedule_officials');
    expect(afterSchedulesDownTables.find((table) => table.name === 'fixtures')?.columns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'scheduled_at' })]),
    );

    const sharedCountersDown = await migrateDownOneStep(scratch.db);
    expect(sharedCountersDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(
      '0029-rbac-user-administration',
    );
    const afterSharedCountersDown = (await scratch.db.introspection.getTables()).map((t) => t.name);
    expect(afterSharedCountersDown).not.toContain('shared_rate_limit_counters');

    const rbacDown = await migrateDownOneStep(scratch.db);
    expect(rbacDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(
      '0028-tournament-ruleset-custom-scripts',
    );

    const customScriptsDown = await migrateDownOneStep(scratch.db);
    expect(customScriptsDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(
      '0027-object-metadata-organization-index',
    );

    const afterCustomScriptsDownTables = await scratch.db.introspection.getTables();
    expect(afterCustomScriptsDownTables.map((table) => table.name)).not.toContain(
      'declared_effects',
    );
    expect(
      afterCustomScriptsDownTables.find((table) => table.name === 'tournament_rulesets')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'custom_scripts' })]));

    const objectMetadataIndexDown = await migrateDownOneStep(scratch.db);
    expect(objectMetadataIndexDown.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe('0026-venue-details');

    const venueDetailsDown = await migrateDownOneStep(scratch.db);
    expect(venueDetailsDown.error).toBeUndefined();

    const afterVenueDetailsDownTables = await scratch.db.introspection.getTables();
    expect(
      afterVenueDetailsDownTables.find((table) => table.name === 'venues')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'details' })]));

    const organizationEmblemDown = await migrateDownOneStep(scratch.db);
    expect(organizationEmblemDown.error).toBeUndefined();

    const afterOrganizationEmblemDownTables = await scratch.db.introspection.getTables();
    expect(
      afterOrganizationEmblemDownTables.find((table) => table.name === 'organizations')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'emblem_object_id' })]));

    const personBirthDateDown = await migrateDownOneStep(scratch.db);
    expect(personBirthDateDown.error).toBeUndefined();

    const afterPersonBirthDateDownTables = await scratch.db.introspection.getTables();
    expect(
      afterPersonBirthDateDownTables.find((table) => table.name === 'persons')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'birth_date' })]));

    const entrantAbbreviationsDown = await migrateDownOneStep(scratch.db);
    expect(entrantAbbreviationsDown.error).toBeUndefined();

    const afterEntrantAbbreviationsDownTables = await scratch.db.introspection.getTables();
    expect(
      afterEntrantAbbreviationsDownTables.find((table) => table.name === 'entrants')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'abbreviation' })]));

    const membershipDown = await migrateDownOneStep(scratch.db);
    expect(membershipDown.error).toBeUndefined();

    const afterMembershipDown = (await scratch.db.introspection.getTables()).map(
      (table) => table.name,
    );
    expect(afterMembershipDown).not.toContain('zone_entrants');
    expect(afterMembershipDown).not.toContain('group_entrants');
    expect(afterMembershipDown).toContain('promotion_plans');

    const promotionPlansDown = await migrateDownOneStep(scratch.db);
    expect(promotionPlansDown.error).toBeUndefined();

    const afterPromotionPlansDownTables = await scratch.db.introspection.getTables();
    const afterPromotionPlansDown = afterPromotionPlansDownTables.map((table) => table.name);
    expect(afterPromotionPlansDown).not.toContain('promotion_plans');
    expect(afterPromotionPlansDown).toContain('zones');
    expect(afterPromotionPlansDown).toContain('groups');

    const zoneGroupAndPromotionDown = await migrateDownOneStep(scratch.db);
    expect(zoneGroupAndPromotionDown.error).toBeUndefined();

    const afterZoneGroupAndPromotionDownTables = await scratch.db.introspection.getTables();
    const afterZoneGroupAndPromotionDown = afterZoneGroupAndPromotionDownTables.map(
      (table) => table.name,
    );
    expect(afterZoneGroupAndPromotionDown).not.toContain('zones');
    expect(afterZoneGroupAndPromotionDown).not.toContain('groups');
    expect(
      afterZoneGroupAndPromotionDownTables.find((table) => table.name === 'fixtures')?.columns,
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'zone_id' }),
        expect.objectContaining({ name: 'group_id' }),
      ]),
    );

    const personClubImagesAndNationalityDown = await migrateDownOneStep(scratch.db);
    expect(personClubImagesAndNationalityDown.error).toBeUndefined();

    const afterPersonClubImagesAndNationalityDownTables =
      await scratch.db.introspection.getTables();
    expect(
      afterPersonClubImagesAndNationalityDownTables.find((table) => table.name === 'persons')
        ?.columns,
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'nationality' }),
        expect.objectContaining({ name: 'photo_object_id' }),
      ]),
    );
    expect(
      afterPersonClubImagesAndNationalityDownTables.find((table) => table.name === 'clubs')
        ?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'emblem_object_id' })]));

    const matchRosterMembersDown = await migrateDownOneStep(scratch.db);
    expect(matchRosterMembersDown.error).toBeUndefined();

    const afterMatchRosterMembersDownTables = await scratch.db.introspection.getTables();
    expect(
      afterMatchRosterMembersDownTables.find((table) => table.name === 'match_rosters')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'roster_members' })]));
    expect(
      afterMatchRosterMembersDownTables.find((table) => table.name === 'match_rosters')?.columns,
    ).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'person_ids' })]));

    const matchEventSegmentElapsedSecondsDown = await migrateDownOneStep(scratch.db);
    expect(matchEventSegmentElapsedSecondsDown.error).toBeUndefined();

    const afterSegmentElapsedSecondsDownTables = await scratch.db.introspection.getTables();
    expect(
      afterSegmentElapsedSecondsDownTables.find((table) => table.name === 'match_events')?.columns,
    ).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'segment_elapsed_seconds' })]),
    );

    // 0016 is a data-only backfill (no schema change); its own up/down
    // behavior is exercised separately below, against seeded rows — here it
    // only needs to not error mid-sequence.
    const resultReasonBackfillDown = await migrateDownOneStep(scratch.db);
    expect(resultReasonBackfillDown.error).toBeUndefined();

    const collectorThresholdConsumptionDown = await migrateDownOneStep(scratch.db);
    expect(collectorThresholdConsumptionDown.error).toBeUndefined();

    const afterCollectorThresholdConsumptionDown = (await scratch.db.introspection.getTables()).map(
      (table) => table.name,
    );
    expect(afterCollectorThresholdConsumptionDown).not.toContain('collector_threshold_consumption');

    const matchEventNotesDown = await migrateDownOneStep(scratch.db);
    expect(matchEventNotesDown.error).toBeUndefined();

    const afterMatchEventNotesDownTables = await scratch.db.introspection.getTables();
    expect(
      afterMatchEventNotesDownTables.find((table) => table.name === 'match_events')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'notes' })]));

    const nativeIdentityDown = await migrateDownOneStep(scratch.db);
    expect(nativeIdentityDown.error).toBeUndefined();

    const afterNativeIdentityDownTables = await scratch.db.introspection.getTables();
    const afterNativeIdentityDownTableNames = afterNativeIdentityDownTables.map((t) => t.name);
    expect(afterNativeIdentityDownTableNames).not.toContain('auth_verification_tokens');
    expect(afterNativeIdentityDownTableNames).not.toContain('personal_access_tokens');
    expect(
      afterNativeIdentityDownTables.find((table) => table.name === 'identity_principals')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'password_hash' })]));

    const organizationLocaleDown = await migrateDownOneStep(scratch.db);
    expect(organizationLocaleDown.error).toBeUndefined();

    const afterOrganizationLocaleDownTables = await scratch.db.introspection.getTables();
    expect(
      afterOrganizationLocaleDownTables.find((table) => table.name === 'organizations')?.columns,
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'primary_language' }),
        expect.objectContaining({ name: 'timezone' }),
      ]),
    );

    const objectStorageMetadataDown = await migrateDownOneStep(scratch.db);
    expect(objectStorageMetadataDown.error).toBeUndefined();

    const afterObjectStorageMetadataDown = (await scratch.db.introspection.getTables()).map(
      (table) => table.name,
    );
    expect(afterObjectStorageMetadataDown).not.toContain('object_metadata');

    const communityModuleInstallationDown = await migrateDownOneStep(scratch.db);
    expect(communityModuleInstallationDown.error).toBeUndefined();

    const afterCommunityModuleInstallationDown = (await scratch.db.introspection.getTables()).map(
      (table) => table.name,
    );
    expect(afterCommunityModuleInstallationDown).not.toContain('module_assets');
    expect(afterCommunityModuleInstallationDown).not.toContain('installed_modules');

    const archivedAtDown = await migrateDownOneStep(scratch.db);
    expect(archivedAtDown.error).toBeUndefined();

    const afterArchivedAtDownTables = await scratch.db.introspection.getTables();
    expect(
      afterArchivedAtDownTables.find((table) => table.name === 'tournaments')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'archived_at' })]));

    const participantReportsDown = await migrateDownOneStep(scratch.db);
    expect(participantReportsDown.error).toBeUndefined();

    const afterParticipantReportsDown = (await scratch.db.introspection.getTables()).map(
      (table) => table.name,
    );
    expect(afterParticipantReportsDown).not.toContain('participant_reports');
    expect(afterParticipantReportsDown).not.toContain('report_evidence');

    const displayTokensDown = await migrateDownOneStep(scratch.db);
    expect(displayTokensDown.error).toBeUndefined();

    const afterDisplayTokensDown = (await scratch.db.introspection.getTables()).map(
      (table) => table.name,
    );
    expect(afterDisplayTokensDown).not.toContain('display_tokens');

    const down = await migrateDownOneStep(scratch.db);
    expect(down.error).toBeUndefined();

    const afterCatalogueDownTables = await scratch.db.introspection.getTables();
    const afterDown = afterCatalogueDownTables.map((table) => table.name);
    expect(afterDown).toContain('organizations');
    expect(afterDown).toContain('organization_role_assignments');
    expect(afterDown).toContain('organization_invites');
    expect(afterDown).toContain('match_command_idempotency');
    expect(afterDown).toContain('match_timer_resolutions');
    expect(afterDown).toContain('csv_import_sessions');
    expect(afterDown).toContain('match_rosters');
    expect(
      afterCatalogueDownTables.find((table) => table.name === 'discipline_descriptors')?.columns,
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ name: 'alias' })]));

    const csvImportExportDown = await migrateDownOneStep(scratch.db);
    expect(csvImportExportDown.error).toBeUndefined();

    const afterCsvImportExportDown = (await scratch.db.introspection.getTables()).map(
      (table) => table.name,
    );
    expect(afterCsvImportExportDown).not.toContain('csv_import_sessions');

    const rosterTerminologyDown = await migrateDownOneStep(scratch.db);
    expect(rosterTerminologyDown.error).toBeUndefined();

    const afterRosterTerminologyDown = (await scratch.db.introspection.getTables()).map(
      (table) => table.name,
    );
    expect(afterRosterTerminologyDown).toContain('match_lineups');
    expect(afterRosterTerminologyDown).not.toContain('match_rosters');

    const liveConsoleDown = await migrateDownOneStep(scratch.db);
    expect(liveConsoleDown.error).toBeUndefined();

    const afterLiveConsoleDown = (await scratch.db.introspection.getTables()).map(
      (table) => table.name,
    );
    expect(afterLiveConsoleDown).not.toContain('match_command_idempotency');
    expect(afterLiveConsoleDown).not.toContain('match_timer_resolutions');

    const organizationAccessDown = await migrateDownOneStep(scratch.db);
    expect(organizationAccessDown.error).toBeUndefined();

    const afterOrganizationAccessDown = (await scratch.db.introspection.getTables()).map(
      (table) => table.name,
    );
    expect(afterOrganizationAccessDown).toContain('organizations');
    expect(afterOrganizationAccessDown).not.toContain('organization_role_assignments');
    expect(afterOrganizationAccessDown).not.toContain('organization_invites');

    const initialDown = await migrateDownOneStep(scratch.db);
    expect(initialDown.error).toBeUndefined();

    const afterInitialDown = (await scratch.db.introspection.getTables()).map(
      (table) => table.name,
    );
    for (const table of ['organizations', 'tournaments', 'audit_log', 'outbox_events']) {
      expect(afterInitialDown).not.toContain(table);
    }
  });

  it('0042 adds graph metadata without backfill and removes only unresolved persisted nodes on down', async () => {
    const graphDb = scratch.db as unknown as Kysely<MinimalFixtureGraphSchema>;
    await graphDb.schema
      .createTable('fixtures')
      .addColumn('fixture_id', 'text', (column) => column.primaryKey())
      .addColumn('stage_id', 'text', (column) => column.notNull())
      .addColumn('zone_id', 'text')
      .addColumn('round', 'integer', (column) => column.notNull())
      .addColumn('home_entrant_id', 'text')
      .addColumn('away_entrant_id', 'text')
      .addColumn('created_at', 'text', (column) => column.notNull())
      .execute();
    await graphDb.schema
      .createTable('matches')
      .addColumn('match_id', 'text', (column) => column.primaryKey())
      .addColumn('fixture_id', 'text', (column) => column.notNull())
      .addColumn('result', 'jsonb')
      .execute();
    for (const table of ['match_schedule_assignments', 'match_schedule_officials'] as const) {
      await graphDb.schema
        .createTable(table)
        .addColumn('match_id', 'text', (column) => column.notNull())
        .execute();
    }

    await graphDb
      .insertInto('fixtures')
      .values([
        {
          fixture_id: 'legacy',
          stage_id: 'stage',
          zone_id: 'zone',
          round: 1,
          home_entrant_id: 'home',
          away_entrant_id: 'away',
          created_at: new Date().toISOString(),
        },
        {
          fixture_id: 'persisted-resolved',
          stage_id: 'stage',
          zone_id: 'zone',
          round: 1,
          home_entrant_id: 'home',
          away_entrant_id: 'away',
          created_at: new Date().toISOString(),
        },
        {
          fixture_id: 'persisted-unresolved',
          stage_id: 'stage',
          zone_id: 'zone',
          round: 2,
          home_entrant_id: null,
          away_entrant_id: 'away',
          created_at: new Date().toISOString(),
        },
      ])
      .execute();

    await fixtureGraphSources.up?.(graphDb);
    await sql`UPDATE fixtures SET node_key = 'resolved' WHERE fixture_id = 'persisted-resolved'`.execute(
      graphDb,
    );
    await sql`UPDATE fixtures SET node_key = 'unresolved' WHERE fixture_id = 'persisted-unresolved'`.execute(
      graphDb,
    );
    await graphDb
      .insertInto('matches')
      .values([
        { match_id: 'resolved-match', fixture_id: 'persisted-resolved', result: null },
        { match_id: 'unresolved-match', fixture_id: 'persisted-unresolved', result: null },
      ])
      .execute();
    await graphDb
      .insertInto('match_schedule_assignments')
      .values({ match_id: 'unresolved-match' })
      .execute();
    await graphDb
      .insertInto('match_schedule_officials')
      .values({ match_id: 'unresolved-match' })
      .execute();

    await fixtureGraphSources.down?.(graphDb);

    const fixtures = await graphDb.selectFrom('fixtures').select('fixture_id').execute();
    expect(fixtures.map((fixture) => fixture.fixture_id)).toEqual(
      expect.arrayContaining(['legacy', 'persisted-resolved']),
    );
    expect(fixtures).toHaveLength(2);
    await expect(graphDb.selectFrom('matches').selectAll().execute()).resolves.toHaveLength(1);
    await expect(
      graphDb.selectFrom('match_schedule_assignments').selectAll().execute(),
    ).resolves.toHaveLength(0);
    await expect(
      graphDb.selectFrom('match_schedule_officials').selectAll().execute(),
    ).resolves.toHaveLength(0);
  });

  it('0029 accepts club-admin as an organization role and creates installation_role_assignments', async () => {
    await migrateToLatest(scratch.db);

    await scratch.db
      .insertInto('organizations')
      .values({
        organization_id: '01900000-0000-7000-8000-000000000001',
        alias: 'club-admin-check',
        name: 'Club Admin Check',
        primary_language: 'es',
        timezone: 'UTC',
        created_at: new Date(),
      })
      .execute();
    await scratch.db
      .insertInto('identity_principals')
      .values({
        principal_id: '01900000-0000-7000-8000-000000000002',
        email: 'club-admin-check@example.test',
        created_at: new Date(),
        updated_at: new Date(),
      })
      .execute();

    await expect(
      scratch.db
        .insertInto('organization_role_assignments')
        .values({
          assignment_id: '01900000-0000-7000-8000-000000000003',
          organization_id: '01900000-0000-7000-8000-000000000001',
          principal_id: '01900000-0000-7000-8000-000000000002',
          email: 'club-admin-check@example.test',
          role: 'club-admin',
          status: 'active',
          created_at: new Date(),
          updated_at: new Date(),
          deleted_at: null,
        })
        .execute(),
    ).resolves.toBeDefined();

    await expect(
      scratch.db
        .insertInto('installation_role_assignments')
        .values({
          assignment_id: '01900000-0000-7000-8000-000000000004',
          principal_id: '01900000-0000-7000-8000-000000000002',
          role: 'super-admin',
          status: 'active',
          created_at: new Date(),
          updated_at: new Date(),
          deleted_at: null,
        })
        .execute(),
    ).resolves.toBeDefined();
  });

  it('re-applies cleanly after a down migration', async () => {
    await migrateToLatest(scratch.db);
    await migrateDownOneStep(scratch.db);
    const again = await migrateToLatest(scratch.db);
    expect(again.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(EXPECTED_SCHEMA_VERSION);
  });

  it('preserves roster rows and rewrites legacy capabilities in both directions', async () => {
    await scratch.db.schema
      .createTable('match_lineups')
      .addColumn('match_id', 'uuid', (column) => column.notNull())
      .addColumn('entrant_id', 'uuid', (column) => column.notNull())
      .addColumn('person_ids', 'jsonb', (column) => column.notNull())
      .addColumn('updated_at', 'timestamptz', (column) => column.notNull())
      .execute();
    await scratch.db.schema
      .createTable('match_assignments')
      .addColumn('assignment_id', 'uuid', (column) => column.primaryKey())
      .addColumn('organization_id', 'uuid', (column) => column.notNull())
      .addColumn('subject_id', 'text', (column) => column.notNull())
      .addColumn('match_id', 'uuid')
      .addColumn('stage_id', 'uuid', (column) => column.notNull())
      .addColumn('capabilities', 'jsonb', (column) => column.notNull())
      .addColumn('created_at', 'timestamptz', (column) => column.notNull())
      .execute();

    await scratch.db
      .insertInto('match_assignments')
      .values({
        assignment_id: '00000000-0000-7000-8000-000000000001',
        organization_id: '00000000-0000-7000-8000-000000000010',
        subject_id: 'user:legacy',
        match_id: null,
        stage_id: '00000000-0000-7000-8000-000000000011',
        capabilities: JSON.stringify(['match.record-event', 'match.select-lineup']),
        created_at: new Date('2026-08-03T00:00:00.000Z'),
      })
      .execute();
    const legacyDb = scratch.db as unknown as Kysely<LegacyRosterSchema>;
    await legacyDb
      .insertInto('match_lineups')
      .values({
        match_id: '00000000-0000-7000-8000-000000000002',
        entrant_id: '00000000-0000-7000-8000-000000000003',
        person_ids: JSON.stringify(['00000000-0000-7000-8000-000000000004']),
        updated_at: new Date('2026-08-03T00:00:00.000Z'),
      })
      .execute();

    await rosterTerminology.up(scratch.db);

    const afterUp = (await scratch.db.introspection.getTables()).map((table) => table.name);
    expect(afterUp).toContain('match_rosters');
    expect(afterUp).not.toContain('match_lineups');
    await expect(
      scratch.db.selectFrom('match_rosters').selectAll().execute(),
    ).resolves.toHaveLength(1);
    const assignmentAfterUp = await scratch.db
      .selectFrom('match_assignments')
      .select('capabilities')
      .executeTakeFirstOrThrow();
    expect(assignmentAfterUp.capabilities).toEqual(['match.record-event', 'match.select-roster']);

    if (!rosterTerminology.down) {
      throw new Error('Roster terminology migration must support rollback.');
    }
    await rosterTerminology.down(scratch.db);

    const afterDown = (await scratch.db.introspection.getTables()).map((table) => table.name);
    expect(afterDown).toContain('match_lineups');
    expect(afterDown).not.toContain('match_rosters');
    const assignmentAfterDown = await scratch.db
      .selectFrom('match_assignments')
      .select('capabilities')
      .executeTakeFirstOrThrow();
    expect(assignmentAfterDown.capabilities).toEqual(['match.record-event', 'match.select-lineup']);
  });

  it('backfills an explicit resultReason and reverses only what it added (0076/0016)', async () => {
    await scratch.db.schema
      .createTable('matches')
      .addColumn('match_id', 'uuid', (column) => column.primaryKey())
      .addColumn('result', 'jsonb')
      .execute();

    const legacyDb = scratch.db as unknown as Kysely<MinimalMatchesSchema>;
    const legacyMatchId = '00000000-0000-7000-8000-000000000005';
    const alreadyExplicitMatchId = '00000000-0000-7000-8000-000000000006';
    const otherReasonMatchId = '00000000-0000-7000-8000-000000000007';

    await legacyDb
      .insertInto('matches')
      .values([
        {
          match_id: legacyMatchId,
          result: JSON.stringify({
            sides: [
              { entrantId: 'e-1', statistics: {} },
              { entrantId: 'e-2', statistics: {} },
            ],
          }),
        },
        {
          match_id: alreadyExplicitMatchId,
          result: JSON.stringify({
            sides: [
              { entrantId: 'e-1', statistics: {}, resultReason: 'played' },
              { entrantId: 'e-2', statistics: {}, resultReason: 'played' },
            ],
          }),
        },
        {
          match_id: otherReasonMatchId,
          result: JSON.stringify({
            sides: [
              { entrantId: 'e-1', statistics: {} },
              { entrantId: 'e-2', statistics: {}, resultReason: 'walkover' },
            ],
          }),
        },
      ])
      .execute();

    await resultReasonBackfill.up(scratch.db);

    const afterUp = await scratch.db.selectFrom('matches').select(['match_id', 'result']).execute();
    const sidesOf = (matchId: string): readonly { readonly resultReason?: string }[] =>
      (
        afterUp.find((row) => row.match_id === matchId)?.result as unknown as {
          sides: readonly { readonly resultReason?: string }[];
        } | null
      )?.sides ?? [];

    expect(sidesOf(legacyMatchId).every((side) => side.resultReason === 'played')).toBe(true);
    expect(sidesOf(otherReasonMatchId).map((side) => side.resultReason)).toEqual([
      'played',
      'walkover',
    ]);

    if (!resultReasonBackfill.down) {
      throw new Error('Result reason backfill migration must support rollback.');
    }
    await resultReasonBackfill.down(scratch.db);

    const afterDown = await scratch.db
      .selectFrom('matches')
      .select(['match_id', 'result'])
      .execute();
    const sidesOfDown = (matchId: string): readonly { readonly resultReason?: string }[] =>
      (
        afterDown.find((row) => row.match_id === matchId)?.result as unknown as {
          sides: readonly { readonly resultReason?: string }[];
        } | null
      )?.sides ?? [];

    // Backfilled row reverts to no explicit reason — matches its pre-migration shape.
    expect(sidesOfDown(legacyMatchId).every((side) => side.resultReason === undefined)).toBe(true);
    // A row that already carried an explicit 'played' before `up` ran is
    // indistinguishable from one the migration added it to — `down` strips it
    // too, the documented, accepted limitation of this reversal.
    expect(
      sidesOfDown(alreadyExplicitMatchId).every((side) => side.resultReason === undefined),
    ).toBe(true);
    // A real non-played reason is never touched by `down`.
    expect(sidesOfDown(otherReasonMatchId).map((side) => side.resultReason)).toEqual([
      undefined,
      'walkover',
    ]);
  });

  it('0047 reads existing idempotency rows as completed and keeps pending rows on down', async () => {
    await scratch.db.schema
      .createTable('match_command_idempotency')
      .addColumn('idempotency_key', 'text', (column) => column.primaryKey())
      .addColumn('match_id', 'uuid', (column) => column.notNull())
      .addColumn('operation', 'text', (column) => column.notNull())
      .addColumn('request_fingerprint', 'text', (column) => column.notNull())
      .addColumn('response', 'text', (column) => column.notNull())
      .addColumn('created_at', 'timestamptz', (column) => column.notNull())
      .execute();
    const legacyMatchId = '00000000-0000-7000-8000-000000000008';
    await scratch.db
      .insertInto('match_command_idempotency')
      .values({
        idempotency_key: 'legacy-key',
        match_id: legacyMatchId,
        operation: 'end',
        request_fingerprint: 'f-legacy',
        response: JSON.stringify({ status: 'completed' }),
        created_at: new Date(),
      })
      .execute();

    await idempotencyClaim.up(scratch.db);

    const legacy = await scratch.db
      .selectFrom('match_command_idempotency')
      .select(['idempotency_key', 'response_pending'])
      .where('idempotency_key', '=', 'legacy-key')
      .executeTakeFirstOrThrow();
    expect(Boolean(legacy.response_pending)).toBe(false);

    await scratch.db
      .insertInto('match_command_idempotency')
      .values({
        idempotency_key: 'pending-key',
        match_id: legacyMatchId,
        operation: 'end',
        request_fingerprint: 'f-pending',
        response: JSON.stringify({}),
        response_pending: true,
        created_at: new Date(),
      })
      .execute();

    if (!idempotencyClaim.down) {
      throw new Error('Idempotency claim migration must support rollback.');
    }
    await idempotencyClaim.down(scratch.db);

    // A pending key's command committed; keeping its row stops a retry from applying it again.
    const remaining = await scratch.db
      .selectFrom('match_command_idempotency')
      .select('idempotency_key')
      .orderBy('idempotency_key')
      .execute();
    expect(remaining.map((row) => row.idempotency_key)).toEqual(['legacy-key', 'pending-key']);
    const table = (await scratch.db.introspection.getTables()).find(
      (candidate) => candidate.name === 'match_command_idempotency',
    );
    expect(table?.columns.map((column) => column.name)).not.toContain('response_pending');
  });

  it('0048 gives every club without an alias the alias creation would give, and makes it required', async () => {
    const legacyDb = scratch.db as unknown as Kysely<LegacyClubsSchema>;
    await createMigrator(scratch.db).migrateTo('0047-idempotency-claim');
    const organizationA = '01900000-0000-7000-8000-000000000481';
    const organizationB = '01900000-0000-7000-8000-000000000482';
    for (const [organizationId, alias] of [
      [organizationA, 'org-a'],
      [organizationB, 'org-b'],
    ] as const) {
      await scratch.db
        .insertInto('organizations')
        .values({
          organization_id: organizationId,
          alias,
          name: alias,
          primary_language: 'es',
          timezone: 'UTC',
          created_at: new Date(),
        })
        .execute();
    }
    const clubRow = (
      clubId: string,
      organizationId: string,
      name: string,
      alias: string | null,
      abbreviation: string | null,
      minute: number,
    ) => ({
      club_id: clubId,
      organization_id: organizationId,
      alias,
      name,
      abbreviation,
      emblem_object_id: null,
      created_at: new Date(Date.UTC(2026, 0, 1, 0, minute)),
    });
    await legacyDb
      .insertInto('clubs')
      .values([
        clubRow(
          '01900000-0000-7000-8000-0000000004a1',
          organizationA,
          'Talleres',
          'talleres',
          null,
          1,
        ),
        clubRow('01900000-0000-7000-8000-0000000004a2', organizationA, 'Talleres', null, null, 2),
        clubRow('01900000-0000-7000-8000-0000000004a3', organizationA, '北京俱乐部', null, 'BJ', 3),
        clubRow('01900000-0000-7000-8000-0000000004a4', organizationA, '北京俱乐部', null, null, 4),
        clubRow('01900000-0000-7000-8000-0000000004b1', organizationB, 'Динамо', null, null, 1),
      ])
      .execute();

    await requiredClubAlias.up(scratch.db);

    const aliases = await legacyDb
      .selectFrom('clubs')
      .select(['club_id', 'alias'])
      .orderBy('club_id')
      .execute();
    expect(aliases).toEqual([
      { club_id: '01900000-0000-7000-8000-0000000004a1', alias: 'talleres' },
      { club_id: '01900000-0000-7000-8000-0000000004a2', alias: 'talleres-2' },
      { club_id: '01900000-0000-7000-8000-0000000004a3', alias: 'bj' },
      { club_id: '01900000-0000-7000-8000-0000000004a4', alias: 'club-1' },
      { club_id: '01900000-0000-7000-8000-0000000004b1', alias: 'club-1' },
    ]);

    // Records no alias history: a club given its first alias had no URL to preserve.
    const redirects = await scratch.db.selectFrom('alias_redirects').selectAll().execute();
    expect(redirects).toEqual([]);

    // NOT NULL is enforced.
    await expect(
      legacyDb
        .insertInto('clubs')
        .values(
          clubRow('01900000-0000-7000-8000-0000000004c1', organizationA, 'Nulo', null, null, 9),
        )
        .execute(),
    ).rejects.toThrow();

    // A rerun changes nothing.
    await requiredClubAlias.up(scratch.db);
    const rerun = await legacyDb
      .selectFrom('clubs')
      .select(['club_id', 'alias'])
      .orderBy('club_id')
      .execute();
    expect(rerun).toEqual(aliases);

    if (!requiredClubAlias.down) {
      throw new Error('Required club alias migration must support rollback.');
    }
    await requiredClubAlias.down(scratch.db);
    const afterDown = await legacyDb
      .selectFrom('clubs')
      .select(['club_id', 'alias'])
      .orderBy('club_id')
      .execute();
    expect(afterDown).toEqual(aliases);
    await legacyDb
      .insertInto('clubs')
      .values(clubRow('01900000-0000-7000-8000-0000000004c1', organizationA, 'Nulo', null, null, 9))
      .execute();
  });

  it('0048 backfills a UUID-shaped alias and keeps former club aliases out of the suggestions', async () => {
    await createMigrator(scratch.db).migrateTo('0047-idempotency-claim');
    const legacyDb = scratch.db as unknown as Kysely<LegacyClubsSchema>;
    const organizationId = '01900000-0000-7000-8000-000000000483';
    await scratch.db
      .insertInto('organizations')
      .values({
        organization_id: organizationId,
        alias: 'org-uuid-alias',
        name: 'org-uuid-alias',
        primary_language: 'es',
        timezone: 'UTC',
        created_at: new Date(),
      })
      .execute();
    await legacyDb
      .insertInto('clubs')
      .values([
        {
          club_id: '01900000-0000-7000-8000-0000000004b1',
          organization_id: organizationId,
          alias: '01936f4a-0001-7000-8000-000000000001',
          name: 'Talleres',
          abbreviation: null,
          emblem_object_id: null,
          created_at: new Date(Date.UTC(2026, 0, 1, 0, 1)),
        },
        {
          club_id: '01900000-0000-7000-8000-0000000004b2',
          organization_id: organizationId,
          alias: null,
          name: '北京俱乐部',
          abbreviation: null,
          emblem_object_id: null,
          created_at: new Date(Date.UTC(2026, 0, 1, 0, 2)),
        },
      ])
      .execute();
    // `club-1` was a club's former alias: its inbound links must not reach the club created next.
    await scratch.db
      .insertInto('alias_redirects')
      .values({
        redirect_id: '01900000-0000-7000-8000-0000000004f1',
        organization_id: organizationId,
        scope: 'club',
        old_alias: 'club-1',
        new_alias: 'atenas',
        created_at: new Date(),
      })
      .execute();

    await requiredClubAlias.up(scratch.db);

    const aliases = await legacyDb
      .selectFrom('clubs')
      .select(['club_id', 'alias'])
      .orderBy('club_id')
      .execute();
    expect(aliases).toEqual([
      { club_id: '01900000-0000-7000-8000-0000000004b1', alias: 'talleres' },
      { club_id: '01900000-0000-7000-8000-0000000004b2', alias: 'club-2' },
    ]);
  });

  it('0049 adds a nullable stream_url to matches and removes it on down', async () => {
    await createMigrator(scratch.db).migrateTo('0048-required-club-alias');
    const streamUrlColumn = async () =>
      (await scratch.db.introspection.getTables())
        .find((table) => table.name === 'matches')
        ?.columns.find((column) => column.name === 'stream_url');

    expect(await streamUrlColumn()).toBeUndefined();
    await matchStreamUrl.up(scratch.db);
    expect(await streamUrlColumn()).toEqual(expect.objectContaining({ isNullable: true }));

    await matchStreamUrl.down?.(scratch.db);
    expect(await streamUrlColumn()).toBeUndefined();
  });

  it('0047 applies cleanly after a rollback and the full chain reaches the expected version', async () => {
    await migrateToLatest(scratch.db);
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(EXPECTED_SCHEMA_VERSION);

    const rolledBack = await migrateDownOneStep(scratch.db);
    expect(rolledBack.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.not.toBe(EXPECTED_SCHEMA_VERSION);

    const reapplied = await migrateToLatest(scratch.db);
    expect(reapplied.error).toBeUndefined();
    await expect(readAppliedSchemaVersion(scratch.db)).resolves.toBe(EXPECTED_SCHEMA_VERSION);
  });

  it('refuses 0031-schedules migration when legacy fixture_schedules has null venue_id', async () => {
    const migrator = createMigrator(scratch.db);
    await migrator.migrateTo('0030-shared-rate-limit-counters');

    const orgId = '11111111-1111-7111-8111-111111111111';
    const tournamentId = '22222222-2222-7222-8222-222222222222';
    const seasonId = '33333333-3333-7333-8333-333333333333';
    const stageId = '44444444-4444-7444-8444-444444444444';
    const fixtureId = '55555555-5555-7555-8555-555555555555';
    const scheduleId = '66666666-6666-7666-8666-666666666666';

    await scratch.db
      .insertInto('organizations')
      .values({
        organization_id: orgId,
        alias: 'test-org',
        name: 'Test Org',
        primary_language: 'es',
        timezone: 'UTC',
        created_at: new Date(),
      })
      .execute();

    const descriptorId = '00000000-0000-7000-8000-000000000001';
    await scratch.db
      .insertInto('discipline_descriptors')
      .values({
        descriptor_id: descriptorId,
        version: '1.0.0',
        alias: 'disc-1',
        name: 'Disc 1',
        document: JSON.stringify({}),
        created_at: new Date(),
      })
      .execute();

    await scratch.db
      .insertInto('tournaments')
      .values({
        tournament_id: tournamentId,
        organization_id: orgId,
        descriptor_id: descriptorId,
        descriptor_version: '1.0.0',
        alias: 'tour-1',
        name: 'Tour 1',
        status: 'active',
        created_at: new Date(),
      })
      .execute();

    await scratch.db
      .insertInto('seasons')
      .values({
        season_id: seasonId,
        tournament_id: tournamentId,
        ordinal: 1,
        name: 'Season 1',
        created_at: new Date(),
      })
      .execute();

    await scratch.db
      .insertInto('stages')
      .values({
        stage_id: stageId,
        season_id: seasonId,
        number: 1,
        name: 'Stage 1',
        format: 'round-robin',
        created_at: new Date(),
      })
      .execute();

    await scratch.db
      .insertInto('fixtures')
      .values({
        fixture_id: fixtureId,
        stage_id: stageId,
        round: 1,
        created_at: new Date(),
      })
      .execute();

    await sql`
      INSERT INTO fixture_schedules (fixture_schedule_id, fixture_id, venue_id, starts_at, duration_minutes, published, created_at)
      VALUES (${scheduleId}, ${fixtureId}, NULL, '1700000000000', 60, false, ${new Date()})
    `.execute(scratch.db);

    const result = await migrator.migrateToLatest();
    expect(result.error).toBeDefined();
    expect(String(result.error)).toContain('fixture_schedules row(s) with NULL venue_id');
  });
});

describe('api readiness check (integration)', () => {
  let scratch: ScratchDatabase;

  afterEach(async () => {
    await scratch?.drop();
  });

  it('refuses readiness against an unmigrated database', async () => {
    scratch = await createScratchDatabase('ready-unmigrated');
    const report = await checkReadinessAgainst(scratch.connectionString);
    expect(report.ready).toBe(false);
    expect(report.appliedSchemaVersion).toBeNull();
    expect(report.reason).toMatch(/copalibre migrate/);
  });

  it('reports ready once the schema matches the expected version', async () => {
    scratch = await createMigratedDatabase('ready-migrated');
    if (scratch.dialect === 'sqlite') return;
    const report = await checkReadinessAgainst(scratch.connectionString);
    expect(report).toMatchObject({
      ready: true,
      appliedSchemaVersion: EXPECTED_SCHEMA_VERSION,
      expectedSchemaVersion: EXPECTED_SCHEMA_VERSION,
    });
  });
});
