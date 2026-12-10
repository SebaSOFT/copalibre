import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const CADDYFILE = readFileSync(new URL('../../../deploy/web/Caddyfile', import.meta.url), 'utf8');

/**
 * Extracts the `@ssrRoot` path list, the `@ssrOrg` `not path` exclusion list,
 * and the `reverse_proxy` upstream target for both matchers from `deploy/web/Caddyfile`.
 */
function readSsrRouting(caddyfile) {
  const ssrRootBlock = caddyfile.match(/@ssrRoot\s*\{([^}]*)\}/)?.[1];
  assert.ok(ssrRootBlock, 'deploy/web/Caddyfile declares @ssrRoot');
  const ssrRootPathsLine = ssrRootBlock
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.startsWith('path '));
  assert.ok(ssrRootPathsLine, '@ssrRoot declares a path matcher');
  const ssrRootPaths = ssrRootPathsLine.replace(/^path\s+/, '').split(/\s+/);

  const ssrRootHandle = caddyfile.match(/handle\s+@ssrRoot\s*\{\s*([^\n]+)\s*\}/)?.[1];
  assert.ok(ssrRootHandle, 'deploy/web/Caddyfile handles @ssrRoot');

  const ssrOrgBlock = caddyfile.match(/@ssrOrg\s*\{([^}]*)\}/)?.[1];
  assert.ok(ssrOrgBlock, 'deploy/web/Caddyfile declares @ssrOrg');
  const ssrOrgNotPathLine = ssrOrgBlock
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.startsWith('not path '));
  assert.ok(ssrOrgNotPathLine, '@ssrOrg declares a "not path" exclusion list');
  const ssrOrgExcluded = ssrOrgNotPathLine.replace(/^not\s+path\s+/, '').split(/\s+/);

  return {
    ssrRootPaths,
    ssrRootHandle: ssrRootHandle.trim(),
    ssrOrgExcluded,
  };
}

test('@ssrRoot proxies /, /sitemap.xml, and /robots.txt to web-ssr', () => {
  const { ssrRootPaths, ssrRootHandle } = readSsrRouting(CADDYFILE);
  assert.deepEqual(ssrRootPaths, ['/', '/sitemap.xml', '/robots.txt']);
  assert.match(ssrRootHandle, /^reverse_proxy\s+\{\$COPALIBRE_WEB_SSR_UPSTREAM:web-ssr:3005\}$/);
});

test('@ssrOrg excludes /sitemap.xml and /robots.txt from organization-alias matching', () => {
  const { ssrOrgExcluded } = readSsrRouting(CADDYFILE);
  assert.ok(ssrOrgExcluded.includes('/sitemap.xml'), '@ssrOrg must exclude /sitemap.xml');
  assert.ok(ssrOrgExcluded.includes('/robots.txt'), '@ssrOrg must exclude /robots.txt');
});

test('the routing check fails when /robots.txt or /sitemap.xml is dropped from @ssrRoot or @ssrOrg', () => {
  for (const required of ['/sitemap.xml', '/robots.txt']) {
    const withoutRoot = CADDYFILE.replace(/(@ssrRoot\s*\{\s*path\s+[^\n]*)/, (line) =>
      line.replace(` ${required}`, ''),
    );
    assert.notEqual(withoutRoot, CADDYFILE);
    assert.ok(!readSsrRouting(withoutRoot).ssrRootPaths.includes(required));

    const withoutOrgExclusion = CADDYFILE.replace(
      /(@ssrOrg\s*\{[\s\S]*?not path\s+[^\n]*)/,
      (block) => block.replace(` ${required}`, ''),
    );
    assert.notEqual(withoutOrgExclusion, CADDYFILE);
    assert.ok(!readSsrRouting(withoutOrgExclusion).ssrOrgExcluded.includes(required));
  }
});
