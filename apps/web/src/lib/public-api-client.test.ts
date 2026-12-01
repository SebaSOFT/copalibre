import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import {
  PublicApiUnavailableError,
  fetchOverview,
  fetchCompletion,
  fetchLive,
  fetchBracket,
  fetchMatchesView,
  fetchMatchReport,
  fetchOrganizationTournaments,
  fetchPublicTableLayouts,
  fetchPublicTableProjection,
  publicTableCsvUrl,
  mapOverviewResponse,
  mapPublicWinnerZones,
  mapLiveResponse,
  mapBracketResponse,
  mapMatchesViewResponse,
  organizationEmblemUrl,
  clubEmblemUrl,
  tournamentEmblemUrl,
} from './public-api-client.js';

describe('public-api-client', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = jest.fn() as unknown as typeof fetch;
    process.env.COPALIBRE_API_INTERNAL_URL = 'http://api.test';
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
    delete process.env.COPALIBRE_API_INTERNAL_URL;
  });

  describe('fetchOverview', () => {
    it('returns parsed json on 200', async () => {
      const mockData = { tournamentAlias: 'test' };
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockData,
      } as unknown as Response);

      const result = await fetchOverview('org1', 'tourney1');
      expect(result).toEqual(mockData);
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/overview',
      );
    });

    it('returns undefined on 404', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as unknown as Response);

      const result = await fetchOverview('org1', 'tourney1');
      expect(result).toBeUndefined();
    });

    it('throws on non-404 failure', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      } as unknown as Response);

      await expect(fetchOverview('org1', 'tourney1')).rejects.toThrow(/500 Internal Server Error/);
    });
  });

  describe('fetchCompletion', () => {
    it('returns parsed json on 200', async () => {
      const mockData = {
        totalMatches: 10,
        resolvedMatches: 6,
        liveMatches: 1,
        scheduledMatches: 3,
        finalizedMatches: 5,
        forfeitedMatches: 1,
        stages: [],
      };
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockData,
      } as unknown as Response);

      const result = await fetchCompletion('org1', 'tourney1');
      expect(result).toEqual(mockData);
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/completion',
      );
    });

    it('returns undefined on 404', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as unknown as Response);

      const result = await fetchCompletion('org1', 'tourney1');
      expect(result).toBeUndefined();
    });

    it('throws on non-404 failure', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      } as unknown as Response);

      await expect(fetchCompletion('org1', 'tourney1')).rejects.toThrow(
        /500 Internal Server Error/,
      );
    });
  });

  describe('fetchLive', () => {
    it('returns parsed json on 200', async () => {
      const mockData = { matches: [] };
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockData,
      } as unknown as Response);

      const result = await fetchLive('org1', 'tourney1');
      expect(result).toEqual(mockData);
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/live',
      );
    });

    it('returns undefined on 404', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as unknown as Response);

      const result = await fetchLive('org1', 'tourney1');
      expect(result).toBeUndefined();
    });

    it('throws on non-404 failure', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      } as unknown as Response);

      await expect(fetchLive('org1', 'tourney1')).rejects.toThrow(/500 Internal Server Error/);
    });
  });

  describe('fetchBracket', () => {
    it('returns parsed json on 200', async () => {
      const mockData = { matches: [] };
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockData,
      } as unknown as Response);

      const result = await fetchBracket('org1', 'tourney1', 1);
      expect(result).toEqual(mockData);
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/stages/1/bracket',
      );
    });

    it('returns undefined on 404', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as unknown as Response);

      const result = await fetchBracket('org1', 'tourney1', '1');
      expect(result).toBeUndefined();
    });

    it('throws on non-404 failure', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      } as unknown as Response);

      await expect(fetchBracket('org1', 'tourney1', 1)).rejects.toThrow(
        /500 Internal Server Error/,
      );
    });
  });

  describe('fetchMatchesView', () => {
    it('reads the unfiltered tournament scope with no query string', async () => {
      const mockData = { matches: [] };
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockData,
      } as unknown as Response);

      const result = await fetchMatchesView('org1', 'tourney1');
      expect(result).toEqual(mockData);
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/matches-view',
      );
    });

    it('combines every given filter into the query string', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ matches: [] }),
      } as unknown as Response);

      await fetchMatchesView('org1', 'tourney1', {
        stageNumber: 2,
        groupId: 'group-1',
        state: 'live',
      });
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/matches-view?stageNumber=2&groupId=group-1&state=live',
      );
    });

    it('returns undefined on 404', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as unknown as Response);

      const result = await fetchMatchesView('org1', 'tourney1');
      expect(result).toBeUndefined();
    });
  });

  describe('mapMatchesViewResponse', () => {
    it('maps every field through, including series and deciding factor', () => {
      const response = {
        matches: [
          {
            matchId: 'm1',
            stageNumber: 1,
            matchNumber: 1,
            round: 1,
            status: 'final',
            homeName: 'Norte',
            homeClubAlias: 'norte',
            awayName: 'Sur',
            awayClubAlias: 'sur',
            homeScore: 2,
            awayScore: 1,
            zoneName: 'Group B',
            homePosition: 1,
            decidingFactorCode: 'head-to-head',
            decidingFactorRule: 2,
            latestEvent: {
              definitionCode: 'goal',
              label: 'Goal',
              labels: { en: 'Goal', es: 'Gol' },
              occurredAt: '2026-08-01T20:15:00.000Z',
            },
          },
        ],
      };
      const result = mapMatchesViewResponse(
        response as unknown as Parameters<typeof mapMatchesViewResponse>[0],
        undefined,
        'es',
      );
      expect(result.matches).toEqual([
        {
          matchId: 'm1',
          stageNumber: 1,
          matchNumber: 1,
          round: 1,
          state: 'final',
          homeName: 'Norte',
          homeAbbreviation: undefined,
          homeClubAlias: 'norte',
          homeScore: 2,
          awayName: 'Sur',
          awayAbbreviation: undefined,
          awayClubAlias: 'sur',
          awayScore: 1,
          clockSeconds: undefined,
          venueName: undefined,
          scheduledAt: undefined,
          latestEvent: {
            definitionCode: 'goal',
            label: 'Gol',
            labels: { en: 'Goal', es: 'Gol' },
            occurredAt: '2026-08-01T20:15:00.000Z',
          },
          zoneName: 'Group B',
          groupName: undefined,
          homePosition: 1,
          awayPosition: undefined,
          series: undefined,
          decidingFactorCode: 'head-to-head',
          decidingFactorRule: 2,
        },
      ]);
    });
  });

  describe('fetchMatchReport', () => {
    it('reads one stage-scoped match report', async () => {
      const mockData = { matchNumber: 3 };
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockData,
      } as unknown as Response);

      expect(await fetchMatchReport('org1', 'tourney1', 2, 3)).toEqual(mockData);
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/stages/2/matches/3',
      );
    });

    it('returns undefined for an unknown report', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as unknown as Response);

      expect(await fetchMatchReport('org1', 'tourney1', 2, 3)).toBeUndefined();
    });
  });
  describe('fetchPublicTableLayouts', () => {
    it('returns parsed json on 200', async () => {
      const mockData = { layouts: [] };
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockData,
      } as unknown as Response);

      const result = await fetchPublicTableLayouts('org1', 'tourney1');
      expect(result).toEqual(mockData);
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/public/tables',
      );
    });

    it('returns undefined on 404', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as unknown as Response);

      expect(await fetchPublicTableLayouts('org1', 'tourney1')).toBeUndefined();
    });
  });

  describe('fetchPublicTableProjection', () => {
    it('reads a tournament-wide layout when no stage number is given', async () => {
      const mockData = { layoutCode: 'top-scorers', rows: [] };
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockData,
      } as unknown as Response);

      const result = await fetchPublicTableProjection('org1', 'tourney1', 'top-scorers');
      expect(result).toEqual(mockData);
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/public/tables/top-scorers',
      );
    });

    it('reads a stage-scoped layout when a stage number is given', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ layoutCode: 'group-standings-default', rows: [] }),
      } as unknown as Response);

      await fetchPublicTableProjection('org1', 'tourney1', 'group-standings-default', 2);
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/stages/2/public/tables/group-standings-default',
      );
    });

    it('reads a tournament-wide layout with clubId when supplied', async () => {
      const mockData = { layoutCode: 'top-scorers', rows: [] };
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockData,
      } as unknown as Response);

      const result = await fetchPublicTableProjection(
        'org1',
        'tourney1',
        'top-scorers',
        undefined,
        'club-123',
      );
      expect(result).toEqual(mockData);
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/public/tables/top-scorers?clubId=club-123',
      );
    });

    it('reads a stage-scoped layout with clubId when supplied', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ layoutCode: 'group-standings-default', rows: [] }),
      } as unknown as Response);

      await fetchPublicTableProjection(
        'org1',
        'tourney1',
        'group-standings-default',
        2,
        'club-123',
      );
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/stages/2/public/tables/group-standings-default?clubId=club-123',
      );
    });

    it('reads layouts with ?club= when an alias filter object is supplied', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ layoutCode: 'top-scorers', rows: [] }),
      } as unknown as Response);

      await fetchPublicTableProjection('org1', 'tourney1', 'top-scorers', undefined, {
        club: 'club-hispano',
      });
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/public/tables/top-scorers?club=club-hispano',
      );

      await fetchPublicTableProjection('org1', 'tourney1', 'group-standings-default', 2, {
        club: 'club-hispano',
        clubId: 'club-123',
      });
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/tournaments/tourney1/stages/2/public/tables/group-standings-default?club=club-hispano',
      );
    });

    it('returns undefined on 404', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as unknown as Response);

      expect(await fetchPublicTableProjection('org1', 'tourney1', 'nonexistent')).toBeUndefined();
    });
  });

  describe('publicTableCsvUrl', () => {
    it('builds a tournament-wide CSV path on the app origin', () => {
      expect(publicTableCsvUrl('org1', 'tourney1', 'top-scorers')).toBe(
        '/api/organizations/org1/tournaments/tourney1/public/tables/top-scorers/csv',
      );
    });

    it('builds a stage-scoped CSV path and retains the club filter', () => {
      expect(publicTableCsvUrl('org1', 'tourney1', 'group-standings-default', 2, 'club-123')).toBe(
        '/api/organizations/org1/tournaments/tourney1/stages/2/public/tables/group-standings-default/csv?clubId=club-123',
      );
      expect(
        publicTableCsvUrl('org1', 'tourney1', 'group-standings-default', 2, {
          club: 'club-hispano',
        }),
      ).toBe(
        '/api/organizations/org1/tournaments/tourney1/stages/2/public/tables/group-standings-default/csv?club=club-hispano',
      );
    });

    it('never carries the server-side API address, whatever it is set to', () => {
      process.env.COPALIBRE_API_INTERNAL_URL = 'http://api:3001';

      const url = publicTableCsvUrl('org1', 'tourney1', 'group-standings-default', 1);

      expect(url.startsWith('/api/organizations/')).toBe(true);
      expect(url).not.toContain('api:3001');
    });
  });

  describe('fetchOrganizationTournaments', () => {
    it('returns parsed json on 200, including the clubs list and organization emblem', async () => {
      const mockData = {
        organizationAlias: 'org1',
        organizationName: 'Org One',
        organizationEmblemObjectId: 'object-1',
        tournaments: [],
        clubs: [{ clubId: 'club-1', name: 'Club One', alias: 'club-one' }],
      };
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockData,
      } as unknown as Response);

      const result = await fetchOrganizationTournaments('org1');
      expect(result).toEqual(mockData);
      expect(fetch).toHaveBeenCalledWith(
        'http://api.test/api/organizations/org1/public/tournaments',
      );
    });

    it('skips a club the API returned without a usable alias, and logs it', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          organizationAlias: 'org1',
          organizationName: 'Org One',
          tournaments: [],
          clubs: [
            { clubId: 'club-1', name: 'Club One', alias: 'club-one' },
            { clubId: 'club-2', name: 'Club Two', alias: 'Not An Alias' },
          ],
        }),
      } as unknown as Response);

      const result = await fetchOrganizationTournaments('org1');

      expect(result?.clubs?.map((club) => club.clubId)).toEqual(['club-1']);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('club club-2'));
      warn.mockRestore();
    });

    it('returns undefined on 404', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as unknown as Response);

      expect(await fetchOrganizationTournaments('unknown-org')).toBeUndefined();
    });
  });

  describe('emblem URL builders', () => {
    it('builds a same-origin organization emblem URL', () => {
      expect(organizationEmblemUrl('liga-mendocina')).toBe(
        '/api/organizations/liga-mendocina/emblem',
      );
    });

    it('builds a same-origin club emblem URL', () => {
      expect(clubEmblemUrl('liga-mendocina', 'club-1')).toBe(
        '/api/organizations/liga-mendocina/clubs/club-1/emblem',
      );
    });

    it('builds a same-origin tournament emblem URL', () => {
      expect(tournamentEmblemUrl('liga-mendocina', 'apertura-2026')).toBe(
        '/api/organizations/liga-mendocina/tournaments/apertura-2026/emblem',
      );
    });
  });

  describe('mapOverviewResponse', () => {
    it('maps correctly', () => {
      const response = {
        organizationAlias: 'org',
        tournamentAlias: 't',
        organizationName: 'Org',
        tournamentName: 'T',
        seasonName: 'S',
        emblemObjectId: 'emblem-123',
        ruleset: { pointsForWin: 3 },
        matches: [
          {
            stageNumber: 1,
            homeName: 'H',
            homeAbbreviation: 'H',
            homeScore: 1,
            homeEntrantId: 'entrant-home',
            awayName: 'A',
            awayAbbreviation: 'A',
            awayScore: 0,
            awayEntrantId: 'entrant-away',
            status: 'completed',
            scheduledAt: '2020',
          },
        ],
        standingsPreview: [
          {
            rank: 1,
            name: 'H',
            abbreviation: 'H',
            statistics: { played: 1, points: 3 },
          },
        ],
      };
      const result = mapOverviewResponse(
        response as unknown as Parameters<typeof mapOverviewResponse>[0],
      );
      expect(result.organizationAlias).toBe('org');
      expect(result.emblemObjectId).toBe('emblem-123');
      expect(result.ruleset).toEqual([
        { dotPath: 'pointsForWin', label: 'Points For Win', value: 3 },
      ]);
      expect(result.matches[0].home.name).toBe('H');
      expect(result.matches[0].home.entrantId).toBe('entrant-home');
      expect(result.matches[0].away.entrantId).toBe('entrant-away');
      expect(result.standings[0].points).toBe(3);
    });

    it('carries a renamed club’s former aliases and omits the field for a club never renamed', () => {
      const response = {
        organizationAlias: 'org',
        tournamentAlias: 't',
        organizationName: 'Org',
        tournamentName: 'T',
        seasonName: 'S',
        ruleset: {},
        matches: [],
        clubs: [
          { clubId: 'club-1', name: 'Hispano', alias: 'hispano', formerAliases: ['club-hispano'] },
          { clubId: 'club-2', name: 'Red Star', alias: 'red-star', formerAliases: [] },
        ],
      };
      const result = mapOverviewResponse(
        response as unknown as Parameters<typeof mapOverviewResponse>[0],
      );
      expect(result.clubs?.[0]?.formerAliases).toEqual(['club-hispano']);
      expect(result.clubs?.[1]).not.toHaveProperty('formerAliases');
    });

    it('carries the structure a card is titled by: node key, round, zone and group', () => {
      const match = {
        matchId: 'match-1',
        stageNumber: 2,
        stageOrdinal: 33,
        matchNumber: 1,
        round: 2,
        nodeKey: 'SE-R2-M1',
        zoneName: 'Copa Oro',
        status: 'scheduled',
      };
      const response = {
        organizationAlias: 'org',
        tournamentAlias: 't',
        ruleset: {},
        matches: [
          match,
          { ...match, matchId: 'match-2', nodeKey: undefined, groupName: 'Grupo A' },
        ],
      };
      const [knockout, group] = mapOverviewResponse(
        response as unknown as Parameters<typeof mapOverviewResponse>[0],
      ).matches;

      expect(knockout).toMatchObject({
        stageOrdinal: 33,
        nodeKey: 'SE-R2-M1',
        round: 2,
        zoneName: 'Copa Oro',
      });
      expect(knockout).not.toHaveProperty('groupName');
      expect(group).toMatchObject({ groupName: 'Grupo A' });
      expect(group).not.toHaveProperty('nodeKey');
    });

    it('localizes hidden podium identities and strips youth identity details', () => {
      const [zone] =
        mapPublicWinnerZones(
          [
            {
              champion: {
                entrantId: 'hidden-adult',
                name: 'Private Person',
                hiddenAtRequest: true,
                publicProfileAvailable: false,
                abbreviation: 'PRI',
                clubId: 'club-private',
                emblemObjectId: 'emblem-private',
              },
              champions: [
                {
                  entrantId: 'hidden-adult',
                  name: 'Private Person',
                  hiddenAtRequest: true,
                  publicProfileAvailable: false,
                  clubId: 'club-private',
                },
              ],
              runnerUp: {
                entrantId: 'youth',
                name: 'Youth Player',
                publicProfileAvailable: false,
                abbreviation: 'YOU',
                clubId: 'club-youth',
                emblemObjectId: 'emblem-youth',
              },
            },
          ],
          'es',
        ) ?? [];

      expect(zone?.champion).toEqual({
        entrantId: 'hidden-adult',
        name: 'Participante oculto por solicitud propia',
        hiddenAtRequest: true,
        publicProfileAvailable: false,
      });
      expect(zone?.champions?.[0]?.name).toBe('Participante oculto por solicitud propia');
      expect(zone?.runnerUp).toEqual({
        entrantId: 'youth',
        name: 'Youth Player',
        publicProfileAvailable: false,
      });
    });

    it.each([
      ['scheduled', 'upcoming'],
      ['in-progress', 'live'],
      ['in_progress', 'live'],
      ['finalized', 'final'],
      ['completed', 'final'],
      ['forfeited', 'final'],
      ['not-required', 'final'],
    ])('maps persisted %s status to %s (forfeited/not-required)', (status, state) => {
      const result = mapOverviewResponse({
        organizationAlias: 'org',
        tournamentAlias: 'cup',
        organizationName: 'Org',
        tournamentName: 'Cup',
        seasonName: '2026',
        ruleset: {},
        matches: [{ stageNumber: 1, status, homeName: 'A', awayName: 'B' }],
      } as Parameters<typeof mapOverviewResponse>[0]);
      expect(result.matches[0].state).toBe(state);
    });

    it('handles missing fields gracefully', () => {
      const response = {
        organizationAlias: 'org',
        tournamentAlias: 't',
        organizationName: 'Org',
        tournamentName: 'T',
        seasonName: 'S',
        ruleset: {},
        matches: [
          {
            stageNumber: 1,
            status: 'pending',
          },
        ],
        standingsPreview: [
          {
            rank: 1,
            name: 'H',
            abbreviation: 'H',
            statistics: {},
          },
        ],
      };
      const result = mapOverviewResponse(
        response as unknown as Parameters<typeof mapOverviewResponse>[0],
      );
      expect(result.matches[0].home.name).toBe('To be determined');
      expect(
        mapOverviewResponse(response as unknown as Parameters<typeof mapOverviewResponse>[0], 'es')
          .matches[0].home.name,
      ).toBe('A definir');
      expect(result.matches[0].startsAt).toBe('');
      expect(result.standings[0].played).toBe(0);
    });

    it('carries the zone of a standings row through, omitting it for a single-table stage', () => {
      const result = mapOverviewResponse({
        organizationAlias: 'org',
        tournamentAlias: 't',
        organizationName: 'Org',
        tournamentName: 'T',
        ruleset: {},
        matches: [],
        standingsPreview: [
          { rank: 1, name: 'A', statistics: { played: 1, points: 3 }, zoneName: 'Liga A' },
          { rank: 1, name: 'B', statistics: { played: 1, points: 3 } },
        ],
      } as unknown as Parameters<typeof mapOverviewResponse>[0]);

      expect(result.standings?.[0]?.zoneName).toBe('Liga A');
      expect(result.standings?.[1] && 'zoneName' in result.standings[1]).toBe(false);
    });

    it('carries the standings grain through, omitting it when the response names none', () => {
      const withoutGrain = mapOverviewResponse({
        organizationAlias: 'org',
        tournamentAlias: 't',
        organizationName: 'Org',
        tournamentName: 'T',
        ruleset: {},
        matches: [],
        standingsPreview: [],
      } as unknown as Parameters<typeof mapOverviewResponse>[0]);
      expect('standingsGrain' in withoutGrain).toBe(false);

      const withGrain = mapOverviewResponse({
        organizationAlias: 'org',
        tournamentAlias: 't',
        organizationName: 'Org',
        tournamentName: 'T',
        ruleset: {},
        matches: [],
        standingsPreview: [],
        standingsGrain: 'series',
      } as unknown as Parameters<typeof mapOverviewResponse>[0]);
      expect(withGrain.standingsGrain).toBe('series');
    });
  });

  describe('mapLiveResponse', () => {
    it.each(['in_progress', 'in-progress'])('maps %s to the public live state', (state) => {
      const response = {
        matches: [
          {
            matchId: 'm1',
            matchNumber: 1,
            state,
            projectionVersion: 2,
            sides: [{ entrantId: 'e1', name: 'A', abbreviation: 'A', score: 1 }],
          },
        ],
      };
      const result = mapLiveResponse(response as unknown as Parameters<typeof mapLiveResponse>[0]);
      expect(result.usingLastKnown).toBe(true);
      expect(result.matches[0].matchId).toBe('m1');
      expect(result.matches[0].sides[0].entrantId).toBe('e1');
      expect(result.matches[0].state).toBe('live');
      expect(result.matches[0].sides[0].state).toBe('live');
    });

    it('keeps a projected possession entrant that participates in the match', () => {
      const response = {
        matches: [
          {
            matchId: 'm1',
            matchNumber: 1,
            state: 'in-progress',
            projectionVersion: 2,
            possessionEntrantId: 'e1',
            sides: [
              { entrantId: 'e1', name: 'A', abbreviation: 'A', score: 1 },
              { entrantId: 'e2', name: 'B', abbreviation: 'B', score: 0 },
            ],
          },
        ],
      };
      const result = mapLiveResponse(response as unknown as Parameters<typeof mapLiveResponse>[0]);
      expect(result.matches[0].possessionEntrantId).toBe('e1');
    });

    it('drops a projected possession entrant that names nobody on the match', () => {
      const response = {
        matches: [
          {
            matchId: 'm1',
            matchNumber: 1,
            state: 'in-progress',
            projectionVersion: 2,
            possessionEntrantId: 'someone-else',
            sides: [
              { entrantId: 'e1', name: 'A', abbreviation: 'A', score: 1 },
              { entrantId: 'e2', name: 'B', abbreviation: 'B', score: 0 },
            ],
          },
        ],
      };
      const result = mapLiveResponse(response as unknown as Parameters<typeof mapLiveResponse>[0]);
      expect(result.matches[0]).not.toHaveProperty('possessionEntrantId');
    });

    it('omits possession entirely when the projection supplies none', () => {
      const response = {
        matches: [
          {
            matchId: 'm1',
            matchNumber: 1,
            state: 'in-progress',
            projectionVersion: 2,
            sides: [{ entrantId: 'e1', name: 'A', abbreviation: 'A', score: 1 }],
          },
        ],
      };
      const result = mapLiveResponse(response as unknown as Parameters<typeof mapLiveResponse>[0]);
      expect(result.matches[0]).not.toHaveProperty('possessionEntrantId');
    });

    it('passes active timed penalties through unchanged', () => {
      const activePenalties = [{ timerId: 't1', entrantId: 'e1', remainingSeconds: 42 }];
      const response = {
        matches: [
          {
            matchId: 'm1',
            matchNumber: 1,
            state: 'in-progress',
            projectionVersion: 2,
            activePenalties,
            sides: [{ entrantId: 'e1', name: 'A', abbreviation: 'A', score: 1 }],
          },
        ],
      };
      const result = mapLiveResponse(response as unknown as Parameters<typeof mapLiveResponse>[0]);
      expect(result.matches[0].activePenalties).toEqual(activePenalties);
    });

    it('omits activePenalties when the projection has none', () => {
      const response = {
        matches: [
          {
            matchId: 'm1',
            matchNumber: 1,
            state: 'in-progress',
            projectionVersion: 2,
            sides: [{ entrantId: 'e1', name: 'A', abbreviation: 'A', score: 1 }],
          },
        ],
      };
      const result = mapLiveResponse(response as unknown as Parameters<typeof mapLiveResponse>[0]);
      expect(result.matches[0]).not.toHaveProperty('activePenalties');
    });

    it('maps structured clock and computes lastUpdatedAt from clock.asOf', () => {
      const response = {
        matches: [
          {
            matchId: 'm1',
            matchNumber: 1,
            state: 'in-progress',
            projectionVersion: 4,
            clock: {
              segmentNumber: 2,
              elapsedSeconds: 185,
              running: true,
              asOf: '2026-04-01T18:03:05.000Z',
            },
            sides: [{ entrantId: 'e1', name: 'A', abbreviation: 'A', score: 1 }],
          },
        ],
      };
      const result = mapLiveResponse(response as unknown as Parameters<typeof mapLiveResponse>[0]);
      expect(result.matches[0]?.clock).toEqual({
        segmentNumber: 2,
        elapsedSeconds: 185,
        running: true,
        asOf: '2026-04-01T18:03:05.000Z',
      });
      expect(result.matches[0]?.clockSeconds).toBe(185);
      expect(result.lastUpdatedAt).toBe('2026-04-01T18:03:05.000Z');
    });
  });

  describe('mapBracketResponse', () => {
    function zoneAt(
      result: ReturnType<typeof mapBracketResponse>,
      index: number,
    ): ReturnType<typeof mapBracketResponse>['zones'][number] {
      const zone = result.zones[index];
      if (zone === undefined) throw new Error(`expected a zone at index ${index}`);
      return zone;
    }

    it('maps correctly for entrant and winner-of / loser-of', () => {
      const response = {
        zones: [
          {
            matches: [
              {
                position: 1,
                round: 1,
                bracket: 'winners',
                status: 'completed',
                slots: [
                  {
                    kind: 'entrant',
                    entrantId: 'entrant-a',
                    name: 'A',
                    abbreviation: 'A',
                    score: 1,
                  },
                  { kind: 'winner-of', matchId: 'WB-R1-M2', score: 0 },
                  { kind: 'loser-of', matchId: 'WB-R1-M3', score: 0 },
                  { kind: 'entrant' }, // missing name
                ],
              },
            ],
          },
        ],
      };
      const result = mapBracketResponse(
        response as unknown as Parameters<typeof mapBracketResponse>[0],
        'A definir',
      );
      const matches = zoneAt(result, 0).matches;
      expect(matches[0].matchNumber).toBe(1);
      expect(matches[0].slots[0]).toEqual({
        kind: 'entrant',
        entrantId: 'entrant-a',
        name: 'A',
        abbreviation: 'A',
        clubId: undefined,
        emblemObjectId: undefined,
      });
      expect(matches[0].slots[1]).toEqual({
        kind: 'winner-of',
        matchId: 'WB-R1-M2',
      });
      expect(matches[0].slots[2]).toEqual({
        kind: 'loser-of',
        matchId: 'WB-R1-M3',
      });
      expect(matches[0].slots[3]).toEqual({
        kind: 'entrant',
        name: 'A definir',
        abbreviation: undefined,
        clubId: undefined,
        emblemObjectId: undefined,
      });
      expect(matches[0].scores).toEqual([1, 0, 0, undefined]);
    });

    it('prefers the wire matchNumber (a real stage-wide ordinal) over the per-round position', () => {
      const response = {
        zones: [
          {
            matches: [
              {
                matchId: 'WB-R2-M1',
                matchNumber: 17,
                position: 1,
                round: 2,
                bracket: 'winners',
                status: 'completed',
                slots: [],
              },
            ],
          },
        ],
      };
      const result = mapBracketResponse(
        response as unknown as Parameters<typeof mapBracketResponse>[0],
        'A definir',
      );
      expect(zoneAt(result, 0).matches[0].matchNumber).toBe(17);
    });

    it('falls back to the per-round position when no persisted match resolved a wire matchNumber', () => {
      const response = {
        zones: [
          {
            matches: [
              {
                matchId: 'WB-R2-M1',
                position: 1,
                round: 2,
                bracket: 'winners',
                status: 'scheduled',
                slots: [],
              },
            ],
          },
        ],
      };
      const result = mapBracketResponse(
        response as unknown as Parameters<typeof mapBracketResponse>[0],
        'A definir',
      );
      expect(zoneAt(result, 0).matches[0].matchNumber).toBe(1);
    });

    it('handles missing matchId for winner/loser', () => {
      const response = {
        zones: [
          {
            matches: [
              {
                position: 1,
                round: 1,
                bracket: 'winners',
                status: 'completed',
                slots: [
                  { kind: 'winner-of', score: 0 },
                  { kind: 'loser-of', score: 0 },
                ],
              },
            ],
          },
        ],
      };
      const result = mapBracketResponse(
        response as unknown as Parameters<typeof mapBracketResponse>[0],
        'A definir',
      );
      const matches = zoneAt(result, 0).matches;
      expect(matches[0].slots[0]).toEqual({ kind: 'winner-of' });
      expect(matches[0].slots[1]).toEqual({ kind: 'loser-of' });
    });

    it('resolves readable positions from exact structural ids without joining their digits', () => {
      const response = {
        zones: [
          {
            matches: [
              {
                matchId: 'WB-R1-M2',
                position: 2,
                round: 1,
                bracket: 'winners',
                status: 'scheduled',
                slots: [],
              },
              {
                matchId: 'WB-R2-M1',
                position: 1,
                round: 2,
                bracket: 'winners',
                status: 'scheduled',
                slots: [
                  { kind: 'winner-of', matchId: 'WB-R1-M2' },
                  { kind: 'loser-of', matchId: '3' },
                ],
              },
            ],
          },
        ],
      };
      const result = mapBracketResponse(
        response as Parameters<typeof mapBracketResponse>[0],
        'A definir',
      );
      expect(zoneAt(result, 0).matches[1]?.slots).toEqual([
        { kind: 'winner-of', matchId: 'WB-R1-M2', matchNumber: 2, round: 1, position: 2 },
        { kind: 'loser-of', matchId: '3', matchNumber: 3 },
      ]);
    });

    it('resolves winner-of/loser-of positions independently per zone', () => {
      const response = {
        zones: [
          {
            zoneId: 'zone-1',
            zoneName: 'Copa de Oro',
            matches: [
              {
                matchId: 'z1-m1',
                position: 1,
                round: 1,
                bracket: 'winners',
                status: 'scheduled',
                slots: [],
              },
              {
                matchId: 'z1-m2',
                position: 1,
                round: 2,
                bracket: 'winners',
                status: 'scheduled',
                slots: [{ kind: 'winner-of', matchId: 'z1-m1' }],
              },
            ],
          },
          {
            zoneId: 'zone-2',
            zoneName: 'Copa de Plata',
            matches: [
              {
                matchId: 'z2-m1',
                position: 1,
                round: 1,
                bracket: 'winners',
                status: 'scheduled',
                slots: [],
              },
              {
                matchId: 'z2-m2',
                position: 1,
                round: 2,
                bracket: 'winners',
                status: 'scheduled',
                slots: [{ kind: 'winner-of', matchId: 'z2-m1' }],
              },
            ],
          },
        ],
      };
      const result = mapBracketResponse(
        response as unknown as Parameters<typeof mapBracketResponse>[0],
        'A definir',
      );
      expect(result.zones).toHaveLength(2);
      expect(zoneAt(result, 0).zoneName).toBe('Copa de Oro');
      expect(zoneAt(result, 0).matches[1]?.slots[0]).toEqual({
        kind: 'winner-of',
        matchId: 'z1-m1',
        matchNumber: 1,
        round: 1,
        position: 1,
      });
      expect(zoneAt(result, 1).zoneName).toBe('Copa de Plata');
      expect(zoneAt(result, 1).matches[1]?.slots[0]).toEqual({
        kind: 'winner-of',
        matchId: 'z2-m1',
        matchNumber: 1,
        round: 1,
        position: 1,
      });
    });
  });

  describe('mapMatchesViewResponse', () => {
    it('preserves homeEntrantId and awayEntrantId when present and omits them when absent', () => {
      const response = {
        matches: [
          {
            matchId: 'm-1',
            stageNumber: 1,
            matchNumber: 1,
            round: 1,
            status: 'upcoming' as const,
            homeEntrantId: 'e-home',
            homeName: 'Talleres',
            awayEntrantId: 'e-away',
            awayName: 'Independiente',
          },
          {
            matchId: 'm-2',
            stageNumber: 1,
            matchNumber: 2,
            round: 1,
            status: 'final' as const,
            homeName: 'San Martín',
            awayName: 'Gimnasia',
          },
        ],
      };

      const result = mapMatchesViewResponse(
        response as unknown as Parameters<typeof mapMatchesViewResponse>[0],
      );

      expect(result.matches[0]?.homeEntrantId).toBe('e-home');
      expect(result.matches[0]?.awayEntrantId).toBe('e-away');
      expect(result.matches[1]).not.toHaveProperty('homeEntrantId');
      expect(result.matches[1]).not.toHaveProperty('awayEntrantId');
    });
  });

  describe('outage handling', () => {
    it('throws PublicApiUnavailableError on network error, 502, and 503 while returning undefined on 404', async () => {
      (global.fetch as jest.MockedFunction<typeof fetch>).mockRejectedValueOnce(
        new TypeError('fetch failed'),
      );
      await expect(fetchOverview('org1', 'tourney1')).rejects.toBeInstanceOf(
        PublicApiUnavailableError,
      );

      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
      } as unknown as Response);
      await expect(fetchOverview('org1', 'tourney1')).rejects.toMatchObject({
        name: 'PublicApiUnavailableError',
        status: 502,
      });

      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
      } as unknown as Response);
      await expect(fetchOverview('org1', 'tourney1')).rejects.toMatchObject({
        name: 'PublicApiUnavailableError',
        status: 503,
      });

      (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as unknown as Response);
      await expect(fetchOverview('org1', 'tourney1')).resolves.toBeUndefined();
    });
  });
});
