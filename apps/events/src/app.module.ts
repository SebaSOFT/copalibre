import { Inject, Logger, Module, type OnApplicationShutdown, type Provider } from '@nestjs/common';
import { TokenVerifier, authConfigFromEnv } from '@copalibre/auth';
import { createRuntimeDatabase, destroyDatabase, type Database } from '@copalibre/persistence';
import type { Kysely } from 'kysely';
import { DATABASE } from './database.token.js';
import { EventsController, LongPollController } from './events.controller.js';
import { HealthController } from './health.controller.js';
import { ConnectionLimiter } from './stream/connection-limits.js';
import { DisplayTokenAuthGuard } from './stream/display-token-auth.guard.js';
import { StreamAuthGuard } from './stream/stream-auth.guard.js';
import { RealtimeTelemetry } from './stream/realtime-telemetry.js';

/**
 * The events process. The database and the verifier are behind tokens so
 * a test can hand over a scratch database and an in-memory key set — the same
 * shape `apps/api` uses, and for the same reason.
 */
const providers: Provider[] = [
  {
    provide: DATABASE,
    useFactory: (): Kysely<Database> =>
      createRuntimeDatabase((message) => new Logger('Database').warn(message)),
  },
  {
    provide: TokenVerifier,
    useFactory: (): TokenVerifier => new TokenVerifier(authConfigFromEnv()),
  },
  {
    provide: ConnectionLimiter,
    useFactory: (): ConnectionLimiter => new ConnectionLimiter(),
  },
  StreamAuthGuard,
  DisplayTokenAuthGuard,
  RealtimeTelemetry,
];

@Module({
  controllers: [HealthController, EventsController, LongPollController],
  providers,
})
export class AppModule implements OnApplicationShutdown {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  async onApplicationShutdown(): Promise<void> {
    await destroyDatabase(this.db);
  }
}
