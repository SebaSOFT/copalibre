import { jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import type { Database } from '@copalibre/persistence';
import type { Kysely } from 'kysely';
import { SCHEDULER_LEASE, SchedulerService } from './scheduler.service.js';

describe('SchedulerService.onApplicationShutdown', () => {
  it('awaits lease release and clears the timer on shutdown', async () => {
    const service = new SchedulerService({} as Kysely<Database>);
    let resolveRelease!: () => void;
    const releasePromise = new Promise<void>((resolve) => {
      resolveRelease = resolve;
    });
    const releaseMock = jest.fn(() => releasePromise);
    (service as unknown as { leases: { release: typeof releaseMock } }).leases = {
      release: releaseMock,
    };

    const timer = setInterval(() => {}, 60_000);
    (service as unknown as { timer?: NodeJS.Timeout }).timer = timer;

    let settled = false;
    const shutdownPromise = service.onApplicationShutdown().then(() => {
      settled = true;
    });

    await Promise.resolve();
    expect(releaseMock).toHaveBeenCalledWith(SCHEDULER_LEASE, service.replicaId);
    expect(settled).toBe(false);

    resolveRelease();
    await shutdownPromise;
    expect(settled).toBe(true);
    clearInterval(timer);
  });

  it('logs an error and resolves without rejecting when lease release fails', async () => {
    const service = new SchedulerService({} as Kysely<Database>);
    const releaseMock = jest.fn(() => Promise.reject(new Error('connection terminated')));
    (service as unknown as { leases: { release: typeof releaseMock } }).leases = {
      release: releaseMock,
    };
    const loggerError = jest
      .spyOn((service as unknown as { logger: Logger }).logger, 'error')
      .mockImplementation(() => {});

    await expect(service.onApplicationShutdown()).resolves.toBeUndefined();
    expect(loggerError).toHaveBeenCalledWith(expect.stringContaining('connection terminated'));
    loggerError.mockRestore();
  });

  it('releases the lease once when both beforeApplicationShutdown and onApplicationShutdown fire', async () => {
    const service = new SchedulerService({} as Kysely<Database>);
    const releaseMock = jest.fn(() => Promise.resolve());
    (service as unknown as { leases: { release: typeof releaseMock } }).leases = {
      release: releaseMock,
    };

    await service.beforeApplicationShutdown();
    await service.onApplicationShutdown();

    expect(releaseMock).toHaveBeenCalledTimes(1);
    expect(releaseMock).toHaveBeenCalledWith(SCHEDULER_LEASE, service.replicaId);
  });
});
