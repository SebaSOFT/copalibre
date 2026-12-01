import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { jest } from '@jest/globals';
import { MatchConsolePage } from '../pages/MatchConsolePage.js';
import { withIntl } from '../../i18n/test-support.js';
import { ControlApiError } from '../../lib/api-client.js';
import type { MatchConsoleApiClient, MatchConsoleResponse } from '../../lib/api-client.js';
import { clearAll } from '../../lib/offline-queue.js';

function mockProjection(overrides: Partial<MatchConsoleResponse> = {}): MatchConsoleResponse {
  return {
    segmentPlan: { addable: [] },
    matchId: 'match-1',
    stageNumber: 1,
    homeEntrantId: 'entrant-home',
    awayEntrantId: 'entrant-away',
    status: 'in-progress',
    result: null,
    liveScores: [
      { entrantId: 'entrant-home', score: 2, statistics: {} },
      { entrantId: 'entrant-away', score: 1, statistics: {} },
    ],
    segments: [
      {
        segmentId: 'seg-1',
        number: 1,
        type: 'half',
        state: 'active',
        elapsedSeconds: 1200,
        durationSeconds: 2700,
      },
    ],
    runningTimers: [],
    events: [
      {
        eventId: 'ev-1',
        sequence: 1,
        definitionCode: 'goal',
        occurredAt: '2026-08-25T19:00:00.000Z',
        segmentId: 'seg-1',
        segmentElapsedSeconds: 600,
        notes: 'Great goal',
      },
    ],
    eventDefinitions: [
      {
        code: 'goal',
        label: 'Goal',
        category: 'positive',
        permittedSegmentTypes: ['half'],
        actorRequirement: 'person',
        payloadSchema: {},
        display: { color: 'var(--cl-state-live)' },
        secondaryActorFields: [],
      },
    ],
    eligiblePersonIds: [],
    rosters: [
      {
        entrantId: 'entrant-home',
        teamName: 'Godoy Cruz',
        members: [{ personId: 'p-1', name: 'Player 1', number: 10, onField: true, roles: [] }],
      },
    ],
    rosterRoles: [],
    eligibleStaffIds: [],
    entrants: [
      { entrantId: 'entrant-home', name: 'Club Atlético' },
      { entrantId: 'entrant-away', name: 'Deportivo Cuyo' },
    ],
    capabilities: [
      'match.control-clock',
      'match.record-event',
      'match.finalize',
      'match.select-roster',
    ],
    projectionVersion: 1,
    ...overrides,
  };
}

function stubClient(projection = mockProjection()): MatchConsoleApiClient {
  return {
    fetchTournamentSettings: () => Promise.resolve({ name: 'Apertura 2026', featured: false }),
    fetchMatchConsole: () => Promise.resolve(projection),
    adjustMatchClock: () =>
      Promise.resolve({ matchId: 'match-1', elapsedSeconds: 1200, segmentId: 'seg-1' }),
    recordMatchEvent: () => Promise.resolve({ eventId: 'ev-2' }),
    finalizeMatch: () => Promise.resolve({ matchId: 'match-1', status: 'completed' }),
    resolveMatchTimer: () => Promise.resolve({ timerId: 't-1' }),
    fetchRosterCandidates: () => Promise.resolve([]),
    saveMatchRoster: () => Promise.resolve({ matchId: 'match-1', rosters: [] }),
  } as unknown as MatchConsoleApiClient;
}

describe('MatchConsolePage', () => {
  // finalize() (and other mutations) write through the durable offline
  // queue (fake-indexeddb, installed globally in jest.setup.cjs), which
  // persists across tests in this file unless cleared — the same reason
  // offline-queue.test.ts clears it before every test of its own.
  beforeEach(async () => {
    await clearAll();
  });

  it('renders within MatchConsoleLayout layout with header, primary workspace, and event detail rail', async () => {
    const { container } = render(
      withIntl(
        <MatchConsolePage
          client={stubClient()}
          matchId="match-1"
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await waitFor(() => screen.getByRole('heading', { level: 1, name: /match operations/i }));
    expect(screen.getByRole('link', { name: 'Apertura 2026' })).toBeDefined();
    expect(screen.getByText('Club Atlético vs Deportivo Cuyo')).toBeDefined();
    expect(container.querySelector('.cl-match-console-screen')).not.toBeNull();
    expect(container.querySelector('.cl-match-console-screen__header')).not.toBeNull();
    expect(container.querySelector('.cl-match-console-screen__workspace')).not.toBeNull();
    expect(container.querySelector('.cl-match-console-screen__primary')).not.toBeNull();
    expect(container.querySelector('.cl-match-console-screen__rail')).not.toBeNull();
    expect(container.querySelector('.cl-match-console-screen__scoreboard')).not.toBeNull();
    expect(screen.getByText('Match operations')).toBeDefined();
    expect(screen.getByText('Event ledger')).toBeDefined();
    expect(screen.getByText('Clock and segment')).toBeDefined();
  });

  it('shows the bracket-context panel, focused on the open match, once expanded', async () => {
    Element.prototype.scrollIntoView = jest.fn();
    const client = {
      ...stubClient(),
      fetchSeeding: () =>
        Promise.resolve({
          stageId: 'stage-1',
          format: 'single-elimination',
          seeds: [],
          zones: [
            {
              matches: [
                {
                  matchId: 'WB-R1-M1',
                  persistedMatchId: 'match-1',
                  bracket: 'winners',
                  round: 1,
                  position: 1,
                  status: 'in-progress',
                  slots: [
                    { kind: 'entrant', entrantId: 'entrant-home' },
                    { kind: 'entrant', entrantId: 'entrant-away' },
                  ],
                },
              ],
            },
          ],
          hasRecordedResults: false,
        }),
    } as unknown as MatchConsoleApiClient;

    render(
      withIntl(
        <MatchConsolePage
          client={client}
          matchId="match-1"
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    const toggle = await screen.findByRole('button', { name: 'Show bracket' });
    fireEvent.click(toggle);

    const focusedNode = await screen.findByText('Round 1, match 1');
    expect(focusedNode.closest('[data-match]')?.getAttribute('data-focused')).toBe('true');
  });

  it('sends no winner derived from a jersey tap; the confirmation defaults to no winner selected', async () => {
    const finalizeMatch = jest.fn(() =>
      Promise.resolve({ matchId: 'match-1', status: 'completed' as const }),
    );
    const client = { ...stubClient(), finalizeMatch } as unknown as MatchConsoleApiClient;

    const { container } = render(
      withIntl(
        <MatchConsolePage
          client={client}
          matchId="match-1"
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );
    await waitFor(() => screen.getByRole('heading', { level: 1, name: /match operations/i }));

    // A jersey tap sets event-attribution state (selectedSide) for an
    // unrelated purpose — who performed the next logged event. It must not
    // leak into the finalize winner.
    fireEvent.click(screen.getByRole('button', { name: 'Player 1' }));

    fireEvent.click(screen.getByRole('button', { name: 'Finalize match' }));

    // The confirmation names the outcome it commits: both entrants and
    // their frozen scores are visible while confirming, before it closes.
    expect(container.querySelector('#finalize-winner-entrant-home')).not.toBeNull();
    expect(container.querySelector('#finalize-winner-entrant-away')).not.toBeNull();

    // The "no winner" option is the default selection; confirm without
    // touching the winner control at all.
    fireEvent.click(screen.getByRole('button', { name: 'Confirm finalization' }));

    // Asserts on every call rather than requiring exactly one: the console
    // also auto-drains the durable queue on mount, independent of this
    // direct confirm flow, which is a pre-existing, unrelated concern to
    // this test's claim (finalize() itself must never derive a winner from
    // JerseyGrid's attribution state).
    await waitFor(() => expect(finalizeMatch.mock.calls.length).toBeGreaterThan(0));
    for (const call of finalizeMatch.mock.calls) {
      const [organizationAlias, tournamentAlias, matchId, request, idempotencyKey] =
        call as unknown as [string, string, string, object, string];
      expect(organizationAlias).toBe('liga-mendocina');
      expect(tournamentAlias).toBe('apertura-2026');
      expect(matchId).toBe('match-1');
      expect(request).not.toHaveProperty('winnerEntrantId');
      expect(typeof idempotencyKey).toBe('string');
      expect(idempotencyKey.length).toBeGreaterThan(0);
    }
  });

  it('sends the explicitly selected winner, independent of any jersey tap', async () => {
    const finalizeMatch = jest.fn(() =>
      Promise.resolve({ matchId: 'match-1', status: 'completed' as const }),
    );
    const client = { ...stubClient(), finalizeMatch } as unknown as MatchConsoleApiClient;

    const { container } = render(
      withIntl(
        <MatchConsolePage
          client={client}
          matchId="match-1"
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );
    await waitFor(() => screen.getByRole('heading', { level: 1, name: /match operations/i }));

    // Attribute an event to the away side...
    fireEvent.click(screen.getByRole('button', { name: 'Player 1' }));

    fireEvent.click(screen.getByRole('button', { name: 'Finalize match' }));
    // ...then explicitly pick the home side as winner in the confirmation —
    // the opposite of what the jersey tap alone would have implied.
    const homeWinnerRadio = container.querySelector('#finalize-winner-entrant-home');
    expect(homeWinnerRadio).not.toBeNull();
    fireEvent.click(homeWinnerRadio as Element);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm finalization' }));

    await waitFor(() => expect(finalizeMatch).toHaveBeenCalledTimes(1));
    const [, , , request] = finalizeMatch.mock.calls[0] as unknown as [
      string,
      string,
      string,
      { winnerEntrantId?: string },
    ];
    expect(request.winnerEntrantId).toBe('entrant-home');
  });

  describe('with the match in progress', () => {
    const segment = (
      number: number,
      state: 'active' | 'pending' | 'completed',
    ): MatchConsoleResponse['segments'][number] => ({
      segmentId: `seg-${number}`,
      number,
      type: 'half',
      state,
      elapsedSeconds: state === 'pending' ? 0 : 1200,
      durationSeconds: 2700,
    });

    async function renderConsole(overrides: Partial<MatchConsoleResponse>) {
      const view = render(
        withIntl(
          <MatchConsolePage
            client={stubClient(mockProjection(overrides))}
            matchId="match-1"
            organizationAlias="liga-mendocina"
            tournamentAlias="apertura-2026"
          />,
        ),
      );
      await waitFor(() => screen.getByRole('heading', { level: 1, name: /match operations/i }));
      return view;
    }

    const primaryButtons = (container: HTMLElement): string[] =>
      [...container.querySelectorAll('button.cl-btn--primary')].map(
        (button) => button.textContent ?? '',
      );

    it('shows the running segment, offers Pause instead of Start, and keeps one primary action', async () => {
      const { container } = await renderConsole({ segments: [segment(1, 'active')] });

      await waitFor(() =>
        expect(container.querySelector('#console-segment')?.textContent).toContain(
          'Half 1 · active',
        ),
      );
      expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Pause' })).toBeDefined();
      expect(screen.getByRole('button', { name: 'End segment' })).toBeDefined();
      expect(primaryButtons(container)).toEqual(['Pause']);
    });

    it('offers Start segment for a segment not started and nothing to pause', async () => {
      const { container } = await renderConsole({ segments: [segment(1, 'pending')] });

      await waitFor(() =>
        expect(container.querySelector('#console-segment')?.textContent).toContain(
          'Half 1 · pending',
        ),
      );
      expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
      expect(primaryButtons(container)).toEqual(['Start segment']);
    });

    it('follows the match to the next segment once one has ended', async () => {
      const { container } = await renderConsole({
        segments: [segment(1, 'completed'), segment(2, 'pending')],
      });

      await waitFor(() =>
        expect(container.querySelector('#console-segment')?.textContent).toContain(
          'Half 2 · pending',
        ),
      );
      expect(primaryButtons(container)).toEqual(['Start segment']);
    });

    it('leaves Finalize as destructive-outline with no clock primary action when every segment has ended', async () => {
      const { container } = await renderConsole({ segments: [segment(1, 'completed')] });

      const finalize = await waitFor(() => screen.getByRole('button', { name: 'Finalize match' }));
      expect(screen.queryByRole('button', { name: 'Start segment' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
      expect(primaryButtons(container)).toEqual([]);
      expect(finalize.classList.contains('cl-btn--destructive-outline')).toBe(true);
    });

    it('says so, and offers no clock, when the match has no segments', async () => {
      const { container } = await renderConsole({ segments: [], events: [] });

      expect(screen.getByText('This match has no segments yet.')).toBeDefined();
      expect(container.querySelector('#console-segment')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Start segment' })).toBeNull();
      expect(primaryButtons(container)).toEqual([]);
      expect(
        screen
          .getByRole('button', { name: 'Finalize match' })
          .classList.contains('cl-btn--destructive-outline'),
      ).toBe(true);
    });

    it('states that no event has been recorded instead of drawing an empty box', async () => {
      const { container } = await renderConsole({ events: [] });

      expect(screen.getByText('No events to show.')).toBeDefined();
      expect(container.querySelector('ol.cl-platform-update-list')).toBeNull();
    });

    it('lists the recorded events when there are some', async () => {
      const { container } = await renderConsole({});

      expect(screen.queryByText('No events to show.')).toBeNull();
      expect(container.querySelectorAll('ol.cl-platform-update-list > li')).toHaveLength(1);
    });
  });

  it('preserves the idempotency key and the selected winner across a rejected finalize, for a retry to resend unchanged', async () => {
    const finalizeMatch = jest
      .fn<() => Promise<{ matchId: string; status: 'completed' }>>()
      .mockRejectedValueOnce(new ControlApiError(409, 'Conflict'))
      .mockResolvedValueOnce({ matchId: 'match-1', status: 'completed' as const });
    const client = { ...stubClient(), finalizeMatch } as unknown as MatchConsoleApiClient;

    const { container } = render(
      withIntl(
        <MatchConsolePage
          client={client}
          matchId="match-1"
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );
    await waitFor(() => screen.getByRole('heading', { level: 1, name: /match operations/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Finalize match' }));
    fireEvent.click(container.querySelector('#finalize-winner-entrant-home') as Element);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm finalization' }));

    await waitFor(() => expect(finalizeMatch).toHaveBeenCalledTimes(1));
    // Rejected: the confirmation stays open rather than closing, so the
    // operator retries the same commit instead of starting over. Waiting
    // for the button itself to re-enable (not just for the API call to have
    // happened) matters here: finalize()'s `finally` block re-enables it
    // asynchronously, after the call this waitFor already observed.
    expect(container.querySelector('#finalize-winner-entrant-home')).not.toBeNull();
    const confirmButton = screen.getByRole('button', {
      name: 'Confirm finalization',
    }) as HTMLButtonElement;
    await waitFor(() => expect(confirmButton.disabled).toBe(false));

    fireEvent.click(confirmButton);
    await waitFor(() => expect(finalizeMatch).toHaveBeenCalledTimes(2));

    const [, , , firstRequest, firstKey] = finalizeMatch.mock.calls[0] as unknown as [
      string,
      string,
      string,
      { winnerEntrantId?: string },
      string,
    ];
    const [, , , secondRequest, secondKey] = finalizeMatch.mock.calls[1] as unknown as [
      string,
      string,
      string,
      { winnerEntrantId?: string },
      string,
    ];
    expect(secondKey).toBe(firstKey);
    expect(secondRequest).toEqual(firstRequest);
    expect(secondRequest.winnerEntrantId).toBe('entrant-home');
  });
});
