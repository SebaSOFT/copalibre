import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  compareVersions,
  expectedAssetNames,
  fetchInputs,
  formatReport,
  indexPlatforms,
  isAbsentResponse,
  newestStableVersion,
  newestVersion,
  releaseProblems,
} from './verify-release-complete.mjs';
import { ASSET_NAMES, MANIFEST_NAME, SUMS_NAME } from './write-release-manifest.mjs';

const REVISION = 'a'.repeat(40);
const RUNTIME_INDEX = `sha256:${'3'.repeat(64)}`;
const WEB_INDEX = `sha256:${'2'.repeat(64)}`;
const PLATFORMS = ['linux/amd64', 'linux/arm64'];
const DIGEST = Object.fromEntries(ASSET_NAMES.map((name, i) => [name, `${i}`.padStart(64, '0')]));
DIGEST[MANIFEST_NAME] = '4'.repeat(64);
DIGEST[SUMS_NAME] = '5'.repeat(64);

/** Facts for a complete 2.0.1 release: every asset, a manifest that records them, matching images. */
function completeFacts(overrides = {}) {
  return {
    version: '2.0.1',
    release: {
      draft: false,
      prerelease: false,
      assets: expectedAssetNames().map((name) => ({ name })),
    },
    tagCommit: REVISION,
    manifest: {
      version: '2.0.1',
      revision: REVISION,
      images: [
        { name: 'runtime', indexDigest: RUNTIME_INDEX, platforms: PLATFORMS },
        { name: 'web', indexDigest: WEB_INDEX, platforms: PLATFORMS },
      ],
      assets: ASSET_NAMES.map((name) => ({ name, sha256: DIGEST[name], size: 1 })),
    },
    assetDigests: { ...DIGEST },
    images: {
      runtime: {
        ref: 'ghcr.io/sebasoft/copalibre:2.0.1',
        indexDigest: RUNTIME_INDEX,
        platforms: PLATFORMS,
      },
      web: {
        ref: 'ghcr.io/sebasoft/copalibre-web:2.0.1',
        indexDigest: WEB_INDEX,
        platforms: PLATFORMS,
      },
    },
    latest: null,
    ...overrides,
  };
}

test('the expected assets are the seven release assets plus the manifest and the checksums', () => {
  assert.equal(expectedAssetNames().length, 9);
  assert.ok(expectedAssetNames().includes(MANIFEST_NAME));
  assert.ok(expectedAssetNames().includes(SUMS_NAME));
});

test('a complete release has no problems and no notes', () => {
  assert.deepEqual(releaseProblems(completeFacts()), { problems: [], notes: [] });
});

test('a missing asset and an unexpected asset are each named', () => {
  const facts = completeFacts();
  facts.release.assets = facts.release.assets.filter((asset) => asset.name !== 'copalibre.mcpb');
  facts.release.assets.push({ name: 'extra.txt' });
  const { problems } = releaseProblems(facts);
  assert.deepEqual(problems, ['missing asset copalibre.mcpb', 'unexpected asset extra.txt']);
});

test('a release with no assets names all nine missing', () => {
  const facts = completeFacts({ manifest: null });
  facts.release.assets = [];
  const { problems } = releaseProblems(facts);
  assert.equal(problems.filter((p) => p.startsWith('missing asset ')).length, 9);
  assert.equal(problems.length, 9);
});

test('an asset digest that differs from the manifest fails', () => {
  const facts = completeFacts();
  facts.assetDigests['copalibre-linux-x86_64'] = 'f'.repeat(64);
  const { problems } = releaseProblems(facts);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^asset copalibre-linux-x86_64 has digest f+, the manifest records /);
});

test('a manifest that does not record an attached asset fails', () => {
  const facts = completeFacts();
  facts.manifest.assets = facts.manifest.assets.filter((asset) => asset.name !== 'install.sh');
  assert.deepEqual(releaseProblems(facts).problems, [
    'release-manifest.json does not record install.sh',
  ]);
});

test('a draft fails', () => {
  const facts = completeFacts();
  facts.release.draft = true;
  assert.deepEqual(releaseProblems(facts).problems, ['release v2.0.1 is still a draft']);
});

test('a wrong pre-release flag fails in both directions', () => {
  const stable = completeFacts();
  stable.release.prerelease = true;
  assert.deepEqual(releaseProblems(stable).problems, [
    'release v2.0.1 has prerelease=true, expected false',
  ]);

  const pre = completeFacts({ version: '2.0.2-rc.1' });
  pre.manifest.version = '2.0.2-rc.1';
  pre.release.prerelease = false;
  assert.deepEqual(releaseProblems(pre).problems, [
    'release v2.0.2-rc.1 has prerelease=false, expected true',
  ]);
});

test('a tag that names another commit than the manifest fails', () => {
  const facts = completeFacts({ tagCommit: 'b'.repeat(40) });
  assert.deepEqual(releaseProblems(facts).problems, [
    `tag v2.0.1 names ${'b'.repeat(40)}, the manifest records ${REVISION}`,
  ]);
});

test('an index without arm64 fails and names the missing platform', () => {
  const facts = completeFacts();
  facts.images.runtime.platforms = ['linux/amd64'];
  assert.deepEqual(releaseProblems(facts).problems, [
    'ghcr.io/sebasoft/copalibre:2.0.1 lacks linux/arm64',
  ]);
});

test('an image that is not an index fails', () => {
  const facts = completeFacts();
  facts.images.web.platforms = null;
  assert.deepEqual(releaseProblems(facts).problems, [
    'ghcr.io/sebasoft/copalibre-web:2.0.1 is not an image index',
  ]);
});

test('an image digest that differs from the manifest fails', () => {
  const facts = completeFacts();
  facts.images.web.indexDigest = `sha256:${'9'.repeat(64)}`;
  const { problems } = releaseProblems(facts);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^ghcr\.io\/sebasoft\/copalibre-web:2\.0\.1 has index sha256:9+/);
});

test('latest on another digest fails, and latest on the same digest passes', () => {
  const elsewhere = completeFacts({
    latest: {
      runtime: { ref: 'ghcr.io/sebasoft/copalibre:latest', indexDigest: RUNTIME_INDEX },
      web: {
        ref: 'ghcr.io/sebasoft/copalibre-web:latest',
        indexDigest: `sha256:${'8'.repeat(64)}`,
      },
    },
  });
  assert.deepEqual(releaseProblems(elsewhere).problems, [
    `ghcr.io/sebasoft/copalibre-web:latest is on sha256:${'8'.repeat(64)}, not on ${WEB_INDEX} (copalibre-web:2.0.1)`,
  ]);

  const same = completeFacts({
    latest: {
      runtime: { ref: 'ghcr.io/sebasoft/copalibre:latest', indexDigest: RUNTIME_INDEX },
      web: { ref: 'ghcr.io/sebasoft/copalibre-web:latest', indexDigest: WEB_INDEX },
    },
  });
  assert.deepEqual(releaseProblems(same), { problems: [], notes: [] });
});

test('an old release without a manifest is not recorded, not a digest failure', () => {
  const facts = completeFacts({ manifest: null });
  const { problems, notes } = releaseProblems(facts);
  assert.deepEqual(problems, []);
  assert.ok(notes.includes('asset digests not recorded: no release-manifest.json is attached'));
  assert.ok(
    notes.includes(
      'ghcr.io/sebasoft/copalibre:2.0.1 digest not recorded: no release-manifest.json is attached',
    ),
  );
});

test('the Markdown report names every problem and lists the notes apart', () => {
  const facts = completeFacts({ manifest: null });
  facts.release.assets = facts.release.assets.slice(1);
  const text = formatReport('2.0.1', releaseProblems(facts), 'markdown');
  assert.match(text, /^## Release v2\.0\.1 is incomplete\n/);
  assert.match(text, /- missing asset install\.sh/);
  assert.match(text, /Not recorded:\n\n- tag v2\.0\.1 names/);
});

test('the text report says complete for a complete release', () => {
  assert.equal(
    formatReport('2.0.1', releaseProblems(completeFacts()), 'text'),
    'Release v2.0.1 is complete\n',
  );
});

test('indexPlatforms leaves out attestation entries and rejects a single manifest', () => {
  const index = {
    manifests: [
      { platform: { os: 'linux', architecture: 'amd64' } },
      { platform: { os: 'unknown', architecture: 'unknown' } },
      { platform: { os: 'linux', architecture: 'arm64' } },
    ],
  };
  assert.deepEqual(indexPlatforms(index), ['linux/amd64', 'linux/arm64']);
  assert.equal(indexPlatforms({ schemaVersion: 2, config: {} }), null);
  assert.equal(indexPlatforms(null), null);
});

test('versions compare by numeric core, then pre-release sorts before release', () => {
  assert.ok(compareVersions('2.0.10', '2.0.9') > 0);
  assert.ok(compareVersions('2.0.0-rc.1', '2.0.0') < 0);
  assert.equal(compareVersions('2.0.0', '2.0.0'), 0);
  assert.throws(() => compareVersions('v2.0.0', '2.0.0'), /not a version/);
});

test('the newest version counts pre-releases; the newest stable version does not', () => {
  const releases = [
    { tagName: 'v1.2.6', isPrerelease: false },
    { tagName: 'v2.0.0', isPrerelease: false },
    { tagName: 'v2.0.1-rc.1', isPrerelease: true },
  ];
  assert.equal(newestVersion(releases), '2.0.1-rc.1');
  assert.equal(newestStableVersion(releases), '2.0.0');
  assert.equal(newestVersion([]), null);
});

test('a prerelease identifier compares dot by dot, numerically where it is numeric', () => {
  assert.ok(compareVersions('2.0.0-rc.9', '2.0.0-rc.10') < 0, 'rc.9 sorts before rc.10');
  assert.ok(compareVersions('1.2.10', '1.2.9') > 0);
  assert.ok(compareVersions('2.0.0-rc.1', '2.0.0') < 0);
  assert.ok(compareVersions('2.0.0-1', '2.0.0-alpha') < 0, 'numeric before alphanumeric');
  assert.ok(compareVersions('2.0.0-alpha.1', '2.0.0-alpha') > 0, 'more identifiers is larger');
  assert.equal(compareVersions('2.0.0-rc.10', '2.0.0-rc.10'), 0);
});

/** A gh stand-in: the first reply whose key contains the match text; an Error is thrown. */
function fakeGh(replies) {
  return (args) => {
    const key = args.join(' ');
    for (const [match, reply] of replies) {
      if (!key.includes(match)) continue;
      if (reply instanceof Error) throw reply;
      return reply;
    }
    throw new Error(`unexpected gh call: ${key}`);
  };
}

const ghFailure = (stderr) => Object.assign(new Error('gh failed'), { stderr });

test('a 422 "No commit found" is an absent tag, reported without a crash', () => {
  assert.equal(
    isAbsentResponse('gh: No commit found for SHA: v2.0.1 (HTTP 422)'),
    true,
  );
  assert.equal(isAbsentResponse('gh: Not Found (HTTP 404)'), true);
  assert.equal(isAbsentResponse('gh: Bad credentials (HTTP 401)'), false);

  const run = fakeGh([
    ['commits/v2.0.1', ghFailure('gh: No commit found for SHA: v2.0.1 (HTTP 422)')],
    ['releases/tags/v2.0.1', ghFailure('gh: Not Found (HTTP 404)')],
    ['tagName,isDraft', '[]'],
    ['--exclude-drafts', '[]'],
  ]);
  const facts = fetchInputs('2.0.1', {
    run,
    inspect: () => ({ error: 'cannot read the ref: manifest unknown' }),
  });
  assert.equal(facts.tagCommit, null);
  assert.equal(facts.release, null);
  assert.equal(facts.draft, false);
  const { problems } = releaseProblems(facts);
  assert.ok(problems.includes('tag v2.0.1 does not exist'));
  assert.ok(problems.includes('release v2.0.1 does not exist'));
});

test('a missing release with a draft of the same tag is reported as a draft, not as missing', () => {
  const run = fakeGh([
    ['commits/v2.0.1', `${REVISION}\n`],
    ['releases/tags/v2.0.1', ghFailure('gh: Not Found (HTTP 404)')],
    ['tagName,isDraft', '[{"tagName":"v2.0.1","isDraft":true}]'],
    ['--exclude-drafts', '[]'],
  ]);
  const facts = fetchInputs('2.0.1', {
    run,
    inspect: () => ({ error: 'cannot read the ref: manifest unknown' }),
  });
  assert.equal(facts.draft, true);
  const { problems } = releaseProblems(facts);
  assert.ok(problems.includes('release v2.0.1 is still a draft'));
  assert.ok(!problems.some((p) => p.startsWith('missing asset')));
  assert.ok(!problems.some((p) => p.includes('does not exist')));
});
