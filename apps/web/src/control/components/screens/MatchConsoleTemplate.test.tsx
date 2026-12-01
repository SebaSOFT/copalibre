import { jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import { withIntl } from '../../i18n/test-support.js';
import type { ConsoleEventDefinition, MatchConsoleResponse } from '../../lib/api-client.js';
import { ORG, TOURNAMENT, consoleProjection, ids, storyClient } from '../screen-story-fixtures.js';
import { MatchConsoleTemplate } from './MatchConsoleTemplate.js';
import { dispatchMatchConsoleShortcut } from './match-console-model.js';

type Projection = MatchConsoleResponse;

const regulation = { type: 'half', typeLabel: 'Half', count: 2, maximum: 2 };

function renderConsole(projection: Projection, onAddSegment = jest.fn<(type: string) => void>()) {
  render(
    withIntl(
      <MatchConsoleTemplate
        api={storyClient({})}
        finalizing={false}
        lastSyncedAt={undefined}
        matchId={ids.match}
        onAddSegment={onAddSegment}
        onCorrectClock={() => undefined}
        onCancelFinalize={() => undefined}
        onDismissMutation={() => undefined}
        onFinalize={async () => true}
        onIssueClockCommand={() => undefined}
        onReopenSegment={() => undefined}
        onRecordEvent={() => undefined}
        onResolveTimer={() => undefined}
        onRosterSaved={() => undefined}
        online
        organizationAlias={ORG}
        pendingMutations={[]}
        projection={projection}
        stale={false}
        status={{ kind: 'ready' }}
        tournamentAlias={TOURNAMENT}
        tournamentName="Apertura 2026"
      />,
    ),
  );
  return onAddSegment;
}

function clockCard(): HTMLElement {
  const heading = screen.getByRole('heading', { name: 'Clock and segment' });
  const card = heading.closest('.cl-card');
  if (!(card instanceof HTMLElement)) throw new Error('clock card not found');
  return card;
}

describe('MatchConsoleTemplate clock card', () => {
  it('a forfeited match offers no clock action and no time correction', () => {
    renderConsole({
      ...consoleProjection,
      status: 'forfeited',
      events: [],
    });

    expect(screen.queryByLabelText('Time (mm:ss)')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Correct' })).toBeNull();
    expect(clockCard().querySelector('.cl-clock-commands')).toBeNull();
  });

  it('a scheduled match with no segments says what Start creates and offers Start match', () => {
    renderConsole({
      ...consoleProjection,
      status: 'scheduled',
      segments: [],
      events: [],
      segmentPlan: { regulation, addable: [{ type: 'half', typeLabel: 'Half', withinPlan: true }] },
    });

    expect(clockCard().textContent).toContain('Start creates 2 Half segments');
    expect(clockCard().querySelector('button')?.textContent).toBe('Start match');
    expect(screen.queryByRole('button', { name: 'Add segment' })).toBeNull();
  });

  it('a scheduled match whose discipline has no segment type offers no Start', () => {
    renderConsole({
      ...consoleProjection,
      status: 'scheduled',
      segments: [],
      events: [],
      segmentPlan: { addable: [] },
    });

    expect(clockCard().textContent).toContain('This match has no segments yet.');
    expect(clockCard().querySelector('button')).toBeNull();
  });

  it('an in-progress match offers Add segment, and submits the type it shows', () => {
    const onAddSegment = renderConsole({
      ...consoleProjection,
      status: 'in-progress',
      segmentPlan: {
        regulation,
        addable: [
          { type: 'half', typeLabel: 'Half', withinPlan: true },
          { type: 'extra-time', typeLabel: 'Extra time', withinPlan: true },
        ],
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Add segment' }));

    expect(onAddSegment).toHaveBeenCalledWith('half');
  });

  it('labels an addition outside the plan in the choice the operator sees', () => {
    renderConsole({
      ...consoleProjection,
      status: 'in-progress',
      segmentPlan: {
        regulation: { type: 'set', typeLabel: 'Set', count: 2, maximum: 3 },
        addable: [{ type: 'set', typeLabel: 'Set', withinPlan: false }],
      },
    });

    expect(clockCard().textContent).toContain('Set (outside the plan)');
  });

  it('an in-progress match with no segments offers Add segment beside Finalize, with no clock command', () => {
    renderConsole({
      ...consoleProjection,
      status: 'in-progress',
      segments: [],
      events: [],
      segmentPlan: {
        regulation,
        addable: [{ type: 'half', typeLabel: 'Half', withinPlan: true }],
      },
    });

    expect(clockCard().textContent).toContain('This match has no segments yet.');
    expect(screen.getByRole('button', { name: 'Add segment' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start match' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Finalize match' })).toBeTruthy();
  });

  it('localizes known segment type slugs and unknown slugs in segment options and heading', () => {
    renderConsole({
      ...consoleProjection,
      segments: [
        {
          segmentId: 'seg-ot',
          type: 'overtime',
          number: 1,
          state: 'active',
          elapsedSeconds: 45,
          durationSeconds: 300,
        },
      ],
      segmentPlan: {
        regulation,
        addable: [{ type: 'custom-shootout', withinPlan: true }],
      },
    });

    expect(clockCard().textContent).toContain('Overtime 1 · active');
    expect(clockCard().textContent).toContain('custom-shootout');
  });

  it('handles guarded control-table shortcuts without firing inside editable inputs', () => {
    const onIssueClockCommand = jest.fn();
    const onRecordEvent = jest.fn();
    render(
      withIntl(
        <MatchConsoleTemplate
          api={storyClient({})}
          finalizing={false}
          lastSyncedAt={undefined}
          matchId={ids.match}
          onAddSegment={() => undefined}
          onCorrectClock={() => undefined}
          onCancelFinalize={() => undefined}
          onDismissMutation={() => undefined}
          onFinalize={async () => true}
          onIssueClockCommand={onIssueClockCommand}
          onReopenSegment={() => undefined}
          onRecordEvent={onRecordEvent}
          onResolveTimer={() => undefined}
          onRosterSaved={() => undefined}
          online
          organizationAlias={ORG}
          pendingMutations={[]}
          projection={consoleProjection}
          stale={false}
          status={{ kind: 'ready' }}
          tournamentAlias={TOURNAMENT}
          tournamentName="Apertura 2026"
        />,
      ),
    );

    // Horizontal scoreboard renders numeric scores alongside entrant names.
    const scoreboard = document.querySelector('.cl-match-console-screen__scoreboard-strip');
    expect(scoreboard).not.toBeNull();
    expect(scoreboard?.textContent).toContain('—');

    // Spacebar inside the log textarea or time input is ignored.
    const timeInput = screen.getByLabelText('Time (mm:ss)');
    fireEvent.keyDown(timeInput, { key: ' ', code: 'Space' });
    fireEvent.keyDown(timeInput, { key: '1' });
    expect(onIssueClockCommand).not.toHaveBeenCalled();
    expect(onRecordEvent).not.toHaveBeenCalled();

    // Spacebar on the document triggers the primary clock action; '1' triggers the first event; 'Escape' clears selection.
    fireEvent.keyDown(document.body, { key: ' ', code: 'Space' });
    expect(onIssueClockCommand).toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: '1' });
    expect(onRecordEvent).toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: 'Escape' });
  });

  it('supports multi-entrant scoreboard fallback and all keyboard shortcut guard branches', () => {
    renderConsole({
      ...consoleProjection,
      liveScores: [
        { entrantId: 'missing-1', score: 3, statistics: {} },
        { entrantId: 'missing-2', score: 2, statistics: {} },
        { entrantId: 'missing-3', score: 1, statistics: {} },
      ],
    });
    const strip = document.querySelector('.cl-match-console-screen__scoreboard-strip--multi');
    expect(strip).not.toBeNull();

    const onClockAction = jest.fn();
    const onClearSelection = jest.fn();
    const onRecordEvent = jest.fn();
    const definition = consoleProjection.eventDefinitions[0] as ConsoleEventDefinition;

    const dispatch = (
      eventInit: KeyboardEventInit,
      target: HTMLElement | null = document.body,
      overrides: Partial<Parameters<typeof dispatchMatchConsoleShortcut>[1]> = {},
    ) => {
      const event = new KeyboardEvent('keydown', { ...eventInit, cancelable: true });
      Object.defineProperty(event, 'target', { value: target });
      dispatchMatchConsoleShortcut(event, {
        blocked: false,
        canControlClock: true,
        canRecordEvent: true,
        clockActions: [{ action: 'pause', primary: true }],
        permittedEvents: [definition],
        onClockAction,
        onClearSelection,
        onRecordEvent,
        ...overrides,
      });
      return event;
    };

    dispatch({ key: ' ', code: 'Space' }, document.body, { blocked: true });
    dispatch({ key: 'Escape' }, null);
    const editable = document.createElement('div');
    editable.contentEditable = 'true';
    Object.defineProperty(editable, 'isContentEditable', { value: true });
    dispatch({ key: ' ', code: 'Space' }, editable);

    const button = document.createElement('button');
    dispatch({ key: ' ', code: 'Space' }, button);
    dispatch({ key: ' ', code: 'Space' }, document.body, { canControlClock: false });
    dispatch({ key: ' ', code: 'Space' }, document.body, { clockActions: [] });

    const spaceEvent = dispatch({ code: 'Space', key: '' });
    expect(spaceEvent.defaultPrevented).toBe(true);
    expect(onClockAction).toHaveBeenCalledWith('pause');

    dispatch({ key: 'Escape' });
    expect(onClearSelection).toHaveBeenCalledTimes(2);

    dispatch({ key: '1', ctrlKey: true });
    dispatch({ key: '1' }, document.body, { canRecordEvent: false });
    dispatch({ key: '9' });
    expect(onRecordEvent).not.toHaveBeenCalled();

    const digitEvent = dispatch({ key: '1' });
    expect(digitEvent.defaultPrevented).toBe(true);
    expect(onRecordEvent).toHaveBeenCalledWith(definition);
  });
});
