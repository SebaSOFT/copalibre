import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { SchedulerLeaseStore, createDatabase, isDatabasePoolEnded } from '@copalibre/persistence';
import { createMigratedDatabase } from '../../../packages/persistence/src/test-support/scratch-database.js';
import { AppModule } from './app.module.js';
import { DATABASE } from './database.token.js';
import { SCHEDULER_LEASE, SchedulerService } from './scheduler.service.js';

describe('scheduler graceful shutdown (integration)', () => {
  it('releases the held lease and closes the database pool on app.close()', async () => {
    const scratch = await createMigratedDatabase('scheduler-shutdown');
    const appDb = createDatabase({ connectionString: scratch.connectionString, maxConnections: 2 });
    const prevDisabled = process.env.COPALIBRE_SCHEDULER_DISABLED;
    process.env.COPALIBRE_SCHEDULER_DISABLED = 'true';

    try {
      const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(DATABASE)
        .useValue(appDb)
        .compile();

      const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
      app.enableShutdownHooks();
      await app.init();

      const scheduler = app.get(SchedulerService);
      await scheduler.tick();

      const leases = new SchedulerLeaseStore(scratch.db);
      const beforeClose = await leases.current(SCHEDULER_LEASE);
      expect(beforeClose?.holder).toBe(scheduler.replicaId);
      expect(new Date(beforeClose?.expiresAt ?? 0).getTime()).toBeGreaterThan(Date.now());
      expect(isDatabasePoolEnded(appDb)).toBe(false);

      await app.close();

      const afterClose = await leases.current(SCHEDULER_LEASE);
      expect(new Date(afterClose?.expiresAt ?? 1).getTime()).toBe(0);
      expect(isDatabasePoolEnded(appDb)).toBe(true);
    } finally {
      if (prevDisabled === undefined) delete process.env.COPALIBRE_SCHEDULER_DISABLED;
      else process.env.COPALIBRE_SCHEDULER_DISABLED = prevDisabled;
      await scratch.drop();
    }
  });
});
