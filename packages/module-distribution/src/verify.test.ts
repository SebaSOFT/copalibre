import type { ObjectStorageAdapter, StorageProfile } from '@copalibre/object-storage';
import type { InstalledModuleAsset } from '@copalibre/persistence';
import {
  ASSET_STORAGE_REMEDY,
  FILESYSTEM_ASSET_STORAGE_REMEDY,
  describeAssetStorageProblem,
  evaluateCoreVersionCompatibility,
  readInstalledAsset,
  verifyAssets,
} from './verify.js';

function installed(requiresCopalibre: string) {
  return { alias: 'football', version: '1.0.0', requiresCopalibre };
}

describe('evaluateCoreVersionCompatibility', () => {
  it('returns undefined when the version satisfies the declared range', () => {
    expect(evaluateCoreVersionCompatibility('2.3.0', installed('^2.0.0'))).toBeUndefined();
  });

  it('returns a core-version failure naming the range and the given version', () => {
    const failure = evaluateCoreVersionCompatibility('1.9.0', installed('^2.0.0'));
    expect(failure).toEqual({
      stage: 'core-version',
      message: 'requires CopaLibre ^2.0.0, but this installation runs 1.9.0',
    });
  });

  it('evaluates a target version the installation is not currently running', () => {
    // The same function call shape used for a pre-upgrade check: the version
    // passed in need not be the version currently installed.
    expect(evaluateCoreVersionCompatibility('3.0.0', installed('^2.0.0'))).toEqual({
      stage: 'core-version',
      message: 'requires CopaLibre ^2.0.0, but this installation runs 3.0.0',
    });
  });

  it('includes prereleases, matching the running-version check', () => {
    expect(
      evaluateCoreVersionCompatibility('2.0.0-beta.1', installed('^2.0.0-beta.0')),
    ).toBeUndefined();
  });
});

/** The smallest possible valid PNG: a real, parseable 1x1 transparent pixel. */
const MINIMAL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAIAAAUAAen63NgAAAAASUVORK5CYII=',
  'base64',
);

function asset(path: string, storageBucket: string): InstalledModuleAsset {
  return {
    assetId: `a-${path}`,
    moduleId: 'm-1',
    path,
    kind: 'logo',
    contentType: 'image/png',
    sizeBytes: MINIMAL_PNG.byteLength,
    storageBucket,
    storageKey: `modules/rink-hockey/1.0.0/${path}`,
  };
}

function storage(profile: StorageProfile, present: readonly string[]): ObjectStorageAdapter {
  return {
    profile,
    put: async (key) => ({ key }),
    delete: async () => undefined,
    get: async ({ key }) => {
      if (!present.some((path) => key.endsWith(path))) throw new Error('NoSuchKey: secret-host');
      return { body: MINIMAL_PNG };
    },
  };
}

describe('verifyAssets', () => {
  it('passes when every asset is recorded under the active profile and readable', async () => {
    expect(await verifyAssets(storage('s3', ['logo.png']), [asset('logo.png', 's3')])).toEqual([]);
    expect(
      await verifyAssets(storage('filesystem', ['logo.png']), [asset('logo.png', 'filesystem')]),
    ).toEqual([]);
  });

  it('names the asset and both profiles when it was imported under another profile', async () => {
    const failures = await verifyAssets(storage('s3', ['logo.png']), [
      asset('logo.png', 'filesystem'),
    ]);

    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ stage: 'asset', field: 'logo.png' });
    expect(failures[0]?.message).toContain('"filesystem"');
    expect(failures[0]?.message).toContain('"s3"');
    expect(failures[0]?.message).toContain(ASSET_STORAGE_REMEDY);
  });

  it('reports an s3-recorded asset under filesystem storage with both profiles and object-storage remediation', async () => {
    const failures = await verifyAssets(storage('filesystem', []), [asset('logo.png', 's3')]);

    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ stage: 'asset', field: 'logo.png' });
    expect(failures[0]?.message).toContain('"s3"');
    expect(failures[0]?.message).toContain('"filesystem"');
    expect(failures[0]?.message).toContain('COPALIBRE_OBJECT_STORAGE_URL');
    expect(failures[0]?.message).toContain('add the module again');
    expect(failures[0]?.message).not.toMatch(/https?:|=/);
  });

  it('reports a missing object under s3 as a failure with object-storage remediation and no secret leak', async () => {
    const failures = await verifyAssets(storage('s3', []), [asset('logo.png', 's3')]);

    expect(failures).toHaveLength(1);
    expect(failures[0]?.message).toContain('logo.png');
    expect(failures[0]?.message).toContain('missing or unreadable');
    expect(failures[0]?.message).toContain(ASSET_STORAGE_REMEDY);
    // The reason is the error's class, never its message, which can carry a host or a credential.
    expect(failures[0]?.message).not.toContain('secret-host');
  });

  it('reports ENOENT and EACCES under filesystem storage with filesystem remediation and no S3 vars or paths', async () => {
    for (const code of ['ENOENT', 'EACCES'] as const) {
      const fsStorage: ObjectStorageAdapter = {
        profile: 'filesystem',
        put: async (key) => ({ key }),
        delete: async () => undefined,
        get: async () => {
          throw Object.assign(new Error(`${code}: /var/lib/copalibre/secret/path`), { code });
        },
      };
      const failures = await verifyAssets(fsStorage, [asset('logo.png', 'filesystem')]);

      expect(failures).toHaveLength(1);
      expect(failures[0]?.message).toContain(`(${code})`);
      expect(failures[0]?.message).toContain(FILESYSTEM_ASSET_STORAGE_REMEDY);
      expect(failures[0]?.message).toContain('COPALIBRE_DATA_DIR');
      expect(failures[0]?.message).toContain('copalibre-data');
      expect(failures[0]?.message).not.toContain('COPALIBRE_OBJECT_STORAGE_');
      expect(failures[0]?.message).not.toContain('/var/lib/copalibre/secret/path');
      expect(failures[0]?.message).not.toMatch(/https?:|=/);
    }
  });

  it('falls back to error.name or unknown error when an error has no OS code', async () => {
    const nonErrorStorage: ObjectStorageAdapter = {
      profile: 'filesystem',
      put: async (key) => ({ key }),
      delete: async () => undefined,
      get: async () => {
        throw 'string-failure';
      },
    };
    const result = await readInstalledAsset(nonErrorStorage, asset('logo.png', 'filesystem'));
    expect(result).toEqual({
      problem: {
        kind: 'unreadable',
        recordedProfile: 'filesystem',
        activeProfile: 'filesystem',
        reason: 'unknown error',
      },
    });
    expect(
      describeAssetStorageProblem({
        kind: 'unreadable',
        recordedProfile: 'filesystem',
        activeProfile: 'filesystem',
      }),
    ).toContain('(unknown error)');
  });

  it('continues past a failing asset and still validates the others', async () => {
    const failures = await verifyAssets(storage('s3', ['b.png']), [
      asset('a.png', 's3'),
      asset('b.png', 's3'),
      asset('c.png', 'filesystem'),
    ]);

    expect(failures.map((failure) => failure.field)).toEqual(['a.png', 'c.png']);
  });
});
