import type { Kysely } from 'kysely';
import { sql } from 'kysely';
import type { Migration } from 'kysely/migration';

/**
 * Out-of-band storage for one-time secret tokens (password resets, organization
 * invitations) so `outbox_events` payloads never hold plaintext credentials.
 * Worker handlers read and scrub the token upon delivery; expired rows are
 * purged alongside soft-deleted records.
 */
export const emailDispatchSecrets: Migration = {
  async up(db: Kysely<unknown>): Promise<void> {
    await db.schema
      .createTable('email_dispatch_secrets')
      .addColumn('dispatch_id', 'uuid', (col) => col.primaryKey())
      .addColumn('kind', 'text', (col) => col.notNull())
      .addColumn('secret_token', 'text', (col) => col.notNull())
      .addColumn('expires_at', 'timestamptz', (col) => col.notNull())
      .addColumn('consumed_at', 'timestamptz')
      .addColumn('created_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
      )
      .execute();

    await db.schema
      .createIndex('email_dispatch_secrets_expires_at_idx')
      .on('email_dispatch_secrets')
      .column('expires_at')
      .execute();
  },

  async down(db: Kysely<unknown>): Promise<void> {
    await db.schema.dropTable('email_dispatch_secrets').execute();
  },
};
