import { foldStageOperationalStats } from './stage-listing.js';

describe('foldStageOperationalStats', () => {
  it('marks unseeded stages with zero counts and qualificationPending false', () => {
    const stats = foldStageOperationalStats(['s1', 's2'], [], []);
    expect(stats.get('s1')).toEqual({
      seeded: false,
      resolvedMatches: 0,
      totalMatches: 0,
      unscheduledMatches: 0,
      qualificationPending: false,
    });
    expect(stats.get('s2')).toEqual({
      seeded: false,
      resolvedMatches: 0,
      totalMatches: 0,
      unscheduledMatches: 0,
      qualificationPending: false,
    });
  });

  it('flags qualificationPending only when all source stages are seeded and settled with an unconfirmed plan', () => {
    const pendingWhenSettled = foldStageOperationalStats(
      ['s1', 's2'],
      [
        {
          stageId: 's1',
          allMatches: '4',
          totalMatches: '4',
          resolvedMatches: '4',
          unscheduledMatches: '0',
          unsettledMatches: '0',
        },
      ],
      [{ nextStageId: 's2', sourceStageId: 's1', confirmedResolution: null }],
    );
    expect(pendingWhenSettled.get('s1')).toEqual({
      seeded: true,
      resolvedMatches: 4,
      totalMatches: 4,
      unscheduledMatches: 0,
      qualificationPending: false,
    });
    expect(pendingWhenSettled.get('s2')?.qualificationPending).toBe(true);

    const notPendingWhenUnsettled = foldStageOperationalStats(
      ['s1', 's2'],
      [
        {
          stageId: 's1',
          allMatches: '4',
          totalMatches: '4',
          resolvedMatches: '3',
          unscheduledMatches: '1',
          unsettledMatches: '1',
        },
      ],
      [{ nextStageId: 's2', sourceStageId: 's1', confirmedResolution: null }],
    );
    expect(notPendingWhenUnsettled.get('s2')?.qualificationPending).toBe(false);

    const notPendingWhenConfirmed = foldStageOperationalStats(
      ['s1', 's2'],
      [
        {
          stageId: 's1',
          allMatches: '4',
          totalMatches: '4',
          resolvedMatches: '4',
          unscheduledMatches: '0',
          unsettledMatches: '0',
        },
      ],
      [{ nextStageId: 's2', sourceStageId: 's1', confirmedResolution: { '1': 'e1' } }],
    );
    expect(notPendingWhenConfirmed.get('s2')?.qualificationPending).toBe(false);
  });

  it('clamps invalid or negative database counts safely to zero', () => {
    const stats = foldStageOperationalStats(
      ['s1'],
      [
        {
          stageId: 's1',
          allMatches: 'NaN',
          totalMatches: '-2',
          resolvedMatches: null,
          unscheduledMatches: undefined,
          unsettledMatches: '0',
        },
      ],
      [],
    );
    expect(stats.get('s1')).toEqual({
      seeded: false,
      resolvedMatches: 0,
      totalMatches: 0,
      unscheduledMatches: 0,
      qualificationPending: false,
    });
  });
});
