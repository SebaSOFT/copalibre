import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { TokenVerifier, type AuthenticatedSubject } from '@copalibre/auth';
import { createDatabase, isDatabasePoolEnded } from '@copalibre/persistence';
import { createMigratedDatabase } from '../../../packages/persistence/src/test-support/scratch-database.js';
import { AppModule } from './app.module.js';
import { DATABASE } from './database.token.js';

class StubTokenVerifier {
  verify(): Promise<AuthenticatedSubject> {
    return Promise.reject(new Error('unused'));
  }
}

describe('events graceful shutdown (integration)', () => {
  it('deregisters the replica row and closes the database pool on app.close()', async () => {
    const scratch = await createMigratedDatabase('events-shutdown');
    const appDb = createDatabase({ connectionString: scratch.connectionString, maxConnections: 2 });

    try {
      const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(DATABASE)
        .useValue(appDb)
        .overrideProvider(TokenVerifier)
        .useValue(new StubTokenVerifier())
        .compile();

      const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
      app.enableShutdownHooks();
      await app.init();

      const replicasDuringRun = await scratch.db
        .selectFrom('realtime_replicas')
        .selectAll()
        .execute();
      expect(replicasDuringRun).toHaveLength(1);
      expect(isDatabasePoolEnded(appDb)).toBe(false);

      await app.close();

      const replicasAfterClose = await scratch.db
        .selectFrom('realtime_replicas')
        .selectAll()
        .execute();
      expect(replicasAfterClose).toHaveLength(0);
      expect(isDatabasePoolEnded(appDb)).toBe(true);
    } finally {
      await scratch.drop();
    }
  });
});
