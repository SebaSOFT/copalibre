import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { parseEnv } from 'node:util';

const APP_URL_EXAMPLES = 'for example https://play.example.com or http://localhost:8080';

export interface QueuedLineReader {
  question(prompt: string): Promise<string>;
  close(): void;
}

/**
 * Queues incoming lines so answers typed ahead or piped into an interactive PTY
 * are never dropped between consecutive prompts.
 */
export function createQueuedLineReader(
  input: NodeJS.ReadableStream = process.stdin,
  output: NodeJS.WritableStream = process.stdout,
): QueuedLineReader {
  const rl = createInterface({ input, output });
  const lines: string[] = [];
  const waiting: { resolve: (line: string) => void; reject: (error: Error) => void }[] = [];
  let closed = false;

  rl.on('line', (line) => {
    const next = waiting.shift();
    if (next) next.resolve(line);
    else lines.push(line);
  });
  rl.on('close', () => {
    closed = true;
    for (const next of waiting.splice(0)) {
      next.reject(new Error('Interactive input ended before all prompts were answered'));
    }
  });

  return {
    question(prompt: string): Promise<string> {
      output.write(prompt);
      const buffered = lines.shift();
      if (buffered !== undefined) return Promise.resolve(buffered);
      if (closed) {
        return Promise.reject(
          new Error('Interactive input ended before all prompts were answered'),
        );
      }
      return new Promise((resolve, reject) => waiting.push({ resolve, reject }));
    },
    close(): void {
      rl.close();
    },
  };
}

export function isValidHttpAppUrl(value: string | undefined): boolean {
  const trimmed = value?.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function appUrlValidationError(
  value: string | undefined,
  label = 'COPALIBRE_APP_URL',
): string | undefined {
  if (!value?.trim()) {
    return `${label} is required and must not be blank (${APP_URL_EXAMPLES})`;
  }
  if (!isValidHttpAppUrl(value)) {
    return `${label} must be a valid http:// or https:// URL (${APP_URL_EXAMPLES})`;
  }
  return undefined;
}

export async function promptPublicApplicationUrl(
  ask: (prompt: string) => Promise<string>,
  write: (text: string) => void,
  defaultUrl = 'http://localhost:8080',
): Promise<string> {
  for (;;) {
    const entered = await ask(`Public application URL [${defaultUrl}]: `);
    const candidate = entered.trim() || defaultUrl;
    if (isValidHttpAppUrl(candidate)) return candidate;
    write(
      `Invalid public application URL: enter a valid http:// or https:// URL (${APP_URL_EXAMPLES}).\n`,
    );
  }
}

export async function validateEnvFileAppUrl(envPath: string): Promise<string | undefined> {
  if (!existsSync(envPath)) {
    return `.env is missing; configure COPALIBRE_APP_URL (${APP_URL_EXAMPLES}) in .env`;
  }
  try {
    const parsed = parseEnv(await readFile(envPath, 'utf8'));
    const problem = appUrlValidationError(parsed.COPALIBRE_APP_URL);
    return problem ? `${problem}; configure COPALIBRE_APP_URL in .env` : undefined;
  } catch (error) {
    return `could not read .env (${(error as Error).message}); configure COPALIBRE_APP_URL (${APP_URL_EXAMPLES}) in .env`;
  }
}
