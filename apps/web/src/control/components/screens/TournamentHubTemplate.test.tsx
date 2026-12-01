import { render, screen } from '@testing-library/react';
import { TournamentHubTemplate } from './TournamentHubTemplate.js';
import { withIntl } from '../../i18n/test-support.js';
import type { StageResponse } from '../../lib/api-client.js';

const STAGES: readonly StageResponse[] = [
  {
    stageId: 's-1',
    seasonId: 'season-1',
    number: 1,
    name: 'Fase de grupos',
    format: 'round-robin',
    seeded: true,
    resolvedMatches: 12,
    totalMatches: 18,
    unscheduledMatches: 2,
    qualificationPending: false,
  },
  {
    stageId: 's-2',
    seasonId: 'season-1',
    number: 2,
    name: 'Playoffs',
    format: 'single-elimination',
    seeded: false,
    resolvedMatches: 0,
    totalMatches: 0,
    unscheduledMatches: 0,
    qualificationPending: true,
  },
];

describe('TournamentHubTemplate', () => {
  it('renders KPI strip, lifecycle badge, Needs-Attention strip, and Stage Operational Cards', () => {
    const { container } = render(
      withIntl(
        <TournamentHubTemplate
          completion={{
            totalMatches: 18,
            resolvedMatches: 12,
            liveMatches: 1,
            scheduledMatches: 5,
            finalizedMatches: 12,
            forfeitedMatches: 0,
            stages: [],
          }}
          lifecycle="live"
          organizationAlias="liga-mendocina"
          pendingRegistrations={3}
          role="admin"
          stages={STAGES}
          tournamentAlias="apertura-2026"
          tournamentName="Apertura 2026"
        />,
      ),
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Apertura 2026' })).toBeTruthy();
    expect(screen.getByTestId('tournament-hub-lifecycle-badge').textContent).toContain('LIVE');
    expect(screen.getByRole('link', { name: 'Registrations' }).getAttribute('href')).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/registrations',
    );
    expect(screen.getByRole('link', { name: 'Settings' }).getAttribute('href')).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/settings',
    );
    expect(screen.getByRole('link', { name: 'Ruleset' }).getAttribute('href')).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/ruleset',
    );
    expect(screen.getByRole('link', { name: 'Public' }).getAttribute('href')).toBe(
      '/liga-mendocina/tournaments/apertura-2026',
    );
    expect(screen.getByRole('link', { name: 'TV' }).getAttribute('href')).toBe(
      '/tv/liga-mendocina/tournaments/apertura-2026',
    );

    // Needs-Attention section surfaces priority items
    expect(screen.getByText('1 match live now')).toBeTruthy();
    expect(screen.getByText('Stage 2: Playoffs needs seeding')).toBeTruthy();
    expect(screen.getByText('Stage 2: Playoffs awaits qualification')).toBeTruthy();
    expect(screen.getByText('3 pending registrations')).toBeTruthy();
    expect(screen.getByText('Stage 1: Fase de grupos — 2 unscheduled matches')).toBeTruthy();
    expect(container.querySelector('.cl-tournament-hub__attention-card--live')).not.toBeNull();
    expect(container.querySelector('.cl-tournament-hub__attention-card--attention')).not.toBeNull();

    // Stage progress and direct tool links
    expect(screen.getAllByText('12 / 18 matches').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('No fixtures generated yet.')).toBeTruthy();
    expect(screen.getByText('2 matches unscheduled')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Open stage 1: Fase de grupos' }).getAttribute('href'),
    ).toBe('/control/liga-mendocina/tournaments/apertura-2026/stages/1');
    expect(screen.getByRole('link', { name: 'Open stage' }).getAttribute('href')).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1',
    );
    expect(screen.getAllByRole('link', { name: 'Seed stage' })[0]?.getAttribute('href')).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/stages/2/seeding',
    );
    expect(screen.getAllByRole('link', { name: 'Zones' })[0]?.getAttribute('href')).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1/zones',
    );
    expect(screen.getAllByRole('link', { name: 'Schedule' })[0]?.getAttribute('href')).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1/schedule',
    );
    expect(screen.getAllByRole('link', { name: 'Standings' })[0]?.getAttribute('href')).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1/standings',
    );
    expect(screen.getAllByRole('link', { name: 'Matches' })[0]?.getAttribute('href')).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/matches-view?stageNumber=1',
    );
  });

  it('shows calm all-clear status when no operational items need attention and renders single-stage grid', () => {
    const firstStage = STAGES[0];
    if (!firstStage) throw new Error('Expected stage fixture');
    const { container } = render(
      withIntl(
        <TournamentHubTemplate
          lifecycle="in-progress"
          organizationAlias="liga-mendocina"
          pendingRegistrations={0}
          role="admin"
          stages={[{ ...firstStage, unscheduledMatches: 0 }]}
          tournamentAlias="apertura-2026"
          tournamentName="Apertura 2026"
        />,
      ),
    );

    expect(screen.getByText('All clear — no pending operational actions.')).toBeTruthy();
    expect(container.querySelector('.cl-tournament-hub__attention-list')).toBeNull();
    expect(container.querySelector('.cl-tournament-hub__stage-grid--single')).not.toBeNull();
  });

  it('renders empty message when no stages exist and hides restricted actions for viewer', () => {
    render(
      withIntl(
        <TournamentHubTemplate
          organizationAlias="liga-mendocina"
          role="viewer"
          stages={[]}
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    expect(screen.getByText('This tournament has no stages yet.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Settings' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Registrations' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Public' })).toBeTruthy();
  });
});
