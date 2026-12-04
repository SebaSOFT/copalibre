import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';
import { test } from 'node:test';
import { extractZipSafely, nodeBinaryForTarget, resolveNodeArchive } from './build-binary.mjs';

/**
 * `extractZipSafely` replaces `extract-zip` (GHSA-7pqw-9j4j-h8q3: unvalidated
 * symlink archive entries let a ZIP write anywhere on disk, with no upstream
 * patch). These tests build a minimal ZIP archive by hand — a maintained
 * writer library (`yazl`) validates a metadata path and refuses to construct
 * the traversal fixture the "rejects a path-traversal entry" case needs, so
 * the hostile shape has to be built at the byte level to exist at all.
 * Stored (uncompressed) entries only; that's everything `extractZipSafely`
 * (via `yauzl`) needs to read back.
 */

const LOCAL_FILE_HEADER_SIGNATURE = 0x04034b50;
const CENTRAL_DIRECTORY_SIGNATURE = 0x02014b50;
const END_OF_CENTRAL_DIRECTORY_SIGNATURE = 0x06054b50;
const VERSION_MADE_BY_UNIX = (3 << 8) | 20;

/**
 * Builds a stored-entries-only ZIP archive with entries whose raw name and
 * Unix mode are exactly what the caller specifies, bypassing the path and
 * entry-type validation a normal ZIP writer applies.
 */
function buildRawZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuffer = Buffer.from(entry.path, 'utf8');
    const contentBuffer = Buffer.from(entry.content ?? '', 'utf8');
    const checksum = crc32(contentBuffer);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(LOCAL_FILE_HEADER_SIGNATURE, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0, 6); // general purpose bit flag
    localHeader.writeUInt16LE(0, 8); // compression method: stored
    localHeader.writeUInt16LE(0, 10); // last mod file time
    localHeader.writeUInt16LE(0x21, 12); // last mod file date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(contentBuffer.length, 18); // compressed size
    localHeader.writeUInt32LE(contentBuffer.length, 22); // uncompressed size
    localHeader.writeUInt16LE(nameBuffer.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra field length
    localParts.push(localHeader, nameBuffer, contentBuffer);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(CENTRAL_DIRECTORY_SIGNATURE, 0);
    centralHeader.writeUInt16LE(VERSION_MADE_BY_UNIX, 4);
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0, 8); // general purpose bit flag
    centralHeader.writeUInt16LE(0, 10); // compression method: stored
    centralHeader.writeUInt16LE(0, 12); // last mod file time
    centralHeader.writeUInt16LE(0x21, 14); // last mod file date
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(contentBuffer.length, 20); // compressed size
    centralHeader.writeUInt32LE(contentBuffer.length, 24); // uncompressed size
    centralHeader.writeUInt16LE(nameBuffer.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra field length
    centralHeader.writeUInt16LE(0, 32); // file comment length
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal file attributes
    centralHeader.writeUInt32LE((entry.mode << 16) >>> 0, 38); // external file attributes
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header
    centralParts.push(centralHeader, nameBuffer);

    offset += localHeader.length + nameBuffer.length + contentBuffer.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(END_OF_CENTRAL_DIRECTORY_SIGNATURE, 0);
  endRecord.writeUInt16LE(0, 4); // disk number
  endRecord.writeUInt16LE(0, 6); // disk with central directory start
  endRecord.writeUInt16LE(entries.length, 8); // entries on this disk
  endRecord.writeUInt16LE(entries.length, 10); // total entries
  endRecord.writeUInt32LE(centralDirectory.length, 12);
  endRecord.writeUInt32LE(offset, 16); // offset of central directory
  endRecord.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, centralDirectory, endRecord]);
}

async function withTempDirs(fn) {
  const archiveDir = await mkdtemp(join(tmpdir(), 'build-binary-test-archive-'));
  const destinationDir = await mkdtemp(join(tmpdir(), 'build-binary-test-dest-'));
  try {
    await fn(archiveDir, destinationDir);
  } finally {
    await rm(archiveDir, { recursive: true, force: true });
    await rm(destinationDir, { recursive: true, force: true });
  }
}

async function writeFixture(archiveDir, fileName, entries) {
  const archivePath = join(archiveDir, fileName);
  await writeFile(archivePath, buildRawZip(entries));
  return archivePath;
}

test('a valid archive extracts its files beneath the destination directory', async () => {
  await withTempDirs(async (archiveDir, destinationDir) => {
    const archivePath = await writeFixture(archiveDir, 'valid.zip', [
      { path: 'node-v24-win-x64/node.exe', content: 'fake node binary', mode: 0o100644 },
      { path: 'node-v24-win-x64/README.txt', content: 'readme', mode: 0o100644 },
    ]);

    await extractZipSafely(archivePath, destinationDir);

    const executablePath = join(destinationDir, 'node-v24-win-x64', 'node.exe');
    assert.equal(readFileSync(executablePath, 'utf8'), 'fake node binary');
  });
});

test('a path-traversal entry is rejected and nothing is written outside the destination', async () => {
  await withTempDirs(async (archiveDir, destinationDir) => {
    const archivePath = await writeFixture(archiveDir, 'traversal.zip', [
      { path: '../../etc/pwned.txt', content: 'pwned', mode: 0o100644 },
    ]);

    await assert.rejects(() => extractZipSafely(archivePath, destinationDir));
    assert.equal(existsSync('/etc/pwned.txt'), false);
  });
});

test('a symbolic-link entry is rejected outright', async () => {
  await withTempDirs(async (archiveDir, destinationDir) => {
    // 0o120000 is S_IFLNK: a symlink entry per its Unix external file attributes.
    const archivePath = await writeFixture(archiveDir, 'symlink.zip', [
      { path: 'evil-link', content: '/etc/passwd', mode: 0o120777 },
    ]);

    await assert.rejects(() => extractZipSafely(archivePath, destinationDir), /symlink/i);
    assert.equal(existsSync(join(destinationDir, 'evil-link')), false);
  });
});

test('an unsupported entry type is rejected rather than silently skipped', async () => {
  await withTempDirs(async (archiveDir, destinationDir) => {
    // 0o020000 is S_IFCHR: a character-device entry, neither a regular file nor a directory.
    const archivePath = await writeFixture(archiveDir, 'device.zip', [
      { path: 'weird-device', content: '', mode: 0o020666 },
    ]);

    await assert.rejects(() => extractZipSafely(archivePath, destinationDir));
    assert.equal(existsSync(join(destinationDir, 'weird-device')), false);
  });
});

function createFakeFetch({ archiveName, archiveBytes, checksumsText }) {
  const requests = [];
  const fetchImpl = async (url) => {
    requests.push(url);
    if (url.endsWith(`/${archiveName}`)) {
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => archiveBytes,
      };
    }
    if (url.endsWith('/SHASUMS256.txt')) {
      return {
        ok: true,
        status: 200,
        text: async () => checksumsText,
      };
    }
    return { ok: false, status: 404 };
  };
  return { fetchImpl, requests };
}

test('resolveNodeArchive populates COPALIBRE_NODE_CACHE_DIR on cache miss and reuses it on cache hit', async () => {
  const root = await mkdtemp(join(tmpdir(), 'build-binary-cache-test-'));
  try {
    const cacheDir = join(root, 'cache');
    const workDir1 = join(root, 'work-1');
    const workDir2 = join(root, 'work-2');
    await mkdir(workDir1, { recursive: true });
    await mkdir(workDir2, { recursive: true });

    const version = 'v26.0.0';
    const archiveName = `node-${version}-linux-arm64.tar.gz`;
    const archiveBytes = Buffer.from('deterministic-node-archive-payload', 'utf8');
    const digest = createHash('sha256').update(archiveBytes).digest('hex');
    const checksumsText = `${digest}  ${archiveName}\n`;

    const first = createFakeFetch({ archiveName, archiveBytes, checksumsText });
    const firstPath = await resolveNodeArchive({
      archiveName,
      baseUrl: `https://nodejs.org/dist/${version}`,
      version,
      workDir: workDir1,
      cacheDir,
      fetchImpl: first.fetchImpl,
    });

    assert.equal(first.requests.length, 2);
    assert.equal(existsSync(firstPath), true);
    assert.equal(existsSync(join(cacheDir, version, archiveName)), true);
    assert.equal(readFileSync(join(cacheDir, version, 'SHASUMS256.txt'), 'utf8'), checksumsText);

    const second = createFakeFetch({ archiveName, archiveBytes, checksumsText });
    const secondPath = await resolveNodeArchive({
      archiveName,
      baseUrl: `https://nodejs.org/dist/${version}`,
      version,
      workDir: workDir2,
      cacheDir,
      fetchImpl: second.fetchImpl,
    });

    assert.equal(second.requests.length, 0, 'cache hit must not re-download from nodejs.org');
    assert.equal(secondPath, join(cacheDir, version, archiveName));
    assert.deepEqual(await readFile(secondPath), archiveBytes);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('resolveNodeArchive recovers cleanly when cached archive or SHASUMS256.txt is corrupted', async () => {
  const root = await mkdtemp(join(tmpdir(), 'build-binary-cache-corrupt-'));
  try {
    const cacheDir = join(root, 'cache');
    const version = 'v26.0.0';
    const archiveName = `node-${version}-linux-arm64.tar.gz`;
    const validBytes = Buffer.from('clean-upstream-archive', 'utf8');
    const digest = createHash('sha256').update(validBytes).digest('hex');
    const validChecksums = `${digest}  ${archiveName}\n`;

    // Case 1: cached archive is truncated/corrupted while SHASUMS256.txt is valid.
    await mkdir(join(cacheDir, version), { recursive: true });
    await writeFile(join(cacheDir, version, archiveName), 'corrupted-bytes');
    await writeFile(join(cacheDir, version, 'SHASUMS256.txt'), validChecksums);

    const workDir1 = join(root, 'work-1');
    await mkdir(workDir1, { recursive: true });
    const first = createFakeFetch({
      archiveName,
      archiveBytes: validBytes,
      checksumsText: validChecksums,
    });
    const recoveredPath = await resolveNodeArchive({
      archiveName,
      baseUrl: `https://nodejs.org/dist/${version}`,
      version,
      workDir: workDir1,
      cacheDir,
      fetchImpl: first.fetchImpl,
    });

    assert.equal(first.requests.length, 2, 'corrupted cached archive must trigger re-download');
    assert.deepEqual(await readFile(recoveredPath), validBytes);
    assert.deepEqual(await readFile(join(cacheDir, version, archiveName)), validBytes);

    // Case 2: cached SHASUMS256.txt is corrupted (missing entry), archive is valid.
    await writeFile(join(cacheDir, version, 'SHASUMS256.txt'), '0'.repeat(64) + '  other.tar.gz\n');

    const workDir2 = join(root, 'work-2');
    await mkdir(workDir2, { recursive: true });
    const second = createFakeFetch({
      archiveName,
      archiveBytes: validBytes,
      checksumsText: validChecksums,
    });
    await resolveNodeArchive({
      archiveName,
      baseUrl: `https://nodejs.org/dist/${version}`,
      version,
      workDir: workDir2,
      cacheDir,
      fetchImpl: second.fetchImpl,
    });

    assert.equal(
      second.requests.length,
      2,
      'corrupted cached SHASUMS256.txt must trigger re-download',
    );
    assert.equal(readFileSync(join(cacheDir, version, 'SHASUMS256.txt'), 'utf8'), validChecksums);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('resolveNodeArchive rejects bad upstream checksum without poisoning cache', async () => {
  const root = await mkdtemp(join(tmpdir(), 'build-binary-cache-bad-upstream-'));
  try {
    const cacheDir = join(root, 'cache');
    const workDir = join(root, 'work');
    await mkdir(workDir, { recursive: true });

    const version = 'v26.0.0';
    const archiveName = `node-${version}-linux-arm64.tar.gz`;
    const { fetchImpl } = createFakeFetch({
      archiveName,
      archiveBytes: Buffer.from('tampered-download', 'utf8'),
      checksumsText: `${'f'.repeat(64)}  ${archiveName}\n`,
    });

    await assert.rejects(
      () =>
        resolveNodeArchive({
          archiveName,
          baseUrl: `https://nodejs.org/dist/${version}`,
          version,
          workDir,
          cacheDir,
          fetchImpl,
        }),
      /Checksum mismatch/,
    );
    assert.equal(existsSync(join(cacheDir, version, archiveName)), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('nodeBinaryForTarget extracts from cached zip archive on cache hit', async () => {
  if (process.platform === 'win32') return;
  const root = await mkdtemp(join(tmpdir(), 'build-binary-node-binary-'));
  try {
    const cacheDir = join(root, 'cache');
    const workDir1 = join(root, 'work-1');
    const workDir2 = join(root, 'work-2');
    await mkdir(workDir1, { recursive: true });
    await mkdir(workDir2, { recursive: true });

    const version = 'v26.0.0';
    const folderName = `node-${version}-win-x64`;
    const archiveName = `${folderName}.zip`;
    const archiveBytes = buildRawZip([
      { path: `${folderName}/node.exe`, content: 'cached-win-node', mode: 0o100644 },
    ]);
    const digest = createHash('sha256').update(archiveBytes).digest('hex');
    const checksumsText = `${digest}  ${archiveName}\n`;

    const first = createFakeFetch({ archiveName, archiveBytes, checksumsText });
    const bin1 = await nodeBinaryForTarget('windows-x86_64', workDir1, {
      version,
      baseUrl: `https://nodejs.org/dist/${version}`,
      cacheDir,
      fetchImpl: first.fetchImpl,
    });
    assert.equal(first.requests.length, 2);
    assert.equal(readFileSync(bin1, 'utf8'), 'cached-win-node');

    const second = createFakeFetch({ archiveName, archiveBytes, checksumsText });
    const bin2 = await nodeBinaryForTarget('windows-x86_64', workDir2, {
      version,
      baseUrl: `https://nodejs.org/dist/${version}`,
      cacheDir,
      fetchImpl: second.fetchImpl,
    });
    assert.equal(second.requests.length, 0);
    assert.equal(readFileSync(bin2, 'utf8'), 'cached-win-node');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
