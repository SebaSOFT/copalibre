import { spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const SOURCE_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const CLI_EXECUTABLE = resolve(SOURCE_DIRECTORY, '../dist/main.js');

interface ProcessResult {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

function run(
  command: string,
  arguments_: readonly string[],
  cwd: string,
  environment: NodeJS.ProcessEnv = process.env,
): Promise<ProcessResult> {
  return new Promise((resolveResult, reject) => {
    const child = spawn(command, [...arguments_], {
      cwd,
      env: environment,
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

function runCli(arguments_: readonly string[], cwd: string): Promise<ProcessResult> {
  return run(process.execPath, [CLI_EXECUTABLE, ...arguments_], cwd, process.env);
}

function runCliWithTty(
  arguments_: readonly string[],
  cwd: string,
  input: string,
): Promise<ProcessResult> {
  const ptyRunner = [
    'import errno, os, pty, subprocess, sys',
    'input_data = sys.stdin.buffer.read()',
    'master, slave = pty.openpty()',
    'child = subprocess.Popen(sys.argv[1:], stdin=slave, stdout=slave, stderr=slave)',
    'os.close(slave)',
    'if input_data: os.write(master, input_data)',
    'output = bytearray()',
    'while True:',
    '  try: chunk = os.read(master, 4096)',
    '  except OSError as error:',
    '    if error.errno == errno.EIO: break',
    '    raise',
    '  if not chunk: break',
    '  output.extend(chunk)',
    'sys.stdout.buffer.write(output)',
    'sys.exit(child.wait())',
  ].join('\n');
  return new Promise((resolveResult, reject) => {
    const child = spawn(
      'python3',
      ['-c', ptyRunner, process.execPath, CLI_EXECUTABLE, ...arguments_],
      {
        cwd,
        env: process.env,
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk));
    child.once('error', reject);
    child.once('exit', (code) => resolveResult({ code, stdout, stderr }));
    child.stdin.end(input);
  });
}

/**
 * `init` deliberately never writes these (they're secrets — the next-steps output
 * tells the operator to add them by hand), so a bare `docker compose config`
 * right after `init` correctly fails on the compose file's own `${VAR:?...}`
 * required-interpolation guards. Fake values, supplied as environment
 * overrides here, stand in for "the operator filled in REQUIRED_SECRETS."
 */
function withFakeSecrets(environment: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return {
    ...environment,
    POSTGRES_PASSWORD: 'fake',
    COPALIBRE_BOOTSTRAP_TOKEN: 'fake',
    COPALIBRE_JWKS_URI: 'https://example.invalid/jwks',
    COPALIBRE_JWT_ISSUER: 'https://example.invalid',
    COPALIBRE_JWT_AUDIENCE: 'copalibre',
    COPALIBRE_OIDC_CLIENT_ID: 'fake',
    COPALIBRE_EMAIL_PROVIDER: 'smtp',
    COPALIBRE_EMAIL_FROM: 'noreply@example.invalid',
    // Only required when the optional-adapters profile's object-storage
    // service is active, but `docker compose config` interpolates every
    // service's variables regardless of active profile.
    GARAGE_RPC_SECRET: 'fake',
  };
}

async function withInstanceDirectory<T>(run: (directory: string) => Promise<T>): Promise<T> {
  const directory = await mkdtemp(resolve(tmpdir(), 'copalibre-instance-'));
  try {
    return await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

/**
 * A real `copalibre init` writes a real installation, and a
 * real `docker compose ... config` (no daemon action — Compose's own
 * client-side YAML merge/interpolation, the same "no-deploy validation"
 * style `helm lint --strict` already gives the Helm chart) confirms the
 * written file is actually well-formed and merges the way `init` promised.
 */
describe('copalibre init (integration)', () => {
  it('writes a compose file that docker compose config accepts as valid', async () => {
    await withInstanceDirectory(async (directory) => {
      const initResult = await runCli(['init'], directory);
      expect(initResult.code).toBe(0);

      const configResult = await run('docker', ['compose', 'config'], directory, withFakeSecrets());
      expect(configResult.code).toBe(0);
      expect(configResult.stderr).toBe('');

      const writtenCompose = parse(
        await readFile(resolve(directory, 'docker-compose.yml'), 'utf8'),
      ) as { services?: { doctor?: { volumes?: unknown[] } } };
      expect(writtenCompose.services?.doctor?.volumes).toEqual([
        'copalibre-data:/var/lib/copalibre',
        './modules:/var/lib/copalibre/modules:ro',
      ]);
    });
  });

  it('--module-dev merges the mount and allowlist env var onto api/worker', async () => {
    await withInstanceDirectory(async (directory) => {
      const initResult = await runCli(['init', '--module-dev'], directory);
      expect(initResult.code).toBe(0);

      // `.env`'s own COMPOSE_FILE drives this (3.1.1's correction) — no `-f`
      // flags passed here, matching how the CLI's own commands invoke Compose.
      const configResult = await run('docker', ['compose', 'config'], directory, withFakeSecrets());
      expect(configResult.code).toBe(0);

      // Exactly twice each — once per merged service (api, worker) — proves
      // the override landed on both rather than replacing the base file.
      const allowlistOccurrences = configResult.stdout.match(
        /COPALIBRE_MODULE_SOURCE_ALLOWLIST: file:\/\/\/var\/lib\/copalibre\/modules-dev/g,
      );
      expect(allowlistOccurrences).toHaveLength(2);
      const mountOccurrences = configResult.stdout.match(
        /target: \/var\/lib\/copalibre\/modules-dev/g,
      );
      expect(mountOccurrences).toHaveLength(2);
    });
  });

  it('--repair backs up existing files, preserves Compose, and prints missing service snippets', async () => {
    await withInstanceDirectory(async (directory) => {
      const initResult = await runCli(['init'], directory);
      expect(initResult.code).toBe(0);
      const composePath = resolve(directory, 'docker-compose.yml');
      await writeFile(composePath, 'services:\n  custom:\n    image: example.invalid/custom\n');
      const originalCompose = await readFile(composePath, 'utf8');

      const repairResult = await runCli(['init', '--repair'], directory);

      expect(repairResult.code).toBe(0);
      expect(repairResult.stdout).toContain('Backups:');
      expect(repairResult.stdout).toContain('services:');
      expect(repairResult.stdout).toContain('api:');
      expect(await readFile(composePath, 'utf8')).toBe(originalCompose);
      const files = await readdir(directory);
      expect(files).toEqual(
        expect.arrayContaining([expect.stringMatching(/^docker-compose\.yml\.backup\./)]),
      );
    });
  });

  it('accepts Mailgun CLI flags and writes both runtime credentials', async () => {
    await withInstanceDirectory(async (directory) => {
      const result = await runCli(
        [
          'init',
          '--skip-preflight',
          '--email-provider',
          'mailgun',
          '--email-from',
          'team@example.test',
          '--email-credential',
          'mailgun_test_key',
          '--email-domain',
          'mg.example.test',
        ],
        directory,
      );

      expect(result.code).toBe(0);
      const env = await readFile(resolve(directory, '.env'), 'utf8');
      expect(env).toContain('COPALIBRE_EMAIL_PROVIDER=mailgun');
      expect(env).toContain('COPALIBRE_EMAIL_FROM=team@example.test');
      expect(env).toContain('COPALIBRE_MAILGUN_API_KEY=mailgun_test_key');
      expect(env).toContain('COPALIBRE_MAILGUN_DOMAIN=mg.example.test');
    });
  });

  it('asks before repairing an existing installation in an interactive terminal', async () => {
    await withInstanceDirectory(async (directory) => {
      const initResult = await runCli(['init'], directory);
      expect(initResult.code).toBe(0);

      const repairResult = await runCliWithTty(['init', '--skip-preflight'], directory, 'y\n');

      expect(repairResult.code).toBe(0);
      expect(repairResult.stdout).toContain('Back up, inspect and repair it?');
      expect(repairResult.stdout).toContain('Backups:');
    });
  });

  it('re-prompts interactively when Public application URL is invalid and writes the valid URL', async () => {
    await withInstanceDirectory(async (directory) => {
      const result = await runCliWithTty(
        [
          'init',
          '--skip-preflight',
          '--email-provider',
          'smtp',
          '--email-credential',
          'smtp://host.docker.internal:1025',
          '--email-from',
          'noreply@copalibre.local',
        ],
        directory,
        [
          'not-a-url',
          'ftp://invalid.example',
          'https://play.example.test',
          '',
          '',
          '',
          '',
          '',
        ].join('\n') + '\n',
      );

      expect(result.code).toBe(0);
      expect(result.stdout).toContain('Invalid public application URL');
      const env = await readFile(resolve(directory, '.env'), 'utf8');
      expect(env).toContain('COPALIBRE_APP_URL=https://play.example.test');
    });
  });

  /**
   * `migrate`/`upgrade-check` refuse end-to-end against a real,
   * fabricated version mismatch — not the unit-level `assertVersionCompatible`
   * call already covered in `installation-marker.test.ts`/`cli.test.ts`,
   * but the actual spawned CLI reading its own marker file off disk.
   */
  it('migrate refuses end-to-end on a real version-mismatched marker', async () => {
    await withInstanceDirectory(async (directory) => {
      const initResult = await runCli(['init'], directory);
      expect(initResult.code).toBe(0);
      await writeFile(
        resolve(directory, '.copalibre', 'installation.json'),
        JSON.stringify({
          version: '0.0.1-fabricated-mismatch',
          installId: '01890000-0000-7000-8000-000000000001',
          mode: 'compose',
          createdAt: new Date().toISOString(),
        }),
      );

      const result = await runCli(['migrate'], directory);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('0.0.1-fabricated-mismatch');
    });
  });

  it('upgrade-check refuses end-to-end on a real version-mismatched marker', async () => {
    await withInstanceDirectory(async (directory) => {
      const initResult = await runCli(['init'], directory);
      expect(initResult.code).toBe(0);
      await writeFile(
        resolve(directory, '.copalibre', 'installation.json'),
        JSON.stringify({
          version: '0.0.1-fabricated-mismatch',
          installId: '01890000-0000-7000-8000-000000000001',
          mode: 'compose',
          createdAt: new Date().toISOString(),
        }),
      );

      const result = await runCli(['upgrade-check', '--target-version', '2.0.0'], directory);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('0.0.1-fabricated-mismatch');
    });
  });
});
