import { createHash } from 'node:crypto';
import { Module, type INestApplication } from '@nestjs/common';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { TokenVerificationError, TokenVerifier, type AuthenticatedSubject } from '@copalibre/auth';
import {
  IdentityPrincipalRepository,
  InstallationRoleRepository,
  OrganizationAccessRepository,
  OrganizationRepository,
  SYSTEM_ORGANIZATION,
  withTransaction,
  type Database,
} from '@copalibre/persistence';
import type { Kysely } from 'kysely';
import { createMigratedDatabase } from '../../../packages/persistence/src/test-support/scratch-database.js';
import { DATABASE } from './database.token.js';
import { EventsController, LongPollController } from './events.controller.js';
import { ConnectionLimiter } from './stream/connection-limits.js';
import { applyEventsSecurityHeaders } from './stream/security-headers.js';
import { StreamAuthGuard } from './stream/stream-auth.guard.js';

/**
 * The streams through the real HTTP stack.
 *
 * Token *verification* is stubbed — issuing RS256 tokens is the auth package's
 * own suite — so these tests are about the wiring: the headers a stream sets,
 * what the public path requires (nothing), and what the authenticated path
 * refuses.
 */

/** `entity_id` is a uuid column, so the fixture is one. */
const MATCH = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

let subjectMap: Record<string, AuthenticatedSubject> = {};

class FakeTokenVerifier {
  verify(token: string): Promise<AuthenticatedSubject> {
    if (token === 'mismatch') {
      return Promise.reject(
        new TokenVerificationError('expired', 'aud claim expected copalibre, got other'),
      );
    }
    const subject = subjectMap[token];
    if (!subject) return Promise.reject(new Error('unknown token'));
    return Promise.resolve(subject);
  }
}

async function grantOrgAdmin(
  db: Kysely<Database>,
  organizationId: string,
  email: string,
): Promise<string> {
  return withTransaction(db, async (uow) => {
    const principal = await new IdentityPrincipalRepository(db).create(uow, {
      email,
      actor: 'user:test',
      authorizationContext: 'scope:test',
    });
    const token = `invite-${email}`;
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const access = new OrganizationAccessRepository(db);
    await access.createInvitation(uow, {
      organizationId,
      recipientEmail: email,
      role: 'admin',
      status: 'active',
      token,
      tokenHash,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      actor: 'user:test',
      authorizationContext: 'scope:test',
    });
    await access.acceptInvitation(uow, {
      tokenHash,
      subjectId: principal.principalId,
      verifiedEmail: email,
      actor: `principal:${principal.principalId}`,
      authorizationContext: 'scope:test',
    });
    return principal.principalId;
  });
}

describe('event streams (integration)', () => {
  let app: INestApplication;
  let scratch: Awaited<ReturnType<typeof createMigratedDatabase>>;
  let db: Kysely<Database>;
  let organizationId = '';
  let otherOrganizationId = '';
  let otherEventId = '';

  beforeAll(async () => {
    scratch = await createMigratedDatabase('events-http');
    db = scratch.db;

    const [organization, otherOrganization] = await withTransaction(db, async (uow) => {
      const repo = new OrganizationRepository(db);
      const first = await repo.create(uow, {
        alias: 'liga',
        name: 'Liga',
        actor: 'user:test',
        authorizationContext: 'scope:test',
      });
      const second = await repo.create(uow, {
        alias: 'otra-liga',
        name: 'Otra Liga',
        actor: 'user:test',
        authorizationContext: 'scope:test',
      });
      return [first, second] as const;
    });
    organizationId = organization.organizationId;
    otherOrganizationId = otherOrganization.organizationId;

    const memberPrincipalId = await grantOrgAdmin(db, organizationId, 'operator@liga.test');
    const outsiderPrincipalId = await grantOrgAdmin(db, otherOrganizationId, 'outsider@otra.test');
    const superAdminPrincipalId = await withTransaction(db, async (uow) => {
      const p = await new IdentityPrincipalRepository(db).create(uow, {
        email: 'super@copalibre.test',
        actor: 'user:test',
        authorizationContext: 'scope:test',
      });
      await new InstallationRoleRepository(db).createSuperAdmin(uow, {
        principalId: p.principalId,
        actor: 'user:test',
        authorizationContext: 'scope:test',
      });
      return p.principalId;
    });

    subjectMap = {
      good: {
        subjectId: memberPrincipalId,
        organizationId,
        scopes: ['copalibre.control'],
      },
      outsider: {
        subjectId: outsiderPrincipalId,
        organizationId: otherOrganizationId,
        scopes: ['copalibre.control'],
      },
      'outsider-unscoped': {
        subjectId: outsiderPrincipalId,
        scopes: ['copalibre.control'],
      },
      'super-admin': {
        subjectId: superAdminPrincipalId,
        scopes: ['copalibre.control', 'copalibre.admin'],
      },
    };

    await withTransaction(db, async (uow) => {
      await uow.publishEvent({
        organizationId,
        stream: `match:${MATCH}`,
        entityId: MATCH,
        eventType: 'match.finalized',
        projectionVersion: 1,
        payload: { matchId: MATCH, result: { home: 1 }, refereeNotes: 'privado' },
      });
      await uow.publishEvent({
        organizationId,
        stream: `principal:${memberPrincipalId}`,
        entityId: memberPrincipalId,
        eventType: 'password-reset-requested',
        projectionVersion: 1,
        payload: { verificationId: MATCH, recipientEmail: 'operator@liga.test' },
      });
      await uow.publishEvent({
        organizationId,
        stream: `maintenance:${organizationId}`,
        entityId: organizationId,
        eventType: 'security.refusals.check',
        projectionVersion: 1,
        payload: {},
      });
      await uow.publishEvent({
        organizationId: SYSTEM_ORGANIZATION,
        stream: `principal:${superAdminPrincipalId}`,
        entityId: superAdminPrincipalId,
        eventType: 'password-reset-requested',
        projectionVersion: 1,
        payload: { verificationId: MATCH, recipientEmail: 'super@copalibre.test' },
      });
      otherEventId = await uow.publishEvent({
        organizationId: otherOrganizationId,
        stream: `match:${MATCH}`,
        entityId: MATCH,
        eventType: 'match.finalized',
        projectionVersion: 1,
        payload: { matchId: MATCH },
      });
    });

    @Module({
      controllers: [EventsController, LongPollController],
      providers: [
        { provide: DATABASE, useValue: db },
        { provide: TokenVerifier, useClass: FakeTokenVerifier },
        ConnectionLimiter,
        StreamAuthGuard,
      ],
    })
    class TestModule {}

    const moduleRef = await Test.createTestingModule({ imports: [TestModule] }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await applyEventsSecurityHeaders(app as NestFastifyApplication);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app?.close();
    await scratch?.drop();
  });

  function inject(options: Parameters<NestFastifyApplication['inject']>[0]) {
    return (app as NestFastifyApplication).inject(options);
  }

  it('refuses the control stream with no Authorization header', async () => {
    const response = await inject({ method: 'GET', url: '/events/control/liga' });

    expect(response.statusCode).toBe(401);
  });

  it('refuses a token smuggled into the query string', async () => {
    const response = await inject({
      method: 'GET',
      url: '/events/control/liga?access_token=leaked',
      headers: { authorization: 'Bearer good' },
    });

    // Accepting it once means a client ships that way, and the token is then in
    // proxy logs, browser history, metrics and screenshots forever.
    expect(response.statusCode).toBe(401);
    expect(response.body).toContain('never appear in a URL');
  });

  it('refuses a token the verifier does not recognise', async () => {
    const response = await inject({
      method: 'GET',
      url: '/events/control/liga',
      headers: { authorization: 'Bearer forged' },
    });

    expect(response.statusCode).toBe(401);
  });

  it('returns an opaque 401 message without claim mismatch details on TokenVerificationError', async () => {
    const response = await inject({
      method: 'GET',
      url: '/events/control/liga',
      headers: { authorization: 'Bearer mismatch' },
    });

    expect(response.statusCode).toBe(401);
    expect(response.body).toContain('Invalid or expired token');
    expect(response.body).not.toContain('aud claim');
  });

  it('rejects a non-member with 403 on control stream and long-poll', async () => {
    for (const token of ['outsider', 'outsider-unscoped']) {
      const sse = await inject({
        method: 'GET',
        url: '/events/control/liga',
        headers: { authorization: `Bearer ${token}` },
      });
      expect(sse.statusCode).toBe(403);

      const poll = await inject({
        method: 'GET',
        url: '/events/poll?organization=liga&wait=0',
        headers: { authorization: `Bearer ${token}` },
      });
      expect(poll.statusCode).toBe(403);
    }
  });

  it('rejects SYSTEM_ORGANIZATION on control stream and long-poll', async () => {
    for (const token of ['good', 'super-admin']) {
      const sse = await inject({
        method: 'GET',
        url: `/events/control/${SYSTEM_ORGANIZATION}`,
        headers: { authorization: `Bearer ${token}` },
      });
      expect(sse.statusCode).toBe(403);

      const poll = await inject({
        method: 'GET',
        url: `/events/poll?organization=${SYSTEM_ORGANIZATION}&wait=0`,
        headers: { authorization: `Bearer ${token}` },
      });
      expect(poll.statusCode).toBe(403);
    }
  });

  it('allows installation super-admin to poll a real organization without leaking internal events', async () => {
    const response = await inject({
      method: 'GET',
      url: '/events/poll?organization=liga&wait=0',
      headers: { authorization: 'Bearer super-admin' },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body) as { events: { eventType: string }[] };
    expect(body.events.map((e) => e.eventType)).not.toContain('password-reset-requested');
    expect(body.events.map((e) => e.eventType)).not.toContain('organization.invite.requested');
  });

  it('sets baseline security headers on all responses', async () => {
    const poll = await inject({
      method: 'GET',
      url: '/events/poll?organization=liga&wait=0',
      headers: { authorization: 'Bearer good' },
    });
    expect(poll.headers['x-content-type-options']).toBe('nosniff');
    expect(poll.headers['x-frame-options']).toBe('DENY');
    expect(poll.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(poll.headers['content-security-policy']).toBe(
      "default-src 'none';frame-ancestors 'none'",
    );

    const pub = await inject({
      method: 'GET',
      url: `/events/public/liga/tournaments/${organizationId}`,
      headers: { 'last-event-id': '00000000-0000-4000-8000-000000000000' },
    });
    expect(pub.headers['x-content-type-options']).toBe('nosniff');
    expect(pub.headers['x-frame-options']).toBe('DENY');
    expect(pub.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(pub.headers['content-security-policy']).toBe(
      "default-src 'none';frame-ancestors 'none'",
    );
  });

  it('answers the public stream with no Authorization header at all', async () => {
    // A spectator has no account, and requiring one to see a score would be a
    // different product.
    const response = await inject({
      method: 'GET',
      url: `/events/public/liga/tournaments/${organizationId}`,
      headers: { 'last-event-id': '00000000-0000-4000-8000-000000000000' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/event-stream');
    // `no-transform` matters as much as `no-cache`: a proxy that "optimises" the
    // body buffers it, and a buffered stream arrives after the match ended.
    expect(response.headers['cache-control']).toBe('no-cache, no-transform');
    expect(response.headers['x-accel-buffering']).toBe('no');
  });

  it('emits immediate and idle heartbeats for the reverse-proxy diagnostic', async () => {
    const response = await inject({ method: 'GET', url: '/events/proxy-check' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/event-stream');
    expect(response.headers['cache-control']).toBe('no-cache, no-transform');
    expect(response.headers['x-accel-buffering']).toBe('no');
    expect(response.body).toContain(': copalibre-proxy-check-1');
    expect(response.body).toContain(': copalibre-proxy-check-2');
  });

  it('tells a public client with an unknown cursor to fetch the projection', async () => {
    const response = await inject({
      method: 'GET',
      url: `/events/public/liga/tournaments/${organizationId}`,
      headers: { 'last-event-id': '00000000-0000-4000-8000-000000000000' },
    });

    expect(response.body).toContain('replay.expired');
    expect(response.body).toContain('fetch-projection');
  });

  it('treats a foreign-organization cursor as unknown without leaking metadata', async () => {
    const response = await inject({
      method: 'GET',
      url: `/events/poll?organization=liga&wait=0&after=${otherEventId}`,
      headers: { authorization: 'Bearer good' },
    });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body)).toMatchObject({
      events: [],
      action: 'fetch-projection',
    });
  });

  it('404s a stream for an organization nobody has', async () => {
    const response = await inject({
      method: 'GET',
      url: '/events/public/no-such-liga/tournaments/x',
    });

    expect(response.statusCode).toBe(404);
  });

  describe('with a Control browser session cookie', () => {
    // No COPALIBRE_SESSION_COOKIE_SECURE in the test environment: Secure, so `__Host-`.
    const SESSION = '__Host-copalibre_session';

    it('authenticates the control long poll from the cookie alone', async () => {
      const response = await inject({
        method: 'GET',
        url: '/events/poll?organization=liga&wait=0',
        headers: { cookie: `${SESSION}=good` },
      });

      expect(response.statusCode).toBe(200);
    });

    it('refuses the control stream with no cookie and no header', async () => {
      const response = await inject({
        method: 'GET',
        url: '/events/control/liga',
        headers: { cookie: 'unrelated=1' },
      });

      expect(response.statusCode).toBe(401);
    });

    it('refuses a personal access token carried in the cookie', async () => {
      const response = await inject({
        method: 'GET',
        url: '/events/control/liga',
        headers: { cookie: `${SESSION}=clpat_good` },
      });

      expect(response.statusCode).toBe(401);
    });
  });

  it('serves the long poll from the allowlisted control projection and omits internal events', async () => {
    const response = await inject({
      method: 'GET',
      url: '/events/poll?organization=liga&wait=abc',
      headers: { authorization: 'Bearer good' },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body) as { events: { eventType: string }[] };
    expect(body.events.map((event) => event.eventType)).toEqual([
      'organization.created',
      'organization.role-assigned',
      'match.finalized',
    ]);
  });

  it('returns an empty batch and the same cursor when the wait elapses', async () => {
    const first = JSON.parse(
      (
        await inject({
          method: 'GET',
          url: '/events/poll?organization=liga&wait=0',
          headers: { authorization: 'Bearer good' },
        })
      ).body,
    ) as { cursor?: string };

    const second = JSON.parse(
      (
        await inject({
          method: 'GET',
          url: `/events/poll?organization=liga&wait=0&after=${first.cursor ?? ''}`,
          headers: { authorization: 'Bearer good' },
        })
      ).body,
    ) as { events: unknown[]; cursor?: string };

    // The client asks again with the same position rather than having to reason
    // about what a timeout meant.
    expect(second.events).toEqual([]);
    expect(second.cursor).toBe(first.cursor);
  });

  it('refuses the long poll without a bearer token', async () => {
    const response = await inject({ method: 'GET', url: '/events/poll?organization=liga' });

    expect(response.statusCode).toBe(401);
  });
});
