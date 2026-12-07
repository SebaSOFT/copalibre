import type { INestApplication } from '@nestjs/common';
import {
  EnrollmentRepository,
  OrganizationRepository,
  TournamentRepository,
  withTransaction,
} from '@copalibre/persistence';
import {
  buildPublicProjectionsApp,
  seedPublicProjectionTournaments,
  type PublicProjectionsApp,
} from './public-projections.integration-fixtures.js';

let app: INestApplication;
let scratch: PublicProjectionsApp['scratch'];
let organizationId = '';
let request: PublicProjectionsApp['request'];
let publishedTournament: Awaited<
  ReturnType<typeof seedPublicProjectionTournaments>
>['publishedTournament'];
let draftTournament: Awaited<ReturnType<typeof seedPublicProjectionTournaments>>['draftTournament'];

beforeAll(async () => {
  ({ app, scratch, organizationId, request } = await buildPublicProjectionsApp());
  const seeded = await seedPublicProjectionTournaments(scratch, organizationId);
  publishedTournament = seeded.publishedTournament;
  draftTournament = seeded.draftTournament;
});

afterAll(async () => {
  await app?.close();
  await scratch?.drop();
});

describe('GET /api/public/sitemap-catalog', () => {
  it('returns public organizations, aliased clubs, published tournaments, and excludes drafts', async () => {
    const enrollmentRepo = new EnrollmentRepository(scratch.db);
    await withTransaction(scratch.db, async (uow) => {
      const club = await enrollmentRepo.createClub(uow, {
        organizationId,
        name: 'Club Hispano',
        alias: 'club-hispano',
        actor: 'test',
        authorizationContext: 'test',
      });
      const team = await enrollmentRepo.createTeam(uow, {
        organizationId,
        clubId: club.clubId,
        name: 'Hispano A',
        actor: 'test',
        authorizationContext: 'test',
      });
      await enrollmentRepo.registerEntrant(uow, {
        organizationId,
        tournamentId: publishedTournament.tournamentId,
        entrantRef: { kind: 'team', teamId: team.teamId },
        actor: 'test',
        authorizationContext: 'test',
      });
    });

    const response = await request({ method: 'GET', url: '/api/public/sitemap-catalog' });
    expect(response.statusCode).toBe(200);

    const body = response.json() as {
      lastModified?: string;
      organizations: {
        organizationAlias: string;
        updatedAt: string;
        clubs: { alias: string; updatedAt: string }[];
        tournaments: {
          alias: string;
          updatedAt: string;
          clubs: { alias: string; updatedAt: string }[];
        }[];
      }[];
    };

    expect(body.lastModified).toBeTruthy();
    const org = body.organizations.find((item) => item.organizationAlias === 'liga-orbital');
    expect(org).toBeDefined();
    expect(org?.clubs.map((c) => c.alias)).toContain('club-hispano');

    const tournamentAliases = org?.tournaments.map((t) => t.alias) ?? [];
    expect(tournamentAliases).toContain(publishedTournament.alias);
    expect(tournamentAliases).not.toContain(draftTournament.alias);

    const publishedEntry = org?.tournaments.find((t) => t.alias === publishedTournament.alias);
    expect(publishedEntry?.clubs.map((c) => c.alias)).toContain('club-hispano');
  });

  it('advances updatedAt and lastModified when a catalog entity is updated', async () => {
    const before = (
      await request({ method: 'GET', url: '/api/public/sitemap-catalog' })
    ).json() as { lastModified: string };

    // Wait briefly so the new timestamp strictly advances.
    await new Promise((resolve) => setTimeout(resolve, 20));

    const tournamentRepo = new TournamentRepository(scratch.db);
    const orgRepo = new OrganizationRepository(scratch.db);
    await withTransaction(scratch.db, async (uow) => {
      await tournamentRepo.renameTournament(uow, {
        tournamentId: publishedTournament.tournamentId,
        organizationId,
        name: 'Renamed Public Cup',
        actor: 'test',
        authorizationContext: 'test',
      });
      await orgRepo.updateSettings(uow, organizationId, {
        name: 'Liga Orbital Renovada',
        actor: 'test',
        authorizationContext: 'test',
      });
    });

    const after = (await request({ method: 'GET', url: '/api/public/sitemap-catalog' })).json() as {
      lastModified: string;
    };

    expect(Date.parse(after.lastModified)).toBeGreaterThan(Date.parse(before.lastModified));
  });
});
