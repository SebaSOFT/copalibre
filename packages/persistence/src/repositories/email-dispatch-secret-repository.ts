import type { Kysely } from 'kysely';
import { newId } from '../ids.js';
import type { Database } from '../schema.js';
import type { UnitOfWork } from '../transaction.js';

export type EmailDispatchSecretKind = 'invitation' | 'password-reset';

export interface StoreEmailDispatchSecretInput {
  readonly kind: EmailDispatchSecretKind;
  readonly secretToken: string;
  readonly expiresAt: Date | string;
}

const CONSUMED_RETENTION_MS = 24 * 60 * 60 * 1000;

/**
 * Non-streamed store for one-time tokens awaiting email delivery. Keeps
 * plaintext secrets out of `outbox_events` and scrubs each token as soon as
 * the worker delivers or resolves the message.
 */
export class EmailDispatchSecretRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async store(uow: UnitOfWork, input: StoreEmailDispatchSecretInput): Promise<string> {
    const dispatchId = newId();
    const now = new Date();
    const expiresAt = input.expiresAt instanceof Date ? input.expiresAt : new Date(input.expiresAt);
    await uow.tx
      .insertInto('email_dispatch_secrets')
      .values({
        dispatch_id: dispatchId,
        kind: input.kind,
        secret_token: input.secretToken,
        expires_at: expiresAt,
        consumed_at: null,
        created_at: now,
      })
      .execute();
    return dispatchId;
  }

  async readUnconsumed(
    dispatchId: string,
    kind: EmailDispatchSecretKind,
    now = new Date(),
  ): Promise<string | undefined> {
    const row = await this.db
      .selectFrom('email_dispatch_secrets')
      .select('secret_token')
      .where('dispatch_id', '=', dispatchId)
      .where('kind', '=', kind)
      .where('consumed_at', 'is', null)
      .where('expires_at', '>', now)
      .executeTakeFirst();
    return row?.secret_token || undefined;
  }

  async consume(dispatchId: string, now = new Date()): Promise<boolean> {
    const result = await this.db
      .updateTable('email_dispatch_secrets')
      .set({ consumed_at: now, secret_token: '' })
      .where('dispatch_id', '=', dispatchId)
      .where('consumed_at', 'is', null)
      .executeTakeFirst();
    return Number(result.numUpdatedRows) > 0;
  }

  async purgeExpired(now = new Date()): Promise<number> {
    const consumedCutoff = new Date(now.getTime() - CONSUMED_RETENTION_MS);
    const deleted = await this.db
      .deleteFrom('email_dispatch_secrets')
      .where((eb) => eb.or([eb('expires_at', '<=', now), eb('consumed_at', '<=', consumedCutoff)]))
      .returning('dispatch_id')
      .execute();
    return deleted.length;
  }
}
