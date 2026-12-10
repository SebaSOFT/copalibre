import { jest } from '@jest/globals';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCli } from '../cli.js';
import { writeInstallationMarker } from '../installation-marker.js';
import type { ProcessRunner } from '../process-runner.js';

async function withDirectory<T>(run: (directory: string) => Promise<T>): Promise<T> {
  const originalDirectory = process.cwd();
  const directory = await mkdtemp(join(tmpdir(), 'copalibre-restart-test-'));
  process.chdir(directory);
  try {
    return await run(directory);
  } finally {
    process.chdir(originalDirectory);
    await rm(directory, { recursive: true, force: true });
  }
}

function muteOutput(): () => void {
  const stdout = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
  const stderr = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
  return () => {
    stdout.mockRestore();
    stderr.mockRestore();
  };
}

describe('copalibre restart', () => {
  it('stops, starts PostgreSQL, runs doctor, then starts services with health waiting', async () => {
    await withDirectory(async (directory) => {
      await writeFile(join(directory, 'docker-compose.yml'), 'services: {}\n');
      const run = jest.fn<ProcessRunner['run']>(async () => 0);
      const restore = muteOutput();
      try {
        await expect(runCli(['restart'], {}, { run })).resolves.toBe(0);
        expect(run.mock.calls.map((call) => call[1])).toEqual([
          ['compose', 'stop'],
          ['compose', 'up', '--detach', '--wait', 'postgres'],
          ['compose', 'run', '--rm', '--env', 'COPALIBRE_DOCTOR_BEFORE_START=true', 'doctor'],
          ['compose', 'up', '--detach', '--wait'],
          ['compose', 'rm', '--force', 'database-setup', 'migrate'],
        ]);
      } finally {
        restore();
      }
    });
  });

  it('skips doctor only when --no-doctor is provided', async () => {
    await withDirectory(async (directory) => {
      await writeFile(join(directory, 'docker-compose.yml'), 'services: {}\n');
      const run = jest.fn<ProcessRunner['run']>(async () => 0);
      const restore = muteOutput();
      try {
        await expect(runCli(['restart', '--no-doctor'], {}, { run })).resolves.toBe(0);
        expect(run.mock.calls.map((call) => call[1])).toEqual([
          ['compose', 'stop'],
          ['compose', 'up', '--detach', '--wait', 'postgres'],
          ['compose', 'up', '--detach', '--wait'],
          ['compose', 'rm', '--force', 'database-setup', 'migrate'],
        ]);
      } finally {
        restore();
      }
    });
  });

  it('stops and restarts development Compose profiles without managing host processes', async () => {
    await withDirectory(async (directory) => {
      await writeFile(join(directory, 'docker-compose.dev.yml'), 'services: {}\n');
      const run = jest.fn<ProcessRunner['run']>(async () => 0);
      const restore = muteOutput();
      const profile = ['compose', '-f', 'docker-compose.dev.yml', '--profile', 'infrastructure'];
      try {
        await expect(runCli(['restart', '--dev'], {}, { run })).resolves.toBe(0);
        expect(run.mock.calls.map((call) => call[1])).toEqual([
          [...profile, 'stop'],
          [...profile, 'up', '--detach', '--wait'],
          [
            'compose',
            '-f',
            'docker-compose.dev.yml',
            '--profile',
            'containerized',
            'rm',
            '--force',
            'migrate',
          ],
          [
            'compose',
            '-f',
            'docker-compose.dev.yml',
            '--profile',
            'containerized',
            'rm',
            '--stop',
            '--force',
            'object-storage-init',
          ],
        ]);
      } finally {
        restore();
      }
    });
  });

  it('removes nothing when the stack did not come back up', async () => {
    await withDirectory(async (directory) => {
      await writeFile(join(directory, 'docker-compose.yml'), 'services: {}\n');
      const run = jest.fn<ProcessRunner['run']>(async (_command, arguments_) =>
        arguments_.join(' ') === 'compose up --detach --wait' ? 5 : 0,
      );
      const restore = muteOutput();
      try {
        await expect(runCli(['restart'], {}, { run })).resolves.toBe(5);
        expect(run.mock.calls.some((call) => call[1].includes('rm'))).toBe(false);
      } finally {
        restore();
      }
    });
  });

  it('refuses Kubernetes mode with a rollout alternative', async () => {
    await withDirectory(async (directory) => {
      await writeInstallationMarker(directory, '1.2.6', {
        release: 'copalibre',
        namespace: 'production',
      });
      const run = jest.fn<ProcessRunner['run']>(async () => 0);
      const restore = muteOutput();
      try {
        await expect(runCli(['restart'], {}, { run })).resolves.toBe(1);
        expect(run).not.toHaveBeenCalled();
      } finally {
        restore();
      }
    });
  });

  it('emits WARN compose:doctor-volume when doctor omits the data mount under filesystem storage', async () => {
    await withDirectory(async (directory) => {
      await writeFile(
        join(directory, 'docker-compose.yml'),
        'services:\n  doctor:\n    image: copalibre\n',
      );
      const run = jest.fn<ProcessRunner['run']>(async () => 0);
      const chunks: string[] = [];
      const stdout = jest.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
        chunks.push(String(chunk));
        return true;
      });
      const stderr = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
      try {
        await expect(runCli(['restart'], {}, { run })).resolves.toBe(0);
        expect(chunks.join('')).toContain('WARN compose:doctor-volume:');
        expect(run.mock.calls[2]?.[1]).toEqual([
          'compose',
          'run',
          '--rm',
          '--env',
          'COPALIBRE_DOCTOR_BEFORE_START=true',
          'doctor',
        ]);
      } finally {
        stdout.mockRestore();
        stderr.mockRestore();
      }
    });
  });

  it('stays silent on compose:doctor-volume with --no-doctor, mounted volume, or S3 storage', async () => {
    await withDirectory(async (directory) => {
      await writeFile(
        join(directory, 'docker-compose.yml'),
        'services:\n  doctor:\n    image: copalibre\n',
      );
      const run = jest.fn<ProcessRunner['run']>(async () => 0);
      const chunks: string[] = [];
      const stdout = jest.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
        chunks.push(String(chunk));
        return true;
      });
      const stderr = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
      try {
        await expect(runCli(['restart', '--no-doctor'], {}, { run })).resolves.toBe(0);
        await expect(
          runCli(
            ['restart'],
            {
              COPALIBRE_OBJECT_STORAGE_URL: 'http://object-storage:3900',
              COPALIBRE_OBJECT_STORAGE_ACCESS_KEY: 'ak',
              COPALIBRE_OBJECT_STORAGE_SECRET_KEY: 'sk',
              COPALIBRE_OBJECT_STORAGE_BUCKET: 'copalibre',
            },
            { run },
          ),
        ).resolves.toBe(0);
        await writeFile(
          join(directory, 'docker-compose.yml'),
          'services:\n  doctor:\n    volumes:\n      - copalibre-data:/var/lib/copalibre\n',
        );
        await expect(runCli(['restart'], {}, { run })).resolves.toBe(0);
        expect(chunks.join('')).not.toContain('compose:doctor-volume');
      } finally {
        stdout.mockRestore();
        stderr.mockRestore();
      }
    });
  });
});
