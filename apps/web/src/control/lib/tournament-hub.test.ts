import type { TournamentCompletionResponse } from '@copalibre/contracts';
import type { StageResponse } from './api-client.js';
import {
  calculateTournamentHubSummary,
  deriveTournamentAttentionItems,
  hasControlCapability,
  resolveStagePrimaryAction,
  resolveStageSecondaryActions,
  resolveTournamentQuickLinks,
} from './tournament-hub.js';

const BASE_STAGE_1: StageResponse = {
  stageId: 'stage-1',
  seasonId: 'season-1',
  number: 1,
  name: 'Fase de grupos',
  format: 'round-robin',
  seeded: true,
  resolvedMatches: 12,
  totalMatches: 18,
  unscheduledMatches: 2,
  qualificationPending: false,
};

const BASE_STAGE_2: StageResponse = {
  stageId: 'stage-2',
  seasonId: 'season-1',
  number: 2,
  name: 'Playoffs',
  format: 'single-elimination',
  seeded: false,
  resolvedMatches: 0,
  totalMatches: 0,
  unscheduledMatches: 0,
  qualificationPending: true,
};

describe('tournament-hub pure derivations', () => {
  it('checks capabilities with unresolved role defaulting to visible', () => {
    expect(hasControlCapability(undefined, 'org.manage-seeding')).toBe(true);
    expect(hasControlCapability('admin', 'org.manage-tournament-lifecycle')).toBe(true);
    expect(hasControlCapability('tournament-admin', 'org.manage-seeding')).toBe(true);
    expect(hasControlCapability('tournament-admin', 'org.manage-tournament-lifecycle')).toBe(false);
    expect(hasControlCapability('referee', 'org.operate-match')).toBe(true);
    expect(hasControlCapability('referee', 'org.manage-seeding')).toBe(false);
    expect(hasControlCapability('viewer', 'org.operate-match')).toBe(false);
  });

  it('derives attention items in strict priority order: live > unseeded > qualification > registrations > unscheduled', () => {
    const items = deriveTournamentAttentionItems({
      organizationAlias: 'liga-mendocina',
      tournamentAlias: 'apertura-2026',
      stages: [BASE_STAGE_2, BASE_STAGE_1],
      liveMatches: 2,
      pendingRegistrations: 3,
      role: 'admin',
    });

    expect(items.map((item) => item.kind)).toEqual([
      'live-matches',
      'unseeded-stage',
      'qualification-pending',
      'pending-registrations',
      'unscheduled-matches',
    ]);
    expect(items[0]).toMatchObject({
      severity: 'live',
      href: '/control/liga-mendocina/live',
      detailValues: { count: 2 },
    });
    expect(items[1]).toMatchObject({
      severity: 'attention',
      href: '/control/liga-mendocina/tournaments/apertura-2026/stages/2/seeding',
      detailValues: { number: 2, name: 'Playoffs' },
    });
    expect(items[2]).toMatchObject({
      severity: 'attention',
      href: '/control/liga-mendocina/tournaments/apertura-2026/stages/2/qualification',
      detailValues: { number: 2, name: 'Playoffs' },
    });
    expect(items[3]).toMatchObject({
      severity: 'attention',
      href: '/control/liga-mendocina/tournaments/apertura-2026/registrations',
      detailValues: { count: 3 },
    });
    expect(items[4]).toMatchObject({
      severity: 'attention',
      href: '/control/liga-mendocina/tournaments/apertura-2026/stages/1/schedule',
      detailValues: { number: 1, name: 'Fase de grupos', count: 2 },
    });
  });

  it('returns empty attention items when all stages are seeded, scheduled, confirmed, and no matches are live or registrations pending', () => {
    const items = deriveTournamentAttentionItems({
      organizationAlias: 'liga-mendocina',
      tournamentAlias: 'apertura-2026',
      stages: [
        { ...BASE_STAGE_1, unscheduledMatches: 0 },
        { ...BASE_STAGE_2, seeded: true, qualificationPending: false, unscheduledMatches: 0 },
      ],
      liveMatches: 0,
      pendingRegistrations: 0,
      role: 'admin',
    });

    expect(items).toEqual([]);
  });

  it('filters attention items by operator role capabilities', () => {
    const refereeItems = deriveTournamentAttentionItems({
      organizationAlias: 'liga-mendocina',
      tournamentAlias: 'apertura-2026',
      stages: [BASE_STAGE_1, BASE_STAGE_2],
      liveMatches: 1,
      pendingRegistrations: 5,
      role: 'referee',
    });
    expect(refereeItems.map((item) => item.kind)).toEqual(['live-matches']);

    const viewerItems = deriveTournamentAttentionItems({
      organizationAlias: 'liga-mendocina',
      tournamentAlias: 'apertura-2026',
      stages: [BASE_STAGE_1, BASE_STAGE_2],
      liveMatches: 1,
      pendingRegistrations: 5,
      role: 'viewer',
    });
    expect(viewerItems).toEqual([]);
  });

  it('resolves context-sensitive stage primary action and secondary tools without duplicating the primary link', () => {
    const unseededPrimary = resolveStagePrimaryAction({
      organizationAlias: 'liga-mendocina',
      tournamentAlias: 'apertura-2026',
      stage: BASE_STAGE_2,
      role: 'admin',
    });
    expect(unseededPrimary.id).toBe('seeding');
    expect(unseededPrimary.href).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/stages/2/seeding',
    );

    const unseededSecondary = resolveStageSecondaryActions({
      organizationAlias: 'liga-mendocina',
      tournamentAlias: 'apertura-2026',
      stage: BASE_STAGE_2,
      primaryActionId: unseededPrimary.id,
      role: 'admin',
    });
    expect(unseededSecondary.map((item) => item.id)).toEqual([
      'hub',
      'zones',
      'schedule',
      'standings',
      'matches',
    ]);

    const qualPrimary = resolveStagePrimaryAction({
      organizationAlias: 'liga-mendocina',
      tournamentAlias: 'apertura-2026',
      stage: { ...BASE_STAGE_2, seeded: true, qualificationPending: true },
      role: 'admin',
    });
    expect(qualPrimary.id).toBe('qualification');

    const seededPrimary = resolveStagePrimaryAction({
      organizationAlias: 'liga-mendocina',
      tournamentAlias: 'apertura-2026',
      stage: BASE_STAGE_1,
      role: 'admin',
    });
    expect(seededPrimary.id).toBe('hub');
    const seededSecondary = resolveStageSecondaryActions({
      organizationAlias: 'liga-mendocina',
      tournamentAlias: 'apertura-2026',
      stage: BASE_STAGE_1,
      primaryActionId: seededPrimary.id,
      role: 'admin',
    });
    expect(seededSecondary.map((item) => item.id)).toEqual([
      'seeding',
      'zones',
      'schedule',
      'standings',
      'matches',
    ]);

    // A viewer gets fallback stage hub primary action and zero restricted secondary links
    const viewerPrimary = resolveStagePrimaryAction({
      organizationAlias: 'liga-mendocina',
      tournamentAlias: 'apertura-2026',
      stage: BASE_STAGE_2,
      role: 'viewer',
    });
    expect(viewerPrimary.id).toBe('hub');
    expect(
      resolveStageSecondaryActions({
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        stage: BASE_STAGE_2,
        primaryActionId: viewerPrimary.id,
        role: 'viewer',
      }),
    ).toEqual([]);
  });

  it('resolves tournament quick links according to operator role', () => {
    expect(
      resolveTournamentQuickLinks({
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        role: 'admin',
      }).map((link) => link.id),
    ).toEqual(['registrations', 'settings', 'ruleset', 'public', 'tv']);

    expect(
      resolveTournamentQuickLinks({
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        role: 'tournament-admin',
      }).map((link) => link.id),
    ).toEqual(['registrations', 'public', 'tv']);

    expect(
      resolveTournamentQuickLinks({
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        role: 'viewer',
      }).map((link) => link.id),
    ).toEqual(['public', 'tv']);
  });

  it('computes tournament hub summary from completion or stage fallbacks', () => {
    const completion: TournamentCompletionResponse = {
      totalMatches: 24,
      resolvedMatches: 15,
      liveMatches: 2,
      scheduledMatches: 7,
      finalizedMatches: 14,
      forfeitedMatches: 1,
      stages: [],
    };
    expect(
      calculateTournamentHubSummary({
        stages: [BASE_STAGE_1, BASE_STAGE_2],
        completion,
        pendingRegistrations: 4,
      }),
    ).toEqual({
      stageCount: 2,
      seededStageCount: 1,
      resolvedMatches: 15,
      totalMatches: 24,
      liveMatches: 2,
      pendingRegistrations: 4,
    });

    // Fallback to stage counts when completion is absent
    expect(
      calculateTournamentHubSummary({
        stages: [BASE_STAGE_1, BASE_STAGE_2],
      }),
    ).toEqual({
      stageCount: 2,
      seededStageCount: 1,
      resolvedMatches: 12,
      totalMatches: 18,
    });

    // Leaves counts undefined when neither completion nor stage counts exist
    expect(
      calculateTournamentHubSummary({
        stages: [
          {
            stageId: 's-1',
            seasonId: 'season-1',
            number: 1,
            name: 'Grupos',
            format: 'round-robin',
            seeded: false,
          },
        ],
      }),
    ).toEqual({
      stageCount: 1,
      seededStageCount: 0,
    });
  });
});
