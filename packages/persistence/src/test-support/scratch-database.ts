import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import DatabaseConstructor from 'better-sqlite3';
import { Kysely, ParseJSONResultsPlugin, SqliteDialect } from 'kysely';
import { Client } from 'pg';
import { createDatabase, destroyDatabase } from '../database.js';
import { migrateToLatest } from '../migrations/index.js';
import type { Database } from '../schema.js';
import {
  registerTestDatabase,
  testDialectFromEnv,
  type PersistenceTestDialect,
} from './test-dialect.js';

/**
 * Integration-test harness: each suite provisions its own scratch database on
 * the server pointed at by DATABASE_URL (docker-compose.dev.yml locally, a
 * service container in CI), so suites never share state.
 *
 * PostgreSQL migrated databases clone a single pre-migrated template database
 * (`copalibre_tpl_<8hex>`) created once per migration hash under a session
 * advisory lock, avoiding repeated 50-migration DDL execution across suites.
 */

export interface ScratchDatabase {
  readonly db: Kysely<Database>;
  readonly dialect: PersistenceTestDialect;
  readonly connectionString: string;
  drop(): Promise<void>;
}

const TEMPLATE_ADVISORY_LOCK_KEY = '91827364501';
const ensuredTemplates = new Map<string, Promise<string>>();

function adminConnectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Start Postgres with "docker compose -f docker-compose.dev.yml up -d postgres" and export DATABASE_URL.',
    );
  }
  return url;
}

export async function createScratchDatabase(label: string): Promise<ScratchDatabase> {
  if (testDialectFromEnv() === 'sqlite') return createSqliteScratchDatabase(label);
  return createPostgresScratchDatabase(label);
}

function computeTemplateDatabaseName(): string {
  const migrationsDir = fileURLToPath(new URL('../migrations', import.meta.url));
  const entries = readdirSync(migrationsDir);
  const tsFiles = entries.filter(
    (name) =>
      name.endsWith('.ts') &&
      !name.endsWith('.test.ts') &&
      !name.endsWith('.integration.test.ts') &&
      !name.endsWith('.d.ts'),
  );
  const files = (
    tsFiles.length > 0
      ? tsFiles
      : entries.filter(
          (name) =>
            name.endsWith('.js') &&
            !name.endsWith('.test.js') &&
            !name.endsWith('.integration.test.js'),
        )
  ).sort();

  const hash = createHash('sha256');
  for (const filename of files) {
    hash.update(filename);
    hash.update('\0');
    hash.update(readFileSync(join(migrationsDir, filename)));
  }
  return `copalibre_tpl_${hash.digest('hex').slice(0, 8)}`;
}

async function withAdminClient<T>(
  adminUrl: string,
  fn: (client: Client) => Promise<T>,
): Promise<T> {
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end().catch(() => {});
  }
}

async function terminateDatabaseConnections(client: Client, dbName: string): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const { rows } = await client.query<{ pid: number }>(
      `SELECT pid FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
      [dbName],
    );
    if (rows.length === 0) return;
    await client.query(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
      [dbName],
    );
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

async function provisionTemplateDatabase(adminUrl: string, templateName: string): Promise<string> {
  return withAdminClient(adminUrl, async (client) => {
    await client.query('SELECT pg_advisory_lock($1::bigint)', [TEMPLATE_ADVISORY_LOCK_KEY]);
    try {
      const existing = await client.query<{ datistemplate: boolean; datallowconn: boolean }>(
        `SELECT datistemplate, datallowconn FROM pg_database WHERE datname = $1`,
        [templateName],
      );
      const row = existing.rows[0];
      if (row?.datistemplate === true && row?.datallowconn === false) {
        return templateName;
      }

      if (row) {
        await terminateDatabaseConnections(client, templateName);
        await client.query(
          `ALTER DATABASE "${templateName}" WITH IS_TEMPLATE false ALLOW_CONNECTIONS true`,
        );
        await client.query(`DROP DATABASE IF EXISTS "${templateName}" WITH (FORCE)`);
      }

      await client.query(`CREATE DATABASE "${templateName}"`);
      const templateUrl = replaceDatabaseName(adminUrl, templateName);
      const templateDb = createDatabase({ connectionString: templateUrl, maxConnections: 2 });
      try {
        const { error } = await migrateToLatest(templateDb);
        if (error) throw error;
      } catch (error) {
        await templateDb.destroy().catch(() => {});
        await terminateDatabaseConnections(client, templateName);
        await client
          .query(`DROP DATABASE IF EXISTS "${templateName}" WITH (FORCE)`)
          .catch(() => {});
        throw error;
      }
      await templateDb.destroy();

      await terminateDatabaseConnections(client, templateName);
      await client.query(
        `ALTER DATABASE "${templateName}" WITH ALLOW_CONNECTIONS false IS_TEMPLATE true`,
      );
      return templateName;
    } finally {
      await client
        .query('SELECT pg_advisory_unlock($1::bigint)', [TEMPLATE_ADVISORY_LOCK_KEY])
        .catch(() => {});
    }
  });
}

function ensurePostgresTemplateDatabase(adminUrl: string): Promise<string> {
  const templateName = computeTemplateDatabaseName();
  const cacheKey = `${adminUrl}\0${templateName}`;
  const cached = ensuredTemplates.get(cacheKey);
  if (cached) return cached;

  const pending = provisionTemplateDatabase(adminUrl, templateName).catch((error) => {
    ensuredTemplates.delete(cacheKey);
    throw error;
  });
  ensuredTemplates.set(cacheKey, pending);
  return pending;
}

async function createDatabaseWithRetry(
  client: Client,
  name: string,
  templateName?: string,
): Promise<void> {
  const createSql = templateName
    ? `CREATE DATABASE "${name}" TEMPLATE "${templateName}"`
    : `CREATE DATABASE "${name}"`;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      await client.query(createSql);
      return;
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (templateName && code === '55006' && attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
        continue;
      }
      throw error;
    }
  }
}

async function createPostgresScratchDatabase(
  label: string,
  templateName?: string,
): Promise<ScratchDatabase> {
  const adminUrl = adminConnectionString();
  // Unquoted identifiers only: strip anything that is not [a-z0-9_].
  const safeLabel = label.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const suffix = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
    .toString(36)
    .padStart(3, '0')}`;
  const name = `copalibre_test_${safeLabel}_${suffix}`.toLowerCase();

  await withAdminClient(adminUrl, (client) => createDatabaseWithRetry(client, name, templateName));

  const scratchUrl = replaceDatabaseName(adminUrl, name);
  const db = registerTestDatabase(
    createDatabase({ connectionString: scratchUrl, maxConnections: 4 }),
    'postgres',
  );

  return {
    db,
    dialect: 'postgres',
    connectionString: scratchUrl,
    async drop() {
      await destroyDatabase(db);
      await withAdminClient(adminUrl, (client) =>
        client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`),
      );
    },
  };
}

function createSqliteScratchDatabase(label: string): ScratchDatabase {
  const sqlite = new DatabaseConstructor(':memory:');
  sqlite.pragma('foreign_keys = ON');
  sqlite.function('now', () => new Date().toISOString());
  const db = registerTestDatabase(
    new Kysely<Database>({
      dialect: new SqliteDialect({ database: sqliteDriverWithDateBindings(sqlite) }),
      plugins: [new ParseJSONResultsPlugin({ shouldParse: isJsonDocument })],
    }),
    'sqlite',
  );

  return {
    db,
    dialect: 'sqlite',
    connectionString: `sqlite::memory:${label}`,
    async drop() {
      await db.destroy();
    },
  };
}

/** Kysely's SQLite dialect delegates bindings to better-sqlite3, which has no Date binding. */
function sqliteDriverWithDateBindings(database: DatabaseConstructor.Database) {
  return {
    close: () => database.close(),
    prepare(query: string) {
      const statement = database.prepare(query);
      const bind = (parameters: readonly unknown[]) =>
        parameters.map((parameter) => {
          if (parameter instanceof Date) return parameter.toISOString();
          if (typeof parameter === 'boolean') return parameter ? 1 : 0;
          return parameter;
        });
      return {
        reader: statement.reader,
        all: (parameters: readonly unknown[]) => statement.all(bind(parameters)),
        run: (parameters: readonly unknown[]) => statement.run(bind(parameters)),
        iterate: (parameters: readonly unknown[]) => statement.iterate(bind(parameters)),
      };
    },
  };
}

/**
 * Kysely's default heuristic treats any `{...}` string as JSON. Rule-script
 * expressions use that syntax too (`{{ score.home }}`), so only parse strings
 * that are in fact complete JSON documents.
 */
function isJsonDocument(value: string): boolean {
  if (!(
    (value.startsWith('{') && value.endsWith('}')) ||
    (value.startsWith('[') && value.endsWith(']'))
  )) {
    return false;
  }
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

/** Scratch database with every migration already applied. */
export async function createMigratedDatabase(label: string): Promise<ScratchDatabase> {
  if (testDialectFromEnv() === 'sqlite') {
    const scratch = await createSqliteScratchDatabase(label);
    const { error } = await migrateToLatest(scratch.db);
    if (error) {
      await scratch.drop();
      throw new Error(
        `SQLite portable migration setup failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    return scratch;
  }

  const adminUrl = adminConnectionString();
  const templateName = await ensurePostgresTemplateDatabase(adminUrl);
  return createPostgresScratchDatabase(label, templateName);
}

function replaceDatabaseName(connectionString: string, name: string): string {
  const url = new URL(connectionString);
  url.pathname = `/${name}`;
  return url.toString();
}
