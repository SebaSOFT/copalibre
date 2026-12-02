import {
  CONTROL_STREAM_EVENT_TYPES,
  PUBLIC_EVENT_FIELDS,
  isControlEventType,
  isPublicEventType,
  sanitiseForPublic,
  toEnvelope,
} from './envelope.js';

const row = {
  eventId: 'ev-1',
  organizationId: 'org-1',
  stream: 'match:m-1',
  entityId: 'm-1',
  eventType: 'match.finalized',
  projectionVersion: 3,
  createdAt: '2026-08-01T20:00:00.000Z',
  payload: { matchId: 'm-1', result: { home: 2, away: 1 }, refereeNotes: 'expulsó al 7' },
};

describe('the envelope', () => {
  it('carries the wire fields in camelCase, from a persistence row', () => {
    expect(toEnvelope(row)).toEqual({
      eventId: 'ev-1',
      organizationId: 'org-1',
      stream: 'match:m-1',
      entityId: 'm-1',
      eventType: 'match.finalized',
      projectionVersion: 3,
      createdAt: '2026-08-01T20:00:00.000Z',
      payload: row.payload,
    });
  });
});

describe('what a public stream may say', () => {
  it('keeps only the fields the event type publishes', () => {
    const publicised = sanitiseForPublic(toEnvelope(row));

    expect(publicised?.payload).toEqual({ matchId: 'm-1', result: { home: 2, away: 1 } });
    // An allowlist, so a field nobody listed is dropped rather than broadcast.
    expect(publicised?.payload).not.toHaveProperty('refereeNotes');
  });

  it('publishes nothing at all for an event type nobody listed', () => {
    // The failure mode is a missing number on a page, never a referee's phone
    // number on a broadcast.
    expect(
      sanitiseForPublic(toEnvelope({ ...row, eventType: 'person.registered' })),
    ).toBeUndefined();
    expect(isPublicEventType('person.registered')).toBe(false);
  });

  it('omits an allowed field the payload does not carry, rather than sending undefined', () => {
    const publicised = sanitiseForPublic(toEnvelope({ ...row, payload: { matchId: 'm-1' } }));

    expect(publicised?.payload).toEqual({ matchId: 'm-1' });
    expect(Object.keys(publicised?.payload ?? {})).toEqual(['matchId']);
  });

  it('keeps the envelope fields, which are not secret', () => {
    const publicised = sanitiseForPublic(toEnvelope(row));

    expect(publicised).toMatchObject({ eventId: 'ev-1', projectionVersion: 3 });
  });

  it.each(Object.keys(PUBLIC_EVENT_FIELDS))('publishes %s', (eventType) => {
    expect(sanitiseForPublic(toEnvelope({ ...row, eventType }))).toBeDefined();
  });

  it('preserves scores, clockSeconds, and personId on public match.event-recorded', () => {
    const publicised = sanitiseForPublic(
      toEnvelope({
        ...row,
        eventType: 'match.event-recorded',
        payload: {
          matchId: 'm-1',
          definitionCode: 'goal',
          side: 'home',
          // The same field already public via PublicMatchReportResponse.timeline[].personId
          // (apps/api/src/controllers/public-projections.controller.ts) —
          // exposes it here too, so the live channel can name an actor the REST snapshot
          // already names, not a new disclosure.
          personId: 'person-7',
          occurredAt: 1234567,
          scores: { 'en-1': 1, 'en-2': 0 },
          clockSeconds: 345,
          privateOfficialId: 'secret-123',
        },
      }),
    );

    expect(publicised?.payload).toEqual({
      matchId: 'm-1',
      definitionCode: 'goal',
      side: 'home',
      personId: 'person-7',
      occurredAt: 1234567,
      scores: { 'en-1': 1, 'en-2': 0 },
      clockSeconds: 345,
    });
    expect(publicised?.payload).not.toHaveProperty('privateOfficialId');
  });

  it('publishes match.clock-changed with only its five allowed fields', () => {
    const publicised = sanitiseForPublic(
      toEnvelope({
        ...row,
        eventType: 'match.clock-changed',
        payload: {
          matchId: 'm-1',
          segmentNumber: 1,
          elapsedSeconds: 585,
          running: true,
          changedAt: '2026-11-23T01:42:10.000Z',
          operatorId: 'secret-referee',
          internalNote: 'do not leak',
        },
      }),
    );

    expect(publicised?.payload).toEqual({
      matchId: 'm-1',
      segmentNumber: 1,
      elapsedSeconds: 585,
      running: true,
      changedAt: '2026-11-23T01:42:10.000Z',
    });
    expect(publicised?.payload).not.toHaveProperty('operatorId');
    expect(publicised?.payload).not.toHaveProperty('internalNote');
  });

  it('keeps match.stream-url-changed out of the public stream, which stays an allowlist', () => {
    expect(isPublicEventType('match.stream-url-changed')).toBe(false);
    expect(
      sanitiseForPublic(
        toEnvelope({
          ...row,
          eventType: 'match.stream-url-changed',
          payload: { matchId: 'm-1', stageId: 's-1', streamUrl: 'https://example.org/live' },
        }),
      ),
    ).toBeUndefined();
  });

  it('keeps match.console-projection strictly private', () => {
    expect(
      sanitiseForPublic(
        toEnvelope({
          ...row,
          eventType: 'match.console-projection',
          payload: { matchId: 'm-1', status: 'in-progress', clockRunning: true },
        }),
      ),
    ).toBeUndefined();
    expect(isPublicEventType('match.console-projection')).toBe(false);
  });
});

describe('what a control stream may emit', () => {
  it('allows every public event type on the control stream as well', () => {
    for (const eventType of Object.keys(PUBLIC_EVENT_FIELDS)) {
      expect(isControlEventType(eventType)).toBe(true);
    }
  });

  it('allows control-only operational events consumed by admin UIs', () => {
    for (const eventType of [
      'match.console-projection',
      'match.stream-url-changed',
      'schedule.conflict-arose',
      'organization.created',
      'tournament.created',
      'person.registered',
    ]) {
      expect(CONTROL_STREAM_EVENT_TYPES.has(eventType)).toBe(true);
      expect(isControlEventType(eventType)).toBe(true);
    }
  });

  it.each([
    'password-reset-requested',
    'organization.invite.requested',
    'security.refusals.check',
    'privacy.soft-deletes.purge',
    'csv-import.validation-requested',
    'object-storage.processing-requested',
    'report-evidence.validation-requested',
    'outbox.re-enqueued',
  ])('excludes internal worker/maintenance event %s from control streams', (eventType) => {
    expect(isControlEventType(eventType)).toBe(false);
  });
});
