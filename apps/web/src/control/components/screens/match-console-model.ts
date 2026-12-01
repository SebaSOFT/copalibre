import type { MessageDescriptor } from 'react-intl';
import type {
  ConsoleEventDefinition,
  ConsoleMatchEvent,
  ConsoleSegment,
  MatchConsoleResponse,
} from '../../lib/api-client.js';
import { eventSyncKey, type ClockAction, type ClockActions } from '../../lib/match-console.js';
import type { QueuedMutation } from '../../lib/offline-queue.js';
import { messages } from '../../i18n/messages.en.js';

const CLOCK_TOGGLE_PRIORITY: readonly Exclude<ClockAction, 'reopen-segment'>[] = [
  'pause',
  'resume',
  'start-segment',
  'start-match',
];

function isEditableShortcutTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
}

function isInteractiveControlTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.closest('button, [role="button"], [role="combobox"], [role="radio"], a') !== null;
}

/** Dispatches guarded control-table keyboard shortcuts (`Space` clock toggle, `1`–`9` events, `Esc` clear). */
export function dispatchMatchConsoleShortcut(
  event: KeyboardEvent,
  handlers: {
    readonly blocked: boolean;
    readonly canControlClock: boolean;
    readonly canRecordEvent: boolean;
    readonly clockActions: ClockActions['actions'];
    readonly permittedEvents: readonly ConsoleEventDefinition[];
    readonly onClockAction: (action: Exclude<ClockAction, 'reopen-segment'>) => void;
    readonly onClearSelection: () => void;
    readonly onRecordEvent: (definition: ConsoleEventDefinition) => void;
  },
): void {
  if (handlers.blocked || isEditableShortcutTarget(event.target)) return;

  if (event.key === ' ' || event.code === 'Space') {
    if (!handlers.canControlClock || isInteractiveControlTarget(event.target)) return;
    const action = CLOCK_TOGGLE_PRIORITY.find((candidate) =>
      handlers.clockActions.some((entry) => entry.action === candidate),
    );
    if (!action) return;
    event.preventDefault();
    handlers.onClockAction(action);
    return;
  }

  if (event.key === 'Escape') {
    handlers.onClearSelection();
    return;
  }

  const isDigitKey =
    event.key >= '1' && event.key <= '9' && !event.metaKey && !event.ctrlKey && !event.altKey;
  if (!isDigitKey || !handlers.canRecordEvent) return;
  const definition = handlers.permittedEvents[Number(event.key) - 1];
  if (!definition) return;
  event.preventDefault();
  handlers.onRecordEvent(definition);
}

const SEGMENT_TYPE_FALLBACK_MESSAGES: Readonly<Record<string, MessageDescriptor>> = {
  half: messages.matchConsoleSegmentTypeHalf,
  quarter: messages.matchConsoleSegmentTypeQuarter,
  period: messages.matchConsoleSegmentTypePeriod,
  set: messages.matchConsoleSegmentTypeSet,
  'extra-time': messages.matchConsoleSegmentTypeExtraTime,
  overtime: messages.matchConsoleSegmentTypeOvertime,
  penalties: messages.matchConsoleSegmentTypePenalties,
};

/** Returns the localized fallback descriptor for a discipline segment type slug, if known. */
export function segmentTypeFallbackMessage(type: string): MessageDescriptor | undefined {
  return SEGMENT_TYPE_FALLBACK_MESSAGES[type];
}

export const segmentIdOf = (segment: ConsoleSegment | undefined): string =>
  segment?.segmentId ?? '';

export const variantOf = (primary: boolean): 'primary' | 'secondary' =>
  primary ? 'primary' : 'secondary';

/** The secondary actor fields of the permitted events, one per field name. */
export function secondaryActorFieldsOf(permittedEvents: readonly ConsoleEventDefinition[]) {
  // Deduplicated by field name, keeping the first declaration's label: two
  // event definitions may prompt for the same field, and the chip row shows it
  // once.
  const byField = new Map<
    string,
    (typeof permittedEvents)[number]['secondaryActorFields'][number]
  >();
  for (const entry of permittedEvents.flatMap((definition) => definition.secondaryActorFields)) {
    if (!byField.has(entry.field)) byField.set(entry.field, entry);
  }
  return [...byField.values()];
}

/** The load-data action's href: shown only while a scheduled match has no segments and no events. */
export function matchConsoleLoadDataHrefOf({
  matchId,
  organizationAlias,
  projection,
  tournamentAlias,
}: {
  readonly matchId: string;
  readonly organizationAlias: string;
  readonly projection: MatchConsoleResponse;
  readonly tournamentAlias: string;
}): string | undefined {
  if (
    projection.status !== 'scheduled' ||
    projection.segments.length > 0 ||
    projection.events.length > 0
  ) {
    return undefined;
  }

  return `/control/${organizationAlias}/tournaments/${tournamentAlias}/matches/${matchId}/load`;
}

/** The events still queued offline, shaped as projected events so the ledger can show them now. */
export function queuedEventsOf(
  projection: MatchConsoleResponse,
  pendingMutations: readonly QueuedMutation[],
): ConsoleMatchEvent[] {
  return pendingMutations.flatMap((mutation, index) => {
    if (mutation.action.kind !== 'record-event') return [];
    const request = mutation.action.request;
    const event = {
      eventId: `queued-${mutation.id}`,
      definitionCode: request.definitionCode,
      segmentId: request.segmentId,
      sequence: projection.events.length + index + 1,
      occurredAt: new Date(request.occurredAt).toISOString(),
      ...(request.side === undefined ? {} : { side: request.side }),
      ...(request.personId === undefined ? {} : { personId: request.personId }),
      ...(request.notes === undefined ? {} : { notes: request.notes }),
    };
    return projection.events.some((projected) => eventSyncKey(projected) === eventSyncKey(event))
      ? []
      : [event];
  });
}

export function matchConsoleBreadcrumbsOf({
  organizationAlias,
  projection,
  tournamentAlias,
  tournamentName,
  tournamentNameLoading,
}: {
  readonly organizationAlias: string;
  readonly projection: MatchConsoleResponse;
  readonly tournamentAlias: string;
  readonly tournamentName?: string | null;
  readonly tournamentNameLoading: boolean;
}) {
  const homeName = projection.entrants.find(
    ({ entrantId }) => entrantId === projection.homeEntrantId,
  )?.name;
  const awayName = projection.entrants.find(
    ({ entrantId }) => entrantId === projection.awayEntrantId,
  )?.name;
  const matchName = homeName && awayName ? `${homeName} vs ${awayName}` : undefined;
  const tournamentBreadcrumb = tournamentName
    ? {
        label: tournamentName,
        href: `/control/${organizationAlias}/tournaments/${tournamentAlias}`,
      }
    : tournamentNameLoading
      ? { label: '', loading: true }
      : undefined;

  return [
    ...(tournamentBreadcrumb ? [tournamentBreadcrumb] : []),
    ...(matchName ? [{ label: matchName, current: true }] : []),
  ];
}
