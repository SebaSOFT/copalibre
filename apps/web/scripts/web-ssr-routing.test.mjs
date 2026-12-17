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
  const ssrOrgPathRegexpLine = ssrOrgBlock
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.startsWith('path_regexp '));
  assert.ok(ssrOrgPathRegexpLine, '@ssrOrg declares a path_regexp matcher');
  const ssrOrgPattern = new RegExp(ssrOrgPathRegexpLine.replace(/^path_regexp\s+/, ''));

  return {
    ssrRootPaths,
    ssrRootHandle: ssrRootHandle.trim(),
    ssrOrgExcluded,
    ssrOrgPattern,
  };
}

/**
 * Reports whether `@ssrOrg` proxies `path` to web-ssr: the path matches the
 * `path_regexp` and no `not path` entry. Caddy `path` semantics: an entry ending
 * in `*` is a prefix match on the text before `*`; any other entry is exact.
 * The `not path` comparison is case-insensitive (Caddy's `path` matcher is);
 * the `path_regexp` test is case-sensitive, as Caddy's is.
 */
function routesToSsrOrg(path, { pattern, excluded }) {
  if (!pattern.test(path)) return false;
  const lowerPath = path.toLowerCase();
  return !excluded.some((rawEntry) => {
    const entry = rawEntry.toLowerCase();
    return entry.endsWith('*') ? lowerPath.startsWith(entry.slice(0, -1)) : lowerPath === entry;
  });
}

/**
 * Extracts the `@retiredSitemap` path list and the `redir` target that sends
 * it to `/sitemap.xml`, from `deploy/web/Caddyfile`.
 */
function readRetiredSitemapRedirect(caddyfile) {
  const matcherLine = caddyfile.match(/@retiredSitemap\s+path\s+([^\n]*)/)?.[1];
  assert.ok(matcherLine, 'deploy/web/Caddyfile declares @retiredSitemap');
  const redirLine = caddyfile.match(/^\s*redir\s+@retiredSitemap\s+([^\n]*)$/m)?.[1];
  return {
    retiredPaths: matcherLine.trim().split(/\s+/),
    redirArgs: redirLine?.trim(),
  };
}

const LOCALIZED_HELP_LOCALES = ['es', 'fr', 'pt', 'it', 'de', 'ru', 'zh'];

test('@ssrRoot proxies /, /sitemap.xml, and /robots.txt to web-ssr', () => {
  const { ssrRootPaths, ssrRootHandle } = readSsrRouting(CADDYFILE);
  assert.deepEqual(ssrRootPaths, ['/', '/sitemap.xml', '/robots.txt']);
  assert.match(ssrRootHandle, /^reverse_proxy\s+\{\$COPALIBRE_WEB_SSR_UPSTREAM:web-ssr:3005\}$/);
});

test('retired sitemap URLs are permanently redirected to /sitemap.xml', () => {
  const { retiredPaths, redirArgs } = readRetiredSitemapRedirect(CADDYFILE);
  assert.deepEqual(retiredPaths, ['/sitemap-index.xml', '/sitemap-0.xml']);
  assert.equal(redirArgs, '/sitemap.xml permanent');
});

test('the routing check fails when a retired sitemap path or its redirect is dropped', () => {
  for (const retired of ['/sitemap-index.xml', '/sitemap-0.xml']) {
    const withoutPath = CADDYFILE.replace(/(@retiredSitemap\s+path\s+[^\n]*)/, (line) =>
      line.replace(` ${retired}`, ''),
    );
    assert.notEqual(withoutPath, CADDYFILE);
    assert.ok(!readRetiredSitemapRedirect(withoutPath).retiredPaths.includes(retired));
  }

  const withoutRedir = CADDYFILE.replace(/^\s*redir\s+@retiredSitemap[^\n]*\n/m, '');
  assert.notEqual(withoutRedir, CADDYFILE);
  assert.equal(readRetiredSitemapRedirect(withoutRedir).redirArgs, undefined);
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

test('@ssrOrg never routes the help root (with or without trailing slash) of any locale to web-ssr', () => {
  const routing = readSsrRouting(CADDYFILE);
  const matcher = { pattern: routing.ssrOrgPattern, excluded: routing.ssrOrgExcluded };
  const helpRoots = ['/help', '/help/'];
  for (const locale of LOCALIZED_HELP_LOCALES) {
    helpRoots.push(`/${locale}/help`, `/${locale}/help/`);
  }
  for (const path of helpRoots) {
    assert.equal(routesToSsrOrg(path, matcher), false, `${path} must be served statically`);
  }
  for (const path of ['/acme', '/acme/', '/es/acme', '/es/acme/', '/zh/acme']) {
    assert.equal(routesToSsrOrg(path, matcher), true, `${path} must still reach web-ssr`);
  }
});

test('@ssrOrg excludes both /<locale>/help and /<locale>/help/* for every locale its regex accepts', () => {
  const { ssrOrgPattern, ssrOrgExcluded } = readSsrRouting(CADDYFILE);
  const localeMatch = ssrOrgPattern.source.match(/\/\(\?:([a-z]{2}(?:\|[a-z]{2})*)\)\)\?/);
  assert.ok(localeMatch, '@ssrOrg path_regexp declares a locale group');
  const locales = localeMatch[1].split('|');
  assert.deepEqual(locales, LOCALIZED_HELP_LOCALES);
  for (const locale of locales) {
    assert.ok(ssrOrgExcluded.includes(`/${locale}/help`), `@ssrOrg must exclude /${locale}/help`);
    assert.ok(
      ssrOrgExcluded.includes(`/${locale}/help/*`),
      `@ssrOrg must exclude /${locale}/help/*`,
    );
  }
});

test('the routing check fails when a locale help exclusion is dropped from @ssrOrg', () => {
  for (const [entry, path] of [
    ['/es/help', '/es/help'],
    ['/es/help/*', '/es/help/'],
  ]) {
    const withoutExclusion = CADDYFILE.replace(
      new RegExp(`(@ssrOrg\\s*\\{[\\s\\S]*?not path\\s+[^\\n]*)`),
      (block) => block.replace(new RegExp(` ${entry.replace('*', '\\*')}(?=\\s)`), ''),
    );
    assert.notEqual(withoutExclusion, CADDYFILE, `${entry} must be present before removal`);
    const routing = readSsrRouting(withoutExclusion);
    assert.ok(!routing.ssrOrgExcluded.includes(entry));
    assert.equal(
      routesToSsrOrg(path, { pattern: routing.ssrOrgPattern, excluded: routing.ssrOrgExcluded }),
      true,
      `${path} routes to web-ssr without ${entry}`,
    );
  }
});

test('@ssrOrg never routes top-level static files (dotted names) to web-ssr', () => {
  const routing = readSsrRouting(CADDYFILE);
  const matcher = { pattern: routing.ssrOrgPattern, excluded: routing.ssrOrgExcluded };
  for (const path of [
    '/llms.txt',
    '/llms-small.txt',
    '/llms-full.txt',
    '/llms-authoring.txt',
    '/copalibre-logo.png',
    '/copalibre-logo.svg',
    '/404.html',
    '/es/llms.txt',
  ]) {
    assert.equal(routesToSsrOrg(path, matcher), false, `${path} must be served statically`);
  }
});

test('the routing check fails when the alias segment accepts dotted names again', () => {
  const withDottedAliases = CADDYFILE.replace(/@ssrOrg\s*\{\s*path_regexp\s+[^\n]*/, (line) =>
    line.replace('[^/.]+', '[^/]+'),
  );
  assert.notEqual(withDottedAliases, CADDYFILE);
  const routing = readSsrRouting(withDottedAliases);
  assert.equal(
    routesToSsrOrg('/llms.txt', {
      pattern: routing.ssrOrgPattern,
      excluded: routing.ssrOrgExcluded,
    }),
    true,
    '/llms.txt routes to web-ssr when dotted names are not excluded by the regex',
  );
});
