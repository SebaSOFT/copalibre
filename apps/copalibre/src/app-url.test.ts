import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import {
  appUrlValidationError,
  createQueuedLineReader,
  isValidHttpAppUrl,
  promptPublicApplicationUrl,
  validateEnvFileAppUrl,
} from './app-url.js';

describe('app-url validation helpers', () => {
  it('accepts valid http and https URLs and rejects blank, malformed, or other schemes', () => {
    expect(isValidHttpAppUrl('https://play.copalibre.app')).toBe(true);
    expect(isValidHttpAppUrl('  http://localhost:8080/path  ')).toBe(true);
    expect(isValidHttpAppUrl(undefined)).toBe(false);
    expect(isValidHttpAppUrl('')).toBe(false);
    expect(isValidHttpAppUrl('   ')).toBe(false);
    expect(isValidHttpAppUrl('not-a-url')).toBe(false);
    expect(isValidHttpAppUrl('ftp://play.copalibre.app')).toBe(false);
  });

  it('formats actionable validation errors for blank and invalid values', () => {
    expect(appUrlValidationError(undefined)).toContain('COPALIBRE_APP_URL is required');
    expect(appUrlValidationError('   ')).toContain('COPALIBRE_APP_URL is required');
    expect(appUrlValidationError('ftp://example.com')).toContain(
      'COPALIBRE_APP_URL must be a valid http:// or https:// URL',
    );
    expect(appUrlValidationError('not-a-url', '--app-url')).toContain(
      '--app-url must be a valid http:// or https:// URL',
    );
    expect(appUrlValidationError('https://play.example.com')).toBeUndefined();
  });

  it('re-prompts interactively on invalid input and accepts empty input as default URL', async () => {
    const answers = ['not-a-url', 'ftp://bad.example', '  https://play.example.com  '];
    const prompts: string[] = [];
    const output: string[] = [];

    const resolved = await promptPublicApplicationUrl(
      async (prompt) => {
        prompts.push(prompt);
        return answers.shift() ?? '';
      },
      (text) => output.push(text),
    );

    expect(resolved).toBe('https://play.example.com');
    expect(prompts).toHaveLength(3);
    expect(output).toHaveLength(2);
    expect(output[0]).toContain('Invalid public application URL');

    const defaulted = await promptPublicApplicationUrl(
      async () => '   ',
      (text) => output.push(text),
    );
    expect(defaulted).toBe('http://localhost:8080');
  });

  it('queues buffered lines across consecutive prompts and rejects on premature EOF', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const reader = createQueuedLineReader(input, output);
    input.write('first-line\nsecond-line\n');

    await expect(reader.question('Q1: ')).resolves.toBe('first-line');
    await expect(reader.question('Q2: ')).resolves.toBe('second-line');

    const pending = reader.question('Q3: ');
    input.end();
    await expect(pending).rejects.toThrow(/Interactive input ended/);
    await expect(reader.question('Q4: ')).rejects.toThrow(/Interactive input ended/);
    reader.close();
  });

  it('validates COPALIBRE_APP_URL in .env files across missing, invalid, unreadable, and valid states', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'copalibre-app-url-'));
    try {
      const envPath = join(directory, '.env');
      expect(await validateEnvFileAppUrl(envPath)).toContain('.env is missing');

      await writeFile(envPath, 'POSTGRES_PASSWORD=secret\n', 'utf8');
      expect(await validateEnvFileAppUrl(envPath)).toContain('COPALIBRE_APP_URL is required');

      await writeFile(envPath, 'COPALIBRE_APP_URL=   \n', 'utf8');
      expect(await validateEnvFileAppUrl(envPath)).toContain('COPALIBRE_APP_URL is required');

      await writeFile(envPath, 'COPALIBRE_APP_URL=ftp://files.example.com\n', 'utf8');
      expect(await validateEnvFileAppUrl(envPath)).toContain(
        'COPALIBRE_APP_URL must be a valid http:// or https:// URL',
      );

      await writeFile(envPath, 'COPALIBRE_APP_URL=https://play.example.com\n', 'utf8');
      expect(await validateEnvFileAppUrl(envPath)).toBeUndefined();

      const directoryAsEnv = join(directory, 'dir-env');
      await mkdir(directoryAsEnv);
      expect(await validateEnvFileAppUrl(directoryAsEnv)).toContain('could not read .env');
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
