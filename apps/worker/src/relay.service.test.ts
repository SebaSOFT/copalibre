import type { Database } from '@copalibre/persistence';
import type { Kysely } from 'kysely';
import type { JobDispatcher } from './jobs/dispatcher.js';
import type { PassResult } from './jobs/relay-runner.js';
import { RelayService } from './relay.service.js';

describe('RelayService shutdown hooks', () => {
  it('clears the timer and awaits activeTick in beforeApplicationShutdown and onApplicationShutdown', async () => {
    const service = new RelayService({} as Kysely<Database>, {} as JobDispatcher);
    let resolveTick!: (value: PassResult | undefined) => void;
    const activeTick = new Promise<PassResult | undefined>((resolve) => {
      resolveTick = resolve;
    });
    const timer = setInterval(() => {}, 60_000);
    (
      service as unknown as {
        timer?: NodeJS.Timeout;
        activeTick?: Promise<PassResult | undefined>;
      }
    ).timer = timer;
    (
      service as unknown as {
        activeTick?: Promise<PassResult | undefined>;
      }
    ).activeTick = activeTick;

    let beforeSettled = false;
    const beforePromise = service.beforeApplicationShutdown().then(() => {
      beforeSettled = true;
    });

    await Promise.resolve();
    expect(beforeSettled).toBe(false);
    expect((service as unknown as { timer?: NodeJS.Timeout }).timer).toBeUndefined();

    resolveTick(undefined);
    await beforePromise;
    expect(beforeSettled).toBe(true);
    await expect(service.onApplicationShutdown()).resolves.toBeUndefined();
    clearInterval(timer);
  });
});
