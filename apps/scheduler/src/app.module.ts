import { Inject, Logger, Module, type OnApplicationShutdown, type Provider } from '@nestjs/common';
import { createRuntimeDatabase, destroyDatabase, type Database } from '@copalibre/persistence';
import type { Kysely } from 'kysely';
import { DATABASE } from './database.token.js';
import { HealthController } from './health.controller.js';
import { LeaseController } from './lease.controller.js';
import { SchedulerService } from './scheduler.service.js';

const providers: Provider[] = [
  {
    provide: DATABASE,
    useFactory: (): Kysely<Database> =>
      createRuntimeDatabase((message) => new Logger('Database').warn(message)),
  },
  SchedulerService,
];

@Module({
  controllers: [HealthController, LeaseController],
  providers,
})
export class AppModule implements OnApplicationShutdown {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  async onApplicationShutdown(): Promise<void> {
    await destroyDatabase(this.db);
  }
}
