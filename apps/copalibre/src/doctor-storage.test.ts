import { jest } from '@jest/globals';
import { chmod, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ObjectStorageAdapter } from '@copalibre/object-storage';
import { ensurePersistentPathWritable, runObjectStorageRoundTrip } from './doctor-storage.js';

describe('ensurePersistentPathWritable', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'copalibre-doctor-storage-'));
  });

  afterEach(async () => {
    await chmod(directory, 0o755).catch(() => undefined);
    await rm(directory, { recursive: true, force: true });
  });

  it('creates missing nested directories and succeeds when writable', async () => {
    const target = join(directory, 'nested', 'data');
    await expect(ensurePersistentPathWritable(target)).resolves.toBeUndefined();
  });

  it('rejects an existing read-only directory by enforcing W_OK', async () => {
    await chmod(directory, 0o555);
    await expect(ensurePersistentPathWritable(directory)).rejects.toThrow();
  });
});

describe('runObjectStorageRoundTrip', () => {
  it('writes, reads back identical bytes, and deletes the unique probe object', async () => {
    const stored = new Map<string, Uint8Array>();
    const adapter: ObjectStorageAdapter = {
      profile: 'filesystem',
      put: jest.fn<ObjectStorageAdapter['put']>(async (key, body) => {
        stored.set(key, body);
        return { key };
      }),
      get: jest.fn<ObjectStorageAdapter['get']>(async ({ key }) => {
        const body = stored.get(key);
        if (!body) throw new Error(`missing ${key}`);
        return { body };
      }),
      delete: jest.fn<ObjectStorageAdapter['delete']>(async ({ key }) => {
        stored.delete(key);
      }),
    };

    await expect(runObjectStorageRoundTrip({}, () => adapter)).resolves.toBeUndefined();
    expect(stored.size).toBe(0);
    expect(adapter.put).toHaveBeenCalledTimes(1);
    expect(adapter.get).toHaveBeenCalledTimes(1);
    expect(adapter.delete).toHaveBeenCalledTimes(1);
  });

  it('deletes the temporary probe object even when read-back throws', async () => {
    const deleted: string[] = [];
    const adapter: ObjectStorageAdapter = {
      profile: 's3',
      put: async (key) => ({ key }),
      get: async () => {
        throw new Error('read timeout');
      },
      delete: async ({ key }) => {
        deleted.push(key);
      },
    };

    await expect(runObjectStorageRoundTrip({}, () => adapter)).rejects.toThrow('read timeout');
    expect(deleted).toHaveLength(1);
    expect(deleted[0]).toMatch(/^doctor-probe\//);
  });

  it('preserves the original read error when best-effort cleanup delete also fails', async () => {
    const adapter: ObjectStorageAdapter = {
      profile: 's3',
      put: async (key) => ({ key }),
      get: async () => {
        throw new Error('original read error');
      },
      delete: async () => {
        throw new Error('cleanup delete failed');
      },
    };

    await expect(runObjectStorageRoundTrip({}, () => adapter)).rejects.toThrow(
      'original read error',
    );
  });

  it('deletes the temporary probe object before failing on byte-comparison mismatch', async () => {
    const deleted: string[] = [];
    const adapter: ObjectStorageAdapter = {
      profile: 'filesystem',
      put: async (key) => ({ key }),
      get: async () => ({ body: new TextEncoder().encode('corrupted') }),
      delete: async ({ key }) => {
        deleted.push(key);
      },
    };

    await expect(runObjectStorageRoundTrip({}, () => adapter)).rejects.toThrow(
      'read back different bytes than were written',
    );
    expect(deleted).toHaveLength(1);
  });

  it('propagates delete errors on the happy path so broken delete permissions fail doctor', async () => {
    let written: Uint8Array = new Uint8Array();
    const adapter: ObjectStorageAdapter = {
      profile: 's3',
      put: async (key, body) => {
        written = body;
        return { key };
      },
      get: async () => ({ body: written }),
      delete: async () => {
        throw new Error('delete denied');
      },
    };

    await expect(runObjectStorageRoundTrip({}, () => adapter)).rejects.toThrow('delete denied');
  });

  it('uses distinct probe keys across concurrent runs without colliding', async () => {
    const stored = new Map<string, Uint8Array>();
    const putKeys: string[] = [];
    const deletedKeys: string[] = [];
    const adapter: ObjectStorageAdapter = {
      profile: 'filesystem',
      put: async (key, body) => {
        putKeys.push(key);
        stored.set(key, body);
        return { key };
      },
      get: async ({ key }) => {
        const body = stored.get(key);
        if (!body) throw new Error(`missing ${key}`);
        return { body };
      },
      delete: async ({ key }) => {
        deletedKeys.push(key);
        stored.delete(key);
      },
    };

    await Promise.all([
      runObjectStorageRoundTrip({}, () => adapter),
      runObjectStorageRoundTrip({}, () => adapter),
    ]);

    expect(putKeys).toHaveLength(2);
    expect(new Set(putKeys).size).toBe(2);
    expect(new Set(deletedKeys)).toEqual(new Set(putKeys));
    expect(stored.size).toBe(0);
  });
});
