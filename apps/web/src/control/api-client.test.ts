import { jest } from '@jest/globals';
import { createControlApiClient, tournamentEmblemUrl } from './lib/api-client.js';
import { ControlApiError, requestText } from './lib/api-client/transport.js';
import { controlSession } from './session/session-store.js';
import { cancelScheduledRenewal } from './session/silent-renewal.js';

function response(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function textResponse(body: string, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
  } as Response;
}

describe('the control API client', () => {
  it('uses installation-wide organization and module administration endpoints', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const client = createControlApiClient({
      fetch: async (input, init) => {
        calls.push({
          url: String(input),
          method: init?.method ?? 'GET',
          ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}),
        });
        return response([]);
      },
    });
    if (
      !client.createOrganization ||
      !client.listInstalledModules ||
      !client.listOutdatedModules ||
      !client.installModule ||
      !client.removeModule ||
      !client.verifyModules
    ) {
      throw new Error('Platform administration methods must be available');
    }

    await client.createOrganization({ alias: 'liga-sur', name: 'Liga Sur' });
    await client.listInstalledModules();
    await client.listOutdatedModules();
    await client.installModule({ alias: 'football', allowUnsatisfiedCapabilities: false });
    await client.removeModule('football');
    await client.verifyModules();

    expect(calls).toEqual([
      { url: '/api/organizations', method: 'POST', body: { alias: 'liga-sur', name: 'Liga Sur' } },
      { url: '/api/admin/modules', method: 'GET' },
      { url: '/api/admin/modules?outdated=true', method: 'GET' },
      {
        url: '/api/admin/modules',
        method: 'POST',
        body: { alias: 'football', allowUnsatisfiedCapabilities: false },
      },
      { url: '/api/admin/modules/football', method: 'DELETE' },
      { url: '/api/admin/modules/verify', method: 'POST' },
    ]);
  });

  it('reads disciplines from the API rather than from a client list', async () => {
    const calls: string[] = [];
    const client = createControlApiClient({
      fetch: async (url) => {
        calls.push(String(url));
        return response([
          {
            descriptorId: 'd-1',
            version: '1.0.0',
            name: { en: 'Football', es: 'Fútbol' },
            description: { en: 'Team discipline' },
            supportedFormats: ['round-robin'],
          },
        ]);
      },
    });

    expect(await client.listDisciplines()).toEqual([
      {
        descriptorId: 'd-1',
        version: '1.0.0',
        name: { en: 'Football', es: 'Fútbol' },
        description: { en: 'Team discipline' },
        supportedFormats: ['round-robin'],
      },
    ]);
    expect(calls).toEqual(['/api/disciplines']);
  });

  it('creates a tournament with the descriptor version and explicit registration toggles', async () => {
    let body = '';
    let authorization: string | null = '';
    let csrf: string | null = '';
    let credentials: RequestCredentials | undefined;
    document.cookie = 'copalibre_csrf=csrf-value-1';
    const client = createControlApiClient({
      fetch: async (_url, init) => {
        body = String(init?.body);
        authorization = new Headers(init?.headers).get('authorization');
        csrf = new Headers(init?.headers).get('x-copalibre-csrf');
        credentials = init?.credentials;
        return response({
          tournamentId: 't-1',
          alias: 'copa-verano',
          name: 'Copa Verano',
          rulesetId: 'r-1',
        });
      },
    });

    await client.createTournament('liga-mendocina', {
      alias: 'copa-verano',
      name: 'Copa Verano',
      descriptorId: 'd-1',
      descriptorVersion: '1.0.0',
      stages: [{ number: 1, format: 'round-robin' }],
      publicRegistration: true,
      requiresCheckIn: true,
      customScripts: [],
    });

    // The session cookie authenticates; the unsafe method echoes the CSRF cookie.
    expect(authorization).toBeNull();
    expect(csrf).toBe('csrf-value-1');
    expect(credentials).toBe('same-origin');
    document.cookie = 'copalibre_csrf=; max-age=0';
    expect(JSON.parse(body)).toMatchObject({
      descriptorVersion: '1.0.0',
      stages: [{ number: 1, format: 'round-robin' }],
      publicRegistration: true,
      requiresCheckIn: true,
    });
  });

  it('sends a segment clock command with its segment and idempotency key', async () => {
    let url = '';
    let body = '';
    let idempotencyKey: string | null = null;
    const client = createControlApiClient({
      fetch: async (input, init) => {
        url = String(input);
        body = String(init?.body ?? '');
        idempotencyKey = new Headers(init?.headers).get('idempotency-key');
        return response({
          matchId: 'match-1',
          status: 'in-progress',
          clockRunning: false,
          runningTimers: [],
        });
      },
    });

    await client.sendMatchCommand(
      'liga-mendocina',
      'apertura-2026',
      'match-1',
      'pause',
      'segment-1',
      'key-1',
    );

    expect(url).toBe(
      '/api/organizations/liga-mendocina/tournaments/apertura-2026/matches/match-1/commands/pause',
    );
    expect(JSON.parse(body)).toEqual({ segmentId: 'segment-1' });
    expect(idempotencyKey).toBe('key-1');
  });

  it('bulk reviews through the batch endpoint that records per-entrant audit rows server-side', async () => {
    let url = '';
    const client = createControlApiClient({
      fetch: async (input) => {
        url = String(input);
        return response({ applied: [], refused: [] });
      },
    });

    await client.bulkReview('liga-mendocina', 'copa-verano', {
      entrantIds: ['e-1'],
      decision: 'accepted',
    });

    expect(url).toBe(
      '/api/organizations/liga-mendocina/tournaments/copa-verano/registrations/bulk-review',
    );
  });

  it('reviews one registration through the per-entrant endpoint', async () => {
    let url = '';
    let body = '';
    const client = createControlApiClient({
      fetch: async (input, init) => {
        url = String(input);
        body = String(init?.body);
        return response({
          entrantId: 'entrant-1',
          tournamentId: 't-1',
          status: 'withdrawn',
        });
      },
    });

    await client.reviewRegistration(
      'liga-mendocina',
      'copa-verano',
      '01800000-0000-7000-8000-000000000001',
      {
        decision: 'withdrawn',
        reason: 'Revoked from registration review',
      },
    );

    expect(url).toBe(
      '/api/organizations/liga-mendocina/tournaments/copa-verano/registrations/01800000-0000-7000-8000-000000000001/review',
    );
    expect(JSON.parse(body)).toEqual({
      decision: 'withdrawn',
      reason: 'Revoked from registration review',
    });
  });

  it('uses the reviewed import/export endpoints and downloads CSV and configuration JSON', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const preview = {
      importId: 'import-1',
      target: 'team' as const,
      status: 'review-ready',
      sourceHash: 'source-hash',
    };
    const client = createControlApiClient({
      fetch: async (url, init) => {
        calls.push({ url: String(url), init });
        if (String(url).includes('/exports/')) return textResponse('stageId,standings\n');
        if (String(url).endsWith('/export')) {
          return response({
            kind: 'copalibre-tournament-configuration',
            schemaVersion: '1.0.0',
            tournament: {},
            ruleset: {},
            seasons: [],
          });
        }
        return response(preview);
      },
    });
    if (
      !client.createCsvImport ||
      !client.fetchCsvImport ||
      !client.commitCsvImport ||
      !client.downloadCsvExport ||
      !client.downloadTournamentConfiguration
    ) {
      throw new Error('CSV client methods must be available');
    }

    await client.createCsvImport('liga-mendocina', 'copa-verano', {
      target: 'team',
      sourceCsv: 'alias,name\nclub-atletico,Club Atletico\n',
    });
    await client.fetchCsvImport(
      'liga-mendocina',
      'copa-verano',
      '01800000-0000-7000-8000-000000000002',
    );
    await client.commitCsvImport(
      'liga-mendocina',
      'copa-verano',
      '01800000-0000-7000-8000-000000000002',
      'source-hash',
    );
    await expect(
      client.downloadCsvExport('liga-mendocina', 'copa-verano', 'standings'),
    ).resolves.toBe('stageId,standings\n');
    await expect(
      client.downloadCsvExport('liga-mendocina', 'copa-verano', 'participants/individual', [
        'displayName',
        'naturalKeyKind',
        'naturalKey',
      ]),
    ).resolves.toBe('stageId,standings\n');
    await expect(
      client.downloadTournamentConfiguration('liga-mendocina', 'copa-verano'),
    ).resolves.toMatchObject({ kind: 'copalibre-tournament-configuration' });

    expect(calls.map((call) => call.url)).toEqual([
      '/api/organizations/liga-mendocina/tournaments/copa-verano/imports',
      '/api/organizations/liga-mendocina/tournaments/copa-verano/imports/01800000-0000-7000-8000-000000000002',
      '/api/organizations/liga-mendocina/tournaments/copa-verano/imports/01800000-0000-7000-8000-000000000002/commit',
      '/api/organizations/liga-mendocina/tournaments/copa-verano/exports/standings',
      '/api/organizations/liga-mendocina/tournaments/copa-verano/exports/participants/individual?excludePersonalData=displayName%2CnaturalKeyKind%2CnaturalKey',
      '/api/organizations/liga-mendocina/tournaments/copa-verano/export',
    ]);
    expect(JSON.parse(String(calls[0]?.init?.body))).toMatchObject({ target: 'team' });
    expect(JSON.parse(String(calls[2]?.init?.body))).toEqual({ sourceHash: 'source-hash' });
    expect(new Headers(calls[3]?.init?.headers).get('authorization')).toBeNull();
    expect(calls[3]?.init?.credentials).toBe('same-origin');
    expect(calls[4]?.init?.credentials).toBe('same-origin');
  });

  it('fetches storage usage for an organization', async () => {
    let requestedUrl = '';
    const client = createControlApiClient({
      fetch: async (input) => {
        requestedUrl = String(input);
        return response({ totalBytes: 104857600, objectCount: 12 });
      },
    });

    if (!client.getStorageUsage) {
      throw new Error('getStorageUsage must be available');
    }

    const usage = await client.getStorageUsage('liga-orbital');
    expect(requestedUrl).toBe('/api/organizations/liga-orbital/storage-usage');
    expect(usage).toEqual({ totalBytes: 104857600, objectCount: 12 });
  });

  it('calls competition, privacy, resource-removal, and object-cleanup endpoints', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const client = createControlApiClient({
      fetch: async (input, init) => {
        calls.push({
          url: String(input),
          method: init?.method ?? 'GET',
          ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}),
        });
        return response({});
      },
    });
    if (
      !client.fetchTournamentSettings ||
      !client.previewTournamentSettings ||
      !client.updateTournamentSettings ||
      !client.listStages ||
      !client.updateStage ||
      !client.previewDeleteStage ||
      !client.deleteStage ||
      !client.renameZone ||
      !client.deleteZone ||
      !client.restoreZone ||
      !client.renameGroup ||
      !client.deleteGroup ||
      !client.restoreGroup ||
      !client.setPersonPublicVisibility ||
      !client.deleteVenue ||
      !client.restoreVenue ||
      !client.listUnreferencedObjects ||
      !client.deleteObject
    ) {
      throw new Error('the tested control client methods must be available');
    }

    await client.fetchTournamentSettings('liga-orbital', 'copa-verano');
    await client.previewTournamentSettings('liga-orbital', 'copa-verano', { region: 'Europe' });
    await client.updateTournamentSettings('liga-orbital', 'copa-verano', { region: 'Europe' });
    await client.listStages('liga-orbital', 'copa-verano');
    await client.updateStage('liga-orbital', 'copa-verano', 1, { name: 'Fase 1' });
    await client.previewDeleteStage('liga-orbital', 'copa-verano', 1);
    await client.deleteStage('liga-orbital', 'copa-verano', 1, 'Fase 1');
    await client.renameZone('liga-orbital', 'copa-verano', 1, 1, { name: 'Zona 1' });
    await client.deleteZone('liga-orbital', 'copa-verano', 1, 1);
    await client.restoreZone('liga-orbital', 'copa-verano', 1, 1);
    await client.renameGroup('liga-orbital', 'copa-verano', 1, 1, 1, { name: 'Grupo A' });
    await client.deleteGroup('liga-orbital', 'copa-verano', 1, 1, 1);
    await client.restoreGroup('liga-orbital', 'copa-verano', 1, 1, 1);
    await client.setPersonPublicVisibility('liga-orbital', 'person-1', true);
    await client.deleteVenue('liga-orbital', 'venue-1');
    await client.restoreVenue('liga-orbital', 'venue-1');
    await client.listUnreferencedObjects('liga-orbital');
    await client.deleteObject('liga-orbital', 'object-1');

    expect(calls).toEqual([
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/settings',
        method: 'GET',
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/settings/preview',
        method: 'POST',
        body: { region: 'Europe' },
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/settings',
        method: 'PUT',
        body: { region: 'Europe' },
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages',
        method: 'GET',
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages/1',
        method: 'PATCH',
        body: { name: 'Fase 1' },
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages/1?dryRun=true',
        method: 'DELETE',
        body: {},
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages/1',
        method: 'DELETE',
        body: { confirmationName: 'Fase 1' },
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages/1/zones/1',
        method: 'PATCH',
        body: { name: 'Zona 1' },
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages/1/zones/1',
        method: 'DELETE',
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages/1/zones/1/restore',
        method: 'POST',
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages/1/zones/1/groups/1',
        method: 'PATCH',
        body: { name: 'Grupo A' },
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages/1/zones/1/groups/1',
        method: 'DELETE',
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages/1/zones/1/groups/1/restore',
        method: 'POST',
      },
      {
        url: '/api/organizations/liga-orbital/persons/person-1/public-visibility',
        method: 'PATCH',
        body: { hiddenFromPublic: true },
      },
      {
        url: '/api/organizations/liga-orbital/venues/venue-1',
        method: 'DELETE',
      },
      {
        url: '/api/organizations/liga-orbital/venues/venue-1/restore',
        method: 'POST',
      },
      {
        url: '/api/organizations/liga-orbital/storage-usage/objects',
        method: 'GET',
      },
      {
        url: '/api/organizations/liga-orbital/storage-usage/objects/object-1',
        method: 'DELETE',
      },
    ]);
  });

  it('previews schedule removal without a body and sends exact-name confirmation on deletion', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const client = createControlApiClient({
      fetch: async (input, init) => {
        calls.push({
          url: String(input),
          method: init?.method ?? 'GET',
          ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}),
        });
        return response({});
      },
    });
    if (!client.deleteSchedule) throw new Error('deleteSchedule must be available');

    await client.deleteSchedule('liga-orbital', 'schedule-1', true);
    await client.deleteSchedule('liga-orbital', 'schedule-1', false, 'Horario de verano');

    expect(calls).toEqual([
      {
        url: '/api/organizations/liga-orbital/schedules/schedule-1?dryRun=true',
        method: 'DELETE',
      },
      {
        url: '/api/organizations/liga-orbital/schedules/schedule-1',
        method: 'DELETE',
        body: { confirmationName: 'Horario de verano' },
      },
    ]);
  });

  it('publishes a tournament through the lifecycle endpoint', async () => {
    const calls: Array<{ url: string; method: string }> = [];
    const client = createControlApiClient({
      fetch: async (input, init) => {
        calls.push({ url: String(input), method: init?.method ?? 'GET' });
        return response({
          tournamentId: 'tournament-1',
          organizationId: 'organization-1',
          alias: 'copa-verano',
          name: 'Copa Verano',
          status: 'published',
        });
      },
    });
    if (!client.publishTournament) throw new Error('publishTournament must be available');

    await expect(client.publishTournament('liga-orbital', 'copa-verano')).resolves.toMatchObject({
      status: 'published',
    });

    expect(calls).toEqual([
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/publish',
        method: 'POST',
      },
    ]);
  });

  it("parses a stage's availableFormats/formatDescriptions through unresolved", async () => {
    const client = createControlApiClient({
      fetch: async () =>
        response([
          {
            stageId: '01890000-0000-7000-8000-000000000001',
            seasonId: '01890000-0000-7000-8000-000000000002',
            number: 1,
            name: 'Fase de grupos',
            format: 'round-robin',
            seeded: false,
            availableFormats: ['round-robin', 'single-elimination'],
            formatDescriptions: {
              'round-robin': 'Every entrant plays every other entrant once',
              'single-elimination': { en: 'Single elimination bracket', es: 'Eliminación directa' },
            },
          },
        ]),
    });
    if (!client.listStages) throw new Error('listStages must be available');

    const stages = await client.listStages('liga-orbital', 'copa-verano');

    expect(stages[0]?.availableFormats).toEqual(['round-robin', 'single-elimination']);
    expect(stages[0]?.formatDescriptions).toEqual({
      'round-robin': 'Every entrant plays every other entrant once',
      'single-elimination': { en: 'Single elimination bracket', es: 'Eliminación directa' },
    });
  });

  it('calls the ruleset-override and stage-configuration editing endpoints', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const client = createControlApiClient({
      fetch: async (input, init) => {
        calls.push({
          url: String(input),
          method: init?.method ?? 'GET',
          ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}),
        });
        return response({});
      },
    });
    if (
      !client.fetchRulesetOverrides ||
      !client.previewRulesetOverrides ||
      !client.updateRulesetOverrides ||
      !client.fetchStageConfiguration ||
      !client.previewStageConfiguration ||
      !client.updateStageConfiguration
    ) {
      throw new Error('ruleset and stage configuration editing client methods must be available');
    }

    await client.fetchRulesetOverrides('liga-orbital', 'copa-verano');
    await client.previewRulesetOverrides('liga-orbital', 'copa-verano', {
      overrides: { 'scoring.pointsPerWin': 4 },
    });
    await client.updateRulesetOverrides('liga-orbital', 'copa-verano', {
      overrides: { 'scoring.pointsPerWin': 4 },
    });
    await client.fetchStageConfiguration('liga-orbital', 'copa-verano', 1);
    await client.previewStageConfiguration('liga-orbital', 'copa-verano', 1, {
      overrides: { 'segments.overtimeEnabled': true },
    });
    await client.updateStageConfiguration('liga-orbital', 'copa-verano', 1, {
      overrides: { 'segments.overtimeEnabled': true },
    });

    expect(calls).toEqual([
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/ruleset-overrides',
        method: 'GET',
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/ruleset-overrides/preview',
        method: 'POST',
        body: { overrides: { 'scoring.pointsPerWin': 4 } },
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/ruleset-overrides',
        method: 'PUT',
        body: { overrides: { 'scoring.pointsPerWin': 4 } },
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages/1/configuration',
        method: 'GET',
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages/1/configuration/preview',
        method: 'POST',
        body: { overrides: { 'segments.overtimeEnabled': true } },
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/stages/1/configuration',
        method: 'PUT',
        body: { overrides: { 'segments.overtimeEnabled': true } },
      },
    ]);
  });

  it('calls the invitation-rescission, identity-unlink and person/team removal endpoints', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const client = createControlApiClient({
      fetch: async (input, init) => {
        calls.push({
          url: String(input),
          method: init?.method ?? 'GET',
          ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}),
        });
        return response({});
      },
    });
    if (
      !client.listPendingInvitations ||
      !client.rescindInvitation ||
      !client.linkParticipantIdentity ||
      !client.unlinkParticipantIdentity ||
      !client.removePerson ||
      !client.removeTeam
    ) {
      throw new Error('participant and access correction client methods must be available');
    }

    await client.listPendingInvitations('liga-orbital');
    await client.rescindInvitation('liga-orbital', 'invite-1');
    await client.linkParticipantIdentity('liga-orbital', 'person-1', {
      email: 'person@example.test',
    });
    await client.unlinkParticipantIdentity('liga-orbital', 'person-1');
    await client.removePerson('liga-orbital', 'copa-verano', 'person-1');
    await client.removeTeam('liga-orbital', 'copa-verano', 'team-1');

    expect(calls).toEqual([
      {
        url: '/api/organizations/liga-orbital/invitations',
        method: 'GET',
      },
      {
        url: '/api/organizations/liga-orbital/invitations/invite-1',
        method: 'DELETE',
      },
      {
        url: '/api/organizations/liga-orbital/participants/person-1/identity-link',
        method: 'POST',
        body: { email: 'person@example.test' },
      },
      {
        url: '/api/organizations/liga-orbital/participants/person-1/identity-link',
        method: 'DELETE',
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/registrations/persons/person-1',
        method: 'DELETE',
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/registrations/teams/team-1',
        method: 'DELETE',
      },
    ]);
  });

  it('builds the internal matches-view query string from whichever filters are given', async () => {
    const calls: string[] = [];
    const client = createControlApiClient({
      fetch: async (input) => {
        calls.push(String(input));
        return response({ matches: [] });
      },
    });
    if (!client.fetchMatchesView) {
      throw new Error('fetchMatchesView must be available');
    }

    await client.fetchMatchesView('liga-orbital', 'copa-verano');
    await client.fetchMatchesView('liga-orbital', 'copa-verano', { state: 'live' });
    await client.fetchMatchesView('liga-orbital', 'copa-verano', {
      stageNumber: 2,
      groupId: 'group-1',
      state: 'final',
    });

    expect(calls).toEqual([
      '/api/organizations/liga-orbital/tournaments/copa-verano/internal-matches-view',
      '/api/organizations/liga-orbital/tournaments/copa-verano/internal-matches-view?state=live',
      '/api/organizations/liga-orbital/tournaments/copa-verano/internal-matches-view?stageNumber=2&groupId=group-1&state=final',
    ]);
  });

  it('maps decidingFactorCode, decidingFactorRule, and localized latestEvent without deprecated decidingFactor', async () => {
    const client = createControlApiClient({
      fetch: async () =>
        response({
          matches: [
            {
              matchId: 'm-1',
              stageNumber: 1,
              matchNumber: 1,
              round: 1,
              status: 'final',
              decidingFactor: 'Rule 2 (Goal average)',
              decidingFactorCode: 'goal-average',
              decidingFactorRule: 2,
              latestEvent: {
                definitionCode: 'goal',
                label: 'Goal',
                labels: { en: 'Goal', es: 'Gol' },
                occurredAt: '2026-08-01T20:15:00.000Z',
              },
            },
          ],
        }),
    });
    const result = await client.fetchMatchesView?.('liga-orbital', 'copa-verano');
    expect(result?.matches[0]).toMatchObject({
      matchId: 'm-1',
      state: 'final',
      decidingFactorCode: 'goal-average',
      decidingFactorRule: 2,
      latestEvent: {
        definitionCode: 'goal',
        label: 'Goal',
        labels: { en: 'Goal', es: 'Gol' },
        occurredAt: '2026-08-01T20:15:00.000Z',
      },
    });
    expect('decidingFactor' in (result?.matches[0] ?? {})).toBe(false);
  });

  it('manages tournament emblems and formats tournament emblem URLs', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const client = createControlApiClient({
      fetch: async (input, init) => {
        calls.push({
          url: String(input),
          method: init?.method ?? 'GET',
          ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}),
        });
        return response({ objectId: 'emblem-1' });
      },
    });

    if (!client.uploadTournamentEmblem || !client.deleteTournamentEmblem) {
      throw new Error('Tournament emblem methods must be available');
    }

    await client.uploadTournamentEmblem('liga-orbital', 'copa-verano', {
      filename: 'emblem.png',
      contentType: 'image/png',
      contentBase64: 'abc',
    });

    await client.deleteTournamentEmblem('liga-orbital', 'copa-verano');

    expect(calls).toEqual([
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/emblem',
        method: 'POST',
        body: {
          filename: 'emblem.png',
          contentType: 'image/png',
          contentBase64: 'abc',
        },
      },
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/emblem',
        method: 'DELETE',
      },
    ]);

    expect(tournamentEmblemUrl('liga-orbital', 'copa-verano')).toBe(
      '/api/organizations/liga-orbital/tournaments/copa-verano/emblem',
    );
    expect(tournamentEmblemUrl('liga-orbital', 'copa-verano', 'https://api.copalibre.test')).toBe(
      'https://api.copalibre.test/api/organizations/liga-orbital/tournaments/copa-verano/emblem',
    );
    expect(
      tournamentEmblemUrl('liga-orbital', 'copa-verano', 'https://api.copalibre.test', 'obj-v7'),
    ).toBe(
      'https://api.copalibre.test/api/organizations/liga-orbital/tournaments/copa-verano/emblem?v=obj-v7',
    );
  });

  it('fetches tournament completion with the session cookie and no Authorization header', async () => {
    const calls: Array<{ url: string; method: string; token?: string; csrf?: string }> = [];
    document.cookie = 'copalibre_csrf=csrf-value-2';
    const client = createControlApiClient({
      fetch: async (input, init) => {
        const headers =
          init?.headers instanceof Headers ? init.headers : new Headers(init?.headers);
        calls.push({
          url: String(input),
          method: init?.method ?? 'GET',
          token: headers.get('authorization') ?? undefined,
          csrf: headers.get('x-copalibre-csrf') ?? undefined,
        });
        return response({
          totalMatches: 10,
          resolvedMatches: 6,
          liveMatches: 2,
          scheduledMatches: 2,
          stages: [],
        });
      },
    });

    const completion = await client.fetchCompletion?.('liga-orbital', 'copa-verano');
    expect(completion).toEqual({
      totalMatches: 10,
      resolvedMatches: 6,
      liveMatches: 2,
      scheduledMatches: 2,
      stages: [],
    });
    expect(calls).toEqual([
      {
        url: '/api/organizations/liga-orbital/tournaments/copa-verano/completion',
        method: 'GET',
        token: undefined,
        // A safe method never carries the CSRF header.
        csrf: undefined,
      },
    ]);
    document.cookie = 'copalibre_csrf=; max-age=0';
  });

  it('recovers requestText from 401 via silent session renewal and retries once', async () => {
    const originalFetch = globalThis.fetch;
    controlSession.write({
      subject: 'p-1',
      scopes: ['copalibre.control'],
      expiresAtMs: Date.now() + 60_000,
      method: 'native',
    });
    const refreshFetch = jest.fn(async () =>
      response({
        subject: 'p-1',
        scopes: ['copalibre.control'],
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        method: 'native',
      }),
    );
    Object.defineProperty(globalThis, 'fetch', { configurable: true, value: refreshFetch });

    try {
      const csvFetch = jest
        .fn<typeof fetch>()
        .mockResolvedValueOnce(textResponse('Unauthorized', 401))
        .mockResolvedValueOnce(textResponse('name,points\nBoca,9\n', 200));

      const body = await requestText(csvFetch, '/api/organizations/liga/tables/standings/csv');

      expect(body).toBe('name,points\nBoca,9\n');
      expect(refreshFetch).toHaveBeenCalledTimes(1);
      expect(csvFetch).toHaveBeenCalledTimes(2);
    } finally {
      Object.defineProperty(globalThis, 'fetch', { configurable: true, value: originalFetch });
      controlSession.clear();
      cancelScheduledRenewal();
    }
  });

  it('throws ControlApiError from requestText when 401 persists without an active session', async () => {
    controlSession.clear();
    const csvFetch = jest
      .fn<typeof fetch>()
      .mockResolvedValueOnce(textResponse('Unauthorized', 401));

    await expect(
      requestText(csvFetch, '/api/organizations/liga/tables/standings/csv'),
    ).rejects.toBeInstanceOf(ControlApiError);
    expect(csvFetch).toHaveBeenCalledTimes(1);
  });
});
