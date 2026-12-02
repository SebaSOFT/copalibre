import { EventEmitter } from 'node:events';
import { ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import type { Database } from '@copalibre/persistence';
import type { Kysely } from 'kysely';
import { LongPollController, parseLongPollWaitSeconds } from './events.controller.js';
import { ConnectionLimiter } from './stream/connection-limits.js';

describe('parseLongPollWaitSeconds', () => {
  it('defaults non-finite, empty, or missing values to 25 seconds', () => {
    expect(parseLongPollWaitSeconds(undefined)).toBe(25);
    expect(parseLongPollWaitSeconds('')).toBe(25);
    expect(parseLongPollWaitSeconds('   ')).toBe(25);
    expect(parseLongPollWaitSeconds('abc')).toBe(25);
    expect(parseLongPollWaitSeconds('NaN')).toBe(25);
    expect(parseLongPollWaitSeconds('Infinity')).toBe(25);
  });

  it('clamps finite values into [0, 60]', () => {
    expect(parseLongPollWaitSeconds('-10')).toBe(0);
    expect(parseLongPollWaitSeconds('0')).toBe(0);
    expect(parseLongPollWaitSeconds('15')).toBe(15);
    expect(parseLongPollWaitSeconds('120')).toBe(60);
  });
});

describe('LongPollController hardening', () => {
  function stubDbForMember(): Kysely<Database> {
    const rowFor = (table: string) => {
      if (table === 'organizations') {
        return {
          organization_id: 'org-1',
          alias: 'liga',
          name: 'Liga',
          primary_language: 'es',
          timezone: 'UTC',
          created_at: new Date(),
        };
      }
      if (table === 'identity_principals') {
        return {
          principal_id: 'principal-1',
          oidc_subject_id: 'sub-1',
          email: 'op@liga.test',
          name: null,
          picture: null,
          created_at: new Date(),
          updated_at: new Date(),
        };
      }
      if (table === 'installation_role_assignments') return undefined;
      if (table === 'organization_role_assignments') {
        return {
          assignment_id: 'assign-1',
          organization_id: 'org-1',
          principal_id: 'principal-1',
          email: 'op@liga.test',
          role: 'admin',
          status: 'active',
          created_at: new Date(),
          updated_at: new Date(),
          deleted_at: null,
          club_id: null,
          tournament_id: null,
        };
      }
      return undefined;
    };

    const queryBuilder = (table: string) => {
      const builder = {
        selectAll: () => builder,
        select: () => builder,
        where: () => builder,
        orderBy: () => builder,
        limit: () => builder,
        executeTakeFirst: async () => rowFor(table),
        execute: async () => [],
      };
      return builder;
    };
    return { selectFrom: (table: string) => queryBuilder(table) } as unknown as Kysely<Database>;
  }

  it('aborts the wait loop on client close and releases the ConnectionLimiter slot', async () => {
    const limiter = new ConnectionLimiter({ perAddress: 1, perResource: 5, total: 5 });
    const controller = new LongPollController(stubDbForMember(), limiter);
    const raw = new EventEmitter();
    const request = {
      ip: '198.51.100.7',
      subject: { subjectId: 'sub-1', organizationId: 'org-1', scopes: ['copalibre.control'] },
      raw,
    };

    const pending = controller.poll(undefined, '60', 'liga', request as never);
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(limiter.counts().open).toBe(1);

    raw.emit('close');
    await expect(pending).resolves.toEqual({ events: [] });
    expect(limiter.counts().open).toBe(0);
    expect(raw.listenerCount('close')).toBe(0);
  });

  it('rejects requests once ConnectionLimiter capacity is exhausted', async () => {
    const limiter = new ConnectionLimiter({ perAddress: 1, perResource: 5, total: 5 });
    const held = limiter.admit('198.51.100.8', 'org-1');
    expect(held.admitted).toBe(true);

    const controller = new LongPollController(stubDbForMember(), limiter);
    const request = {
      ip: '198.51.100.8',
      subject: { subjectId: 'sub-1', organizationId: 'org-1', scopes: ['copalibre.control'] },
    };

    await expect(controller.poll(undefined, '0', 'liga', request as never)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    if (held.admitted) held.release();
  });

  it('rejects SYSTEM_ORGANIZATION without querying outbox rows', async () => {
    const controller = new LongPollController(stubDbForMember(), new ConnectionLimiter());
    const request = {
      ip: '198.51.100.9',
      subject: { subjectId: 'sub-1', scopes: ['copalibre.control'] },
    };

    await expect(
      controller.poll(undefined, '0', '00000000-0000-0000-0000-000000000000', request as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
