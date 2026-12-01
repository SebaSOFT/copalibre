import { expectFirstReadFailure } from './resilient-read.test-support.js';
import { render, screen, waitFor } from '@testing-library/react';
import { TournamentHubPage } from './TournamentHubPage.js';
import { withIntl } from '../../i18n/test-support.js';
import type { ControlApiClient } from '../../lib/api-client.js';
import { clearResilientReadCache } from './use-resilient-read.js';

function stubClient(overrides: Partial<ControlApiClient> = {}): ControlApiClient {
  return {
    listStages: () =>
      Promise.resolve([
        {
          stageId: 's-1',
          seasonId: 'season-1',
          number: 1,
          name: 'Fase de grupos',
          format: 'round-robin',
          seeded: true,
        },
        {
          stageId: 's-2',
          seasonId: 'season-1',
          number: 2,
          name: 'Playoffs',
          format: 'single-elimination',
          seeded: false,
        },
      ]),
    ...overrides,
  } as unknown as ControlApiClient;
}

describe('TournamentHubPage', () => {
  beforeEach(() => clearResilientReadCache());

  it('lists every stage with its number, name, format and seeded state, linking to its own hub', async () => {
    render(
      withIntl(
        <TournamentHubPage
          client={stubClient()}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await waitFor(() => screen.getByRole('heading', { level: 1, name: /stages/i }));
    expect(await screen.findByText(/Fase de grupos/)).toBeTruthy();
    expect(screen.getAllByText(/Playoffs/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Seeded')).toBeTruthy();
    expect(screen.getByText('Unseeded')).toBeTruthy();

    const firstLink = screen.getByRole('link', { name: /Open stage 1/i });
    expect(firstLink.getAttribute('href')).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1',
    );
    const secondLink = screen.getByRole('link', { name: /Open stage 2/i });
    expect(secondLink.getAttribute('href')).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/stages/2',
    );
  });

  it('shows an empty message for a tournament with no stages yet', async () => {
    render(
      withIntl(
        <TournamentHubPage
          client={stubClient({ listStages: () => Promise.resolve([]) })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    expect(await screen.findByText('This tournament has no stages yet.')).toBeTruthy();
  });

  it('shows a load-failure message when listStages rejects', async () => {
    render(
      withIntl(
        <TournamentHubPage
          client={stubClient({ listStages: () => Promise.reject(new Error('network down')) })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await expectFirstReadFailure();
  });

  it('keeps the last successful stage list visible and marks it stale when a later read fails', async () => {
    const organizationAlias = 'stale-hub-league';
    const tournamentAlias = 'stale-hub-cup';
    const firstRead = render(
      withIntl(
        <TournamentHubPage
          client={stubClient()}
          organizationAlias={organizationAlias}
          tournamentAlias={tournamentAlias}
        />,
      ),
    );
    await screen.findByRole('link', { name: /Open stage 1: Fase de grupos/ });
    firstRead.unmount();

    const { container } = render(
      withIntl(
        <TournamentHubPage
          client={stubClient({ listStages: () => Promise.reject(new Error('network down')) })}
          organizationAlias={organizationAlias}
          tournamentAlias={tournamentAlias}
        />,
      ),
    );

    expect(await screen.findByRole('link', { name: /Open stage 1: Fase de grupos/ })).toBeTruthy();
    await waitFor(() =>
      expect(container.querySelector('.cl-stale-mark')?.textContent).toContain('Stale'),
    );
  });

  it('enriches the hub with tournament status, completion KPIs, and pending registrations', async () => {
    const client = stubClient({
      listMyOrganizations: async () => [
        {
          organizationId: 'org-1',
          organizationAlias: 'liga-mendocina',
          organizationName: 'Liga Mendocina',
          role: 'admin',
          status: 'active',
          timezone: 'America/Argentina/Mendoza',
        },
      ],
      listActiveTournaments: async () => [
        {
          tournamentId: 'tour-1',
          organizationId: 'org-1',
          alias: 'apertura-2026',
          name: 'Apertura 2026',
          status: 'started',
        },
      ],
      fetchCompletion: async () => ({
        totalMatches: 18,
        resolvedMatches: 12,
        liveMatches: 2,
        scheduledMatches: 4,
        finalizedMatches: 12,
        forfeitedMatches: 0,
        stages: [],
      }),
      listRegistrations: async () => [
        { entrantId: 'e-1', tournamentId: 'tour-1', status: 'pending', displayName: 'Club A' },
      ],
      fetchTournamentSettings: async () => ({
        name: 'Apertura 2026',
        featured: false,
        includesMinors: false,
        showYouthProfiles: false,
      }),
    });

    render(
      withIntl(
        <TournamentHubPage
          client={client}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    expect(await screen.findByRole('heading', { level: 1, name: 'Apertura 2026' })).toBeTruthy();
    expect(await screen.findByText('2 matches live now')).toBeTruthy();
    expect(await screen.findByText('1 pending registration')).toBeTruthy();
    expect(screen.getByTestId('tournament-hub-lifecycle-badge').textContent).toContain('LIVE');
  });

  it('does not query restricted endpoints for a viewer role and degrades cleanly when optional methods throw', async () => {
    let registrationCalls = 0;
    let tournamentListCalls = 0;
    const listRegistrations = async () => {
      registrationCalls += 1;
      return [];
    };
    const listActiveTournaments = async () => {
      tournamentListCalls += 1;
      return [];
    };
    const client = stubClient({
      listMyOrganizations: async () => [
        {
          organizationId: 'org-1',
          organizationAlias: 'liga-mendocina',
          organizationName: 'Liga Mendocina',
          role: 'viewer',
          status: 'active',
          timezone: 'America/Argentina/Mendoza',
        },
      ],
      listRegistrations,
      listActiveTournaments,
      fetchCompletion: () => Promise.reject(new Error('unavailable')),
      fetchTournamentSettings: () => {
        throw new Error('proxy missing');
      },
    });

    render(
      withIntl(
        <TournamentHubPage
          client={client}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    expect(await screen.findByText(/Fase de grupos/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Settings' })).toBeNull());
    expect(registrationCalls).toBe(0);
    expect(tournamentListCalls).toBe(0);
  });
});
