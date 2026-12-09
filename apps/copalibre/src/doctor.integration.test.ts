import { spawn } from 'node:child_process';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  InstalledModuleRepository,
  newId,
  withTransaction,
} from '../../../packages/persistence/src/index.js';
import {
  createMigratedDatabase,
  type ScratchDatabase,
} from '../../../packages/persistence/src/test-support/scratch-database.js';
import { renderBanner } from './banner.js';

const SOURCE_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const CLI_EXECUTABLE = resolve(SOURCE_DIRECTORY, '../dist/main.js');
const REPOSITORY_ROOT = resolve(SOURCE_DIRECTORY, '../../..');

describe('copalibre doctor command (integration)', () => {
  it('reports missing configuration and exits non-zero without starting a role', async () => {
    const dataDirectory = await mkdtemp(resolve(tmpdir(), 'copalibre-doctor-'));
    try {
      const result = await runDoctorProcess(dataDirectory);

      expect(result.code).toBe(1);
      expect(result.stdout).toContain('FAIL secret:DATABASE_URL: DATABASE_URL is required');
      expect(result.stdout).toContain(
        'FAIL secret:COPALIBRE_BOOTSTRAP_TOKEN: COPALIBRE_BOOTSTRAP_TOKEN is required',
      );
      expect(result.stdout).toContain('FAIL oidc-config:');
      // Only the startup banner — no stray diagnostic noise beyond it.
      expect(result.stderr).toBe(renderBanner());
    } finally {
      await rm(dataDirectory, { force: true, recursive: true });
    }
  });

  it('checks the host .env and stops before Docker Compose when required values are missing', async () => {
    const dataDirectory = await mkdtemp(resolve(tmpdir(), 'copalibre-doctor-data-'));
    const installationDirectory = await mkdtemp(resolve(tmpdir(), 'copalibre-doctor-host-'));
    try {
      await writeFile(join(installationDirectory, '.env'), 'COPALIBRE_APP_URL=\n', 'utf8');
      const result = await runDoctorProcess(
        dataDirectory,
        { COMPOSE_FILE: 'docker-compose.yml' },
        ['doctor'],
        {
          cwd: installationDirectory,
          inContainer: false,
        },
      );

      expect(result.code).toBe(1);
      expect(result.stdout).toContain('FAIL host-env:database:');
      expect(result.stdout).toContain('FAIL host-env:COPALIBRE_APP_URL:');
      expect(result.stdout).not.toContain('preflight:docker-socket');
    } finally {
      await rm(dataDirectory, { force: true, recursive: true });
      await rm(installationDirectory, { force: true, recursive: true });
    }
  });

  /**
   * The object-storage round-trip check — against real
   * infrastructure both times: real Garage with wrong credentials for the S3
   * profile, a real read-only directory for the filesystem profile. Neither
   * scenario is reachable through `objectStorageConfigFromEnv`'s unit tests
   * (it never fails to resolve a config), so this is the only place either
   * failure mode is actually exercised.
   */
  it('fails the object-storage check clearly against a misconfigured S3 bucket/credential', async () => {
    const dataDirectory = await mkdtemp(resolve(tmpdir(), 'copalibre-doctor-'));
    try {
      const result = await runDoctorProcess(dataDirectory, {
        COPALIBRE_OBJECT_STORAGE_URL: 'http://localhost:9000',
        COPALIBRE_OBJECT_STORAGE_ACCESS_KEY: 'wrong-access-key',
        COPALIBRE_OBJECT_STORAGE_SECRET_KEY: 'wrong-secret-key',
        COPALIBRE_OBJECT_STORAGE_BUCKET: 'copalibre-dev',
      });

      expect(result.stdout).toContain('FAIL object-storage: Object storage round-trip failed:');
    } finally {
      await rm(dataDirectory, { force: true, recursive: true });
    }
  });

  it('fails both persistent-path and object-storage clearly against a read-only filesystem path', async () => {
    const dataDirectory = await mkdtemp(resolve(tmpdir(), 'copalibre-doctor-'));
    await chmod(dataDirectory, 0o444);
    try {
      const result = await runDoctorProcess(dataDirectory);
      expect(result.stdout).toContain('FAIL persistent-path:');
      expect(result.stdout).toContain('FAIL object-storage: Object storage round-trip failed:');
    } finally {
      await chmod(dataDirectory, 0o755);
      await rm(dataDirectory, { force: true, recursive: true });
    }
  });

  it('passes persistent-path, object-storage, and data:module-assets when filesystem assets exist', async () => {
    const dataDirectory = await mkdtemp(resolve(tmpdir(), 'copalibre-doctor-'));
    let scratch: ScratchDatabase | undefined;
    try {
      scratch = await createMigratedDatabase('doctor_assets_pass');
      const assetKey = 'modules/rink-hockey/1.1.1/rink-hockey-01.jpg';
      const assetDir = join(dataDirectory, 'objects', 'modules', 'rink-hockey', '1.1.1');
      await mkdir(assetDir, { recursive: true });
      await writeFile(join(assetDir, 'rink-hockey-01.jpg'), Buffer.from([0xff, 0xd8, 0xff]));

      const modules = new InstalledModuleRepository(scratch.db);
      await withTransaction(scratch.db, async (uow) => {
        const installed = await modules.save(uow, {
          kind: 'discipline',
          alias: 'rink-hockey',
          version: '1.1.1',
          documentId: newId(),
          attribution: { author: 'CopaLibre', licence: 'MIT' },
          requiresCopalibre: '^2.0.0',
          sourceKind: 'curated',
          sourceRepositoryUrl: 'https://github.com/SebaSOFT/copalibre-modules.git',
          organizationId: '00000000-0000-7000-8000-000000000000',
          actor: 'integration-test',
          authorizationContext: 'system',
        });
        await modules.saveAsset(uow, {
          moduleId: installed.moduleId,
          path: 'rink-hockey-01.jpg',
          kind: 'background',
          contentType: 'image/jpeg',
          sizeBytes: 3,
          storageBucket: 'filesystem',
          storageKey: assetKey,
        });
      });

      const result = await runDoctorProcess(dataDirectory, {
        DATABASE_URL: scratch.connectionString,
      });

      expect(result.stdout).toContain('PASS persistent-path:');
      expect(result.stdout).toContain('PASS object-storage:');
      expect(result.stdout).toContain('PASS data:module-assets: 1 installed module asset(s)');
    } finally {
      await scratch?.drop();
      await rm(dataDirectory, { force: true, recursive: true });
    }
  });

  it('warns on data:module-assets with ENOENT and filesystem remedy when a filesystem asset is missing', async () => {
    const dataDirectory = await mkdtemp(resolve(tmpdir(), 'copalibre-doctor-'));
    let scratch: ScratchDatabase | undefined;
    try {
      scratch = await createMigratedDatabase('doctor_assets_enoent');
      const modules = new InstalledModuleRepository(scratch.db);
      await withTransaction(scratch.db, async (uow) => {
        const installed = await modules.save(uow, {
          kind: 'discipline',
          alias: 'rink-hockey',
          version: '1.1.1',
          documentId: newId(),
          attribution: { author: 'CopaLibre', licence: 'MIT' },
          requiresCopalibre: '^2.0.0',
          sourceKind: 'curated',
          sourceRepositoryUrl: 'https://github.com/SebaSOFT/copalibre-modules.git',
          organizationId: '00000000-0000-7000-8000-000000000000',
          actor: 'integration-test',
          authorizationContext: 'system',
        });
        await modules.saveAsset(uow, {
          moduleId: installed.moduleId,
          path: 'rink-hockey-01.jpg',
          kind: 'background',
          contentType: 'image/jpeg',
          sizeBytes: 3,
          storageBucket: 'filesystem',
          storageKey: 'modules/rink-hockey/1.1.1/rink-hockey-01.jpg',
        });
      });

      const result = await runDoctorProcess(dataDirectory, {
        DATABASE_URL: scratch.connectionString,
      });

      expect(result.stdout).toContain('WARN data:module-assets:');
      expect(result.stdout).toContain('rink-hockey@1.1.1 rink-hockey-01.jpg');
      expect(result.stdout).toContain('(ENOENT)');
      expect(result.stdout).toContain('COPALIBRE_DATA_DIR');
      expect(result.stdout).toContain('copalibre-data');
      expect(result.stdout).not.toContain('COPALIBRE_OBJECT_STORAGE_');
    } finally {
      await scratch?.drop();
      await rm(dataDirectory, { force: true, recursive: true });
    }
  });

  /**
   * `--fix` piped through a child process's stdout/stderr has no TTY —
   * exactly the "operator ran this from a script or CI job" case
   * in which `doctor` must never mutate data. A reachable, migrated database is required to reach
   * the repair step at all: without `DATABASE_URL` `--fix` is a silent no-op, and against an
   * unmigrated one the integrity probe fails first. The suite provisions its own scratch database
   * so neither depends on what the shared one happens to hold.
   */
  it('reports that --fix requires a TTY and applies nothing when stdin is piped', async () => {
    const dataDirectory = await mkdtemp(resolve(tmpdir(), 'copalibre-doctor-'));
    let scratch: ScratchDatabase | undefined;
    try {
      scratch = await createMigratedDatabase('doctor_fix');
      const result = await runDoctorProcess(
        dataDirectory,
        { DATABASE_URL: scratch.connectionString },
        ['doctor', '--fix'],
      );
      expect(result.stdout).toContain('--fix requires an interactive terminal (TTY)');
      expect(result.stdout).toContain('no repairs were applied');
    } finally {
      await scratch?.drop();
      await rm(dataDirectory, { force: true, recursive: true });
    }
  });
});

function runDoctorProcess(
  dataDirectory: string,
  extraEnvironment: NodeJS.ProcessEnv = {},
  args: readonly string[] = ['doctor'],
  options: { readonly cwd?: string; readonly inContainer?: boolean } = {},
): Promise<{
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}> {
  return new Promise((resolveResult, reject) => {
    const child = spawn(process.execPath, [CLI_EXECUTABLE, ...args], {
      cwd: options.cwd ?? REPOSITORY_ROOT,
      env: {
        ...process.env,
        COPALIBRE_IN_CONTAINER: options.inContainer === false ? 'false' : 'true',
        COPALIBRE_DATA_DIR: dataDirectory,
        DATABASE_URL: '',
        COPALIBRE_APP_URL: '',
        COPALIBRE_BOOTSTRAP_TOKEN: '',
        COPALIBRE_JWKS_URI: '',
        COPALIBRE_JWT_ISSUER: '',
        COPALIBRE_JWT_AUDIENCE: '',
        COPALIBRE_EMAIL_PROVIDER: '',
        COPALIBRE_EMAIL_FROM: '',
        COPALIBRE_SMTP_URL: '',
        ...extraEnvironment,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk));
    child.once('error', reject);
    child.once('exit', (code) => resolveResult({ code, stdout, stderr }));
  });
}
