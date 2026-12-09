import { constants } from 'node:fs';
import { access, mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import {
  createObjectStorageAdapter,
  objectStorageConfigFromEnv,
  type ObjectStorageAdapter,
  type ObjectStorageConfig,
} from '@copalibre/object-storage';

/**
 * Verifies that `path` exists (creating it if absent), its parent directory is accessible,
 * and the current process holds real read and write permissions (`R_OK | W_OK`).
 */
export async function ensurePersistentPathWritable(path: string): Promise<void> {
  await mkdir(path, { recursive: true });
  await access(dirname(path));
  await access(path, constants.R_OK | constants.W_OK);
}

/**
 * Executes a write/read/delete probe against the active object storage profile using a unique
 * key per invocation. Read-back or byte-comparison failures trigger best-effort probe deletion
 * before rethrowing the original error; happy-path deletion errors propagate normally.
 */
export async function runObjectStorageRoundTrip(
  environment: NodeJS.ProcessEnv,
  createAdapter: (config: ObjectStorageConfig) => ObjectStorageAdapter = createObjectStorageAdapter,
): Promise<void> {
  const adapter = createAdapter(objectStorageConfigFromEnv(environment));
  const key = `doctor-probe/${randomUUID()}`;
  const probe = new TextEncoder().encode('copalibre doctor round-trip probe');
  const reference = await adapter.put(key, probe, 'text/plain');
  try {
    const read = await adapter.get(reference);
    if (Buffer.compare(Buffer.from(read.body), Buffer.from(probe)) !== 0) {
      throw new Error('read back different bytes than were written');
    }
  } catch (error) {
    await adapter.delete(reference).catch(() => undefined);
    throw error;
  }
  await adapter.delete(reference);
}
