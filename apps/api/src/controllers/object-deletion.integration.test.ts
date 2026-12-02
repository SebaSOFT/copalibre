import type { INestApplication } from '@nestjs/common';
import { footballDescriptor } from '@copalibre/domain';
import type {
  ObjectReference,
  ObjectStorageAdapter,
  StoredObject,
} from '@copalibre/object-storage';
import {
  ObjectMetadataRepository,
  OrganizationRepository,
  SYSTEM_ORGANIZATION,
  TournamentRepository,
  withTransaction,
  type Database,
} from '@copalibre/persistence';
import type { Kysely } from 'kysely';
import { buildTestApp } from './test-support/integration-harness.js';
import { OrganizationsController } from './organizations.controller.js';
import { PublicObjectsController } from './public-objects.controller.js';
import { OBJECT_STORAGE } from '../object-storage.token.js';

/**
 * Object-storage cleanup and public discipline-background serving:
 * - Unreferenced stored objects can be listed and deleted, dropping storage usage and derived keys,
 *   while emblems still referenced cannot be deleted.
 * - Referenced discipline background images serve anonymously with immutable cache headers;
 *   unreferenced, unknown, deleted, or misattributed keys return 404.
 */

class SharedTestObjectStorage implements ObjectStorageAdapter {
  readonly profile = 'filesystem' as const;
  readonly objects = new Map<string, StoredObject>();
  readonly getCalls: string[] = [];

  async put(
    key: string,
    body: Uint8Array,
    contentType = 'application/octet-stream',
  ): Promise<ObjectReference> {
    this.objects.set(key, { body, contentType });
    return { key };
  }

  async get(reference: ObjectReference): Promise<StoredObject> {
    this.getCalls.push(reference.key);
    const stored = this.objects.get(reference.key);
    if (!stored) throw new Error('missing');
    return stored;
  }

  async delete(reference: ObjectReference): Promise<void> {
    this.objects.delete(reference.key);
  }
}

const REFERENCED_KEY = 'modules/football/1.1.0/football-01.jpg';
const UNREFERENCED_KEY = 'modules/football/1.1.0/private.jpg';
/** Referenced by the football descriptor, but belonging to another module's namespace. */
const MISATTRIBUTED_KEY = 'modules/basketball/1.0.0/basketball-01.jpg';
const IMAGE_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
const SYSTEM_AUDIT = {
  organizationId: SYSTEM_ORGANIZATION,
  actor: 'system:test',
  authorizationContext: 'test',
};

let app: INestApplication;
let scratch: Awaited<ReturnType<typeof buildTestApp>>['scratch'];
let organizationId = '';
let request: Awaited<ReturnType<typeof buildTestApp>>['request'];
let storage: SharedTestObjectStorage;
let keyCounter = 0;

beforeAll(async () => {
  storage = new SharedTestObjectStorage();
  ({ app, scratch, organizationId, request } = await buildTestApp(
    [OrganizationsController, PublicObjectsController],
    [{ provide: OBJECT_STORAGE, useValue: storage }],
  ));
});

afterAll(async () => {
  await app?.close();
  await scratch?.drop();
});

/** A passed object with real bytes in the fake backend — the state `listUnreferenced` and usage count. */
async function seedPassedObject(
  sizeBytes = 1024,
): Promise<{ objectId: string; storageKey: string }> {
  keyCounter += 1;
  const storageKey = `organizations/test/object-${keyCounter}`;
  await storage.put(storageKey, new Uint8Array(sizeBytes));
  const metadata = new ObjectMetadataRepository(scratch.db);
  const objectId = await withTransaction(scratch.db as Kysely<Database>, (uow) =>
    metadata.save(uow, {
      organizationId,
      profile: 'filesystem',
      storageKey,
      contentType: 'image/png',
      sizeBytes,
      uploadedBy: 'user:seed',
    }),
  ).then((created) => created.objectId);
  await metadata.markPassed(objectId);
  return { objectId, storageKey };
}

describe('unreferenced object listing and deletion', () => {
  it('lists an unreferenced object and deletes it, dropping the usage total by its size', async () => {
    const before = await request({
      method: 'GET',
      url: `/api/organizations/liga-orbital/storage-usage`,
      token: 'organizer-org1',
    });
    const baselineBytes = before.json().totalBytes as number;

    const { objectId, storageKey } = await seedPassedObject(2048);

    const listed = await request({
      method: 'GET',
      url: `/api/organizations/liga-orbital/storage-usage/objects`,
      token: 'organizer-org1',
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().map((entry: { objectId: string }) => entry.objectId)).toContain(objectId);

    const deleted = await request({
      method: 'DELETE',
      url: `/api/organizations/liga-orbital/storage-usage/objects/${objectId}`,
      token: 'organizer-org1',
    });
    expect(deleted.statusCode).toBe(200);
    expect(deleted.json()).toMatchObject({ objectId, sizeBytes: 2048 });
    expect(storage.objects.has(storageKey)).toBe(false);

    const after = await request({
      method: 'GET',
      url: `/api/organizations/liga-orbital/storage-usage`,
      token: 'organizer-org1',
    });
    expect(after.json().totalBytes).toBe(baselineBytes);

    const listedAfter = await request({
      method: 'GET',
      url: `/api/organizations/liga-orbital/storage-usage/objects`,
      token: 'organizer-org1',
    });
    expect(listedAfter.json().map((entry: { objectId: string }) => entry.objectId)).not.toContain(
      objectId,
    );
  });

  it('deletes the renditions and the legacy thumbnail together with their original', async () => {
    const { objectId, storageKey } = await seedPassedObject();
    const derived = [
      `${storageKey}.w64.webp`,
      `${storageKey}.w128.webp`,
      `${storageKey}.w256.webp`,
      `${storageKey}.thumbnail`,
    ];
    for (const key of derived) await storage.put(key, new Uint8Array(16));

    const deleted = await request({
      method: 'DELETE',
      url: `/api/organizations/liga-orbital/storage-usage/objects/${objectId}`,
      token: 'organizer-org1',
    });

    expect(deleted.statusCode).toBe(200);
    expect(storage.objects.has(storageKey)).toBe(false);
    for (const key of derived) expect(storage.objects.has(key)).toBe(false);
  });

  it("refuses deleting an object that is the organization's current emblem, naming it", async () => {
    const { objectId } = await seedPassedObject();
    const organizations = new OrganizationRepository(scratch.db);
    await withTransaction(scratch.db as Kysely<Database>, (uow) =>
      organizations.updateSettings(uow, organizationId, {
        emblemObjectId: objectId,
        actor: 'user:seed',
        authorizationContext: 'seed',
      }),
    );

    const listed = await request({
      method: 'GET',
      url: `/api/organizations/liga-orbital/storage-usage/objects`,
      token: 'organizer-org1',
    });
    expect(listed.json().map((entry: { objectId: string }) => entry.objectId)).not.toContain(
      objectId,
    );

    const deleted = await request({
      method: 'DELETE',
      url: `/api/organizations/liga-orbital/storage-usage/objects/${objectId}`,
      token: 'organizer-org1',
    });
    expect(deleted.statusCode).toBe(409);
    expect(deleted.json().message).toContain(organizationId);
  });

  it('returns 404 deleting an object id that does not exist', async () => {
    const deleted = await request({
      method: 'DELETE',
      url: `/api/organizations/liga-orbital/storage-usage/objects/019cf000-0000-7000-8000-0000000000ff`,
      token: 'organizer-org1',
    });
    expect(deleted.statusCode).toBe(404);
  });
});

describe('public discipline background images (integration)', () => {
  beforeAll(async () => {
    const descriptor = {
      ...footballDescriptor(),
      version: '1.1.0',
      // The second key is deliberately mis-attributed: it names another
      // module's namespace. Every install path rejects this, so it stands in
      // for a row written outside them.
      images: [{ key: REFERENCED_KEY }, { key: MISATTRIBUTED_KEY }],
    };
    await withTransaction(scratch.db, (uow) =>
      new TournamentRepository(scratch.db).saveDescriptor(uow, descriptor, SYSTEM_AUDIT),
    );
    storage.objects.set(REFERENCED_KEY, { body: IMAGE_BYTES, contentType: 'image/jpeg' });
    storage.objects.set(UNREFERENCED_KEY, {
      body: Buffer.from('private'),
      contentType: 'text/plain',
    });
    storage.objects.set(MISATTRIBUTED_KEY, { body: IMAGE_BYTES, contentType: 'image/jpeg' });
  });

  it('serves a referenced image anonymously with immutable cache headers', async () => {
    const response = await request({
      method: 'GET',
      url: `/api/objects/discipline-background-image?key=${encodeURIComponent(REFERENCED_KEY)}`,
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('image/jpeg');
    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(response.rawPayload).toEqual(IMAGE_BYTES);
  });

  it('returns not-found for an unreferenced key without reading its stored bytes', async () => {
    storage.getCalls.length = 0;
    const response = await request({
      method: 'GET',
      url: `/api/objects/discipline-background-image?key=${encodeURIComponent(UNREFERENCED_KEY)}`,
    });

    expect(response.statusCode).toBe(404);
    expect(storage.getCalls).toEqual([]);
  });

  it('returns not-found for unknown and deleted referenced objects', async () => {
    const unknown = await request({
      method: 'GET',
      url: '/api/objects/discipline-background-image?key=unknown',
    });
    expect(unknown.statusCode).toBe(404);

    storage.objects.delete(REFERENCED_KEY);
    const deleted = await request({
      method: 'GET',
      url: `/api/objects/discipline-background-image?key=${encodeURIComponent(REFERENCED_KEY)}`,
    });
    expect(deleted.statusCode).toBe(404);
  });

  it('refuses a key that names a module namespace other than its own descriptor’s', async () => {
    const response = await request({
      method: 'GET',
      url: `/api/objects/discipline-background-image?key=${encodeURIComponent(MISATTRIBUTED_KEY)}`,
    });

    // Serving it would put one discipline's imagery behind another's tournament —
    // the football-pitch-behind-basketball defect this guard exists for.
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ errorCode: 'discipline-background-image-not-found' });
  });
});
