import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENTRYPOINT = fileURLToPath(new URL('../../../deploy/web/entrypoint.sh', import.meta.url));

const INLINE_THEME_SCRIPT = `\n\t(() => {\n\t\tconst theme = 'dark';\n\t\tdocument.documentElement.dataset.theme = theme;\n\t})();\n`;
const INLINE_SCRIPT_ORIGIN_LITERAL = `const LOCAL_DEV_EXAMPLE = 'http://localhost:4321/api/health';`;

function sha256CspSource(scriptBody) {
  return `'sha256-${createHash('sha256').update(scriptBody, 'utf8').digest('base64')}'`;
}

function buildHelpHtml({
  localePrefix = '',
  origin = 'http://localhost:4321',
  trailingNewline = false,
} = {}) {
  const pagePath = `${localePrefix}/help/`;
  const cspMeta = `<meta http-equiv="content-security-policy" content="script-src 'self' 'wasm-unsafe-eval' ${sha256CspSource(INLINE_THEME_SCRIPT)} ${sha256CspSource(INLINE_SCRIPT_ORIGIN_LITERAL)}; style-src 'self' 'unsafe-inline'">`;
  const html =
    `<!DOCTYPE html><html lang="${localePrefix === '/es' ? 'es' : 'en'}"><head>` +
    `<!-- Static <meta> policy comment mentioning http://localhost:4321 -->` +
    `<meta charset="utf-8"/>` +
    `<title>CopaLibre Help</title>` +
    `<link rel="canonical" href="${origin}${pagePath}"/>` +
    `<link rel="alternate" hreflang="en" href="${origin}/help/"/>` +
    `<link rel="alternate" hreflang="es" href="${origin}/es/help/"/>` +
    `<link href='${origin}/de/help/' hreflang='de' rel='alternate'/>` +
    `<link rel="alternate" hreflang="x-default" href="${origin}/help/"/>` +
    `<link rel="sitemap" href="/sitemap.xml"/>` +
    `<link rel="stylesheet" href="/_astro/help.css"/>` +
    `<meta property="og:title" content="CopaLibre Help"/>` +
    `<meta property="og:url" content="${origin}${pagePath}"/>` +
    `<meta\n  content="${origin}${pagePath}"\n  property="og:url"\n/>` +
    `<script>${INLINE_THEME_SCRIPT}</script>` +
    `<script>${INLINE_SCRIPT_ORIGIN_LITERAL}</script>` +
    cspMeta +
    `</head><body>` +
    `<main>` +
    `<p>Local default remains <code>http://localhost:4321</code> during hybrid dev.</p>` +
    `<pre><code>curl -sf http://localhost:4321/health\n&lt;link rel="canonical" href="http://localhost:4321/help/"&gt;</code></pre>` +
    `<pre><code><link rel="canonical" href="http://localhost:4321/raw-inside-pre/"/></code></pre>` +
    `<a href="http://localhost:43210/unrelated-port">Unrelated port</a>` +
    `</main></body></html>`;
  return trailingNewline ? `${html}\n` : html;
}

function createScratchTree() {
  const dir = mkdtempSync(join(tmpdir(), 'copalibre-web-entrypoint-'));
  const webRoot = join(dir, 'srv');
  const stateFile = join(dir, 'state', '.copalibre-web-origin');

  mkdirSync(join(webRoot, 'help', 'getting-started'), { recursive: true });
  mkdirSync(join(webRoot, 'es', 'help'), { recursive: true });
  mkdirSync(join(webRoot, 'de', 'help'), { recursive: true });
  mkdirSync(join(webRoot, 'control'), { recursive: true });
  mkdirSync(join(webRoot, '_llms-txt'), { recursive: true });

  writeFileSync(join(webRoot, 'help', 'index.html'), buildHelpHtml(), 'utf8');
  chmodSync(join(webRoot, 'help', 'index.html'), 0o640);

  writeFileSync(
    join(webRoot, 'help', 'getting-started', 'index.html'),
    buildHelpHtml({ trailingNewline: true }),
    'utf8',
  );
  writeFileSync(
    join(webRoot, 'es', 'help', 'index.html'),
    buildHelpHtml({ localePrefix: '/es' }),
    'utf8',
  );
  writeFileSync(
    join(webRoot, 'de', 'help', 'index.html'),
    buildHelpHtml({ localePrefix: '/de' }),
    'utf8',
  );

  // Non-help HTML outside /srv/{locale}/help must remain untouched even if it carried a link.
  writeFileSync(
    join(webRoot, 'control', 'index.html'),
    '<!DOCTYPE html><head><link rel="canonical" href="http://localhost:4321/control/"/></head>',
    'utf8',
  );

  writeFileSync(
    join(webRoot, 'llms.txt'),
    [
      '# CopaLibre',
      '',
      '- [Abridged documentation](http://localhost:4321/llms-small.txt): compact reference',
      '- [Complete documentation](http://localhost:4321/llms-full.txt): full reference',
      '- [Unrelated port](http://localhost:43210/keep-as-is): untouched',
      '',
    ].join('\n'),
    'utf8',
  );
  writeFileSync(
    join(webRoot, 'llms-small.txt'),
    'Source: http://localhost:4321/help/getting-started/\n',
    'utf8',
  );
  writeFileSync(
    join(webRoot, 'llms-full.txt'),
    'Full index at http://localhost:4321/help/ and http://localhost:4321.\n',
    'utf8',
  );
  writeFileSync(
    join(webRoot, '_llms-txt', 'cli.txt'),
    'CLI manual: http://localhost:4321/help/cli/\n',
    'utf8',
  );

  return {
    dir,
    webRoot,
    stateFile,
    cleanup() {
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

function runEntrypoint({ webRoot, stateFile, appUrl, command = ['true'] }) {
  const env = {
    ...process.env,
    COPALIBRE_WEB_ROOT: webRoot,
    COPALIBRE_WEB_ORIGIN_STATE_FILE: stateFile,
  };
  if (appUrl === undefined) {
    delete env.COPALIBRE_APP_URL;
  } else {
    env.COPALIBRE_APP_URL = appUrl;
  }
  return spawnSync('/bin/sh', [ENTRYPOINT, ...command], {
    env,
    encoding: 'utf8',
  });
}

function assertValidCspInlineHashes(html) {
  const metaMatch = html.match(/<meta http-equiv="content-security-policy" content="([^"]+)">/);
  assert.ok(metaMatch, 'expected CSP meta tag to remain intact');
  const cspContent = metaMatch[1];
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
  assert.equal(scripts.length, 2, 'expected both inline scripts to remain present');
  for (const body of scripts) {
    assert.ok(
      cspContent.includes(sha256CspSource(body)),
      `CSP meta policy no longer matches SHA-256 of inline script: ${JSON.stringify(body)}`,
    );
  }
}

test('rewrites canonical, hreflang, og:url, and llms*.txt on first startup while preserving code blocks, CSP hashes, EOF newlines, and permissions', () => {
  const fixture = createScratchTree();
  try {
    const run = runEntrypoint({
      ...fixture,
      appUrl: '  HTTPS://PLAY.COPALIBRE.APP:443/ignored/path?x=1#section  ',
    });
    assert.equal(run.status, 0);
    assert.equal(run.stderr, '');
    assert.equal(readFileSync(fixture.stateFile, 'utf8'), 'https://play.copalibre.app\n');

    const rootHelp = readFileSync(join(fixture.webRoot, 'help', 'index.html'), 'utf8');
    const nestedHelp = readFileSync(
      join(fixture.webRoot, 'help', 'getting-started', 'index.html'),
      'utf8',
    );
    const esHelp = readFileSync(join(fixture.webRoot, 'es', 'help', 'index.html'), 'utf8');

    // Canonical, alternate/hreflang (including single-quoted reversed attribute order), and og:url (single- and multi-line) rewritten
    assert.ok(rootHelp.includes('<link rel="canonical" href="https://play.copalibre.app/help/"/>'));
    assert.ok(
      rootHelp.includes(
        '<link rel="alternate" hreflang="es" href="https://play.copalibre.app/es/help/"/>',
      ),
    );
    assert.ok(
      rootHelp.includes(
        "<link href='https://play.copalibre.app/de/help/' hreflang='de' rel='alternate'/>",
      ),
    );
    assert.ok(
      rootHelp.includes('<meta property="og:url" content="https://play.copalibre.app/help/"/>'),
    );
    assert.ok(
      rootHelp.includes(
        '<meta\n  content="https://play.copalibre.app/help/"\n  property="og:url"\n/>',
      ),
    );
    assert.ok(
      esHelp.includes('<link rel="canonical" href="https://play.copalibre.app/es/help/"/>'),
    );
    assert.ok(
      esHelp.includes('<meta property="og:url" content="https://play.copalibre.app/es/help/"/>'),
    );

    // Sitemap link, comments, inline code, <pre><code> snippets, inline scripts, and CSP SHA-256 hashes preserved byte-for-byte
    assert.ok(rootHelp.includes('<link rel="sitemap" href="/sitemap.xml"/>'));
    assert.ok(
      rootHelp.includes('<!-- Static <meta> policy comment mentioning http://localhost:4321 -->'),
    );
    assert.ok(rootHelp.includes('<code>http://localhost:4321</code>'));
    assert.ok(
      rootHelp.includes(
        '<pre><code>curl -sf http://localhost:4321/health\n&lt;link rel="canonical" href="http://localhost:4321/help/"&gt;</code></pre>',
      ),
    );
    assert.ok(
      rootHelp.includes(
        '<pre><code><link rel="canonical" href="http://localhost:4321/raw-inside-pre/"/></code></pre>',
      ),
    );
    assert.ok(rootHelp.includes(INLINE_SCRIPT_ORIGIN_LITERAL));
    assert.ok(rootHelp.includes('href="http://localhost:43210/unrelated-port"'));
    assertValidCspInlineHashes(rootHelp);
    assertValidCspInlineHashes(esHelp);

    // Exact EOF newline preservation (no trailing newline on rootHelp; trailing newline kept on nestedHelp)
    assert.equal(rootHelp.endsWith('\n'), false);
    assert.equal(nestedHelp.endsWith('\n'), true);

    // File permissions preserved (0640 on help/index.html)
    assert.equal(statSync(join(fixture.webRoot, 'help', 'index.html')).mode & 0o777, 0o640);

    // Non-help HTML outside /srv/**/help untouched
    assert.ok(
      readFileSync(join(fixture.webRoot, 'control', 'index.html'), 'utf8').includes(
        'http://localhost:4321/control/',
      ),
    );

    // llms.txt, llms-small.txt, llms-full.txt, and _llms-txt/*.txt rewritten without corrupting port 43210
    const llmsTxt = readFileSync(join(fixture.webRoot, 'llms.txt'), 'utf8');
    assert.ok(llmsTxt.includes('(https://play.copalibre.app/llms-small.txt)'));
    assert.ok(llmsTxt.includes('(https://play.copalibre.app/llms-full.txt)'));
    assert.ok(llmsTxt.includes('(http://localhost:43210/keep-as-is)'));
    assert.equal(
      readFileSync(join(fixture.webRoot, 'llms-small.txt'), 'utf8'),
      'Source: https://play.copalibre.app/help/getting-started/\n',
    );
    assert.equal(
      readFileSync(join(fixture.webRoot, 'llms-full.txt'), 'utf8'),
      'Full index at https://play.copalibre.app/help/ and https://play.copalibre.app.\n',
    );
    assert.equal(
      readFileSync(join(fixture.webRoot, '_llms-txt', 'cli.txt'), 'utf8'),
      'CLI manual: https://play.copalibre.app/help/cli/\n',
    );
  } finally {
    fixture.cleanup();
  }
});

test('is idempotent on repeated startup with the same origin and re-rewrites cleanly when COPALIBRE_APP_URL changes', () => {
  const fixture = createScratchTree();
  try {
    const first = runEntrypoint({ ...fixture, appUrl: 'https://play.copalibre.app' });
    assert.equal(first.status, 0);

    const helpFile = join(fixture.webRoot, 'help', 'index.html');
    const sentinelTime = new Date('2025-01-01T00:00:00Z');
    utimesSync(helpFile, sentinelTime, sentinelTime);

    // Second startup with equivalent normalized origin skips file iteration completely.
    const second = runEntrypoint({ ...fixture, appUrl: 'https://PLAY.copalibre.app/' });
    assert.equal(second.status, 0);
    assert.equal(second.stderr, '');
    assert.equal(statSync(helpFile).mtime.toISOString(), sentinelTime.toISOString());

    // Third startup with a new origin + explicit port updates previously rewritten URLs cleanly.
    const third = runEntrypoint({
      ...fixture,
      appUrl: 'https://standings.example.org:8443/tournaments',
    });
    assert.equal(third.status, 0);
    assert.equal(third.stderr, '');
    assert.equal(readFileSync(fixture.stateFile, 'utf8'), 'https://standings.example.org:8443\n');

    const updatedHelp = readFileSync(helpFile, 'utf8');
    assert.ok(!updatedHelp.includes('https://play.copalibre.app'));
    assert.ok(
      updatedHelp.includes(
        '<link rel="canonical" href="https://standings.example.org:8443/help/"/>',
      ),
    );
    assert.ok(
      updatedHelp.includes(
        '<link rel="alternate" hreflang="es" href="https://standings.example.org:8443/es/help/"/>',
      ),
    );
    assert.ok(
      updatedHelp.includes(
        '<meta property="og:url" content="https://standings.example.org:8443/help/"/>',
      ),
    );
    assert.ok(updatedHelp.includes('<code>http://localhost:4321</code>'));
    assertValidCspInlineHashes(updatedHelp);

    const updatedLlms = readFileSync(join(fixture.webRoot, 'llms.txt'), 'utf8');
    assert.ok(!updatedLlms.includes('https://play.copalibre.app'));
    assert.ok(updatedLlms.includes('(https://standings.example.org:8443/llms-full.txt)'));

    // Fourth startup with IPv6 loopback origin works cleanly too.
    const fourth = runEntrypoint({ ...fixture, appUrl: 'http://[::1]:8080/' });
    assert.equal(fourth.status, 0);
    assert.equal(fourth.stderr, '');
    assert.ok(
      readFileSync(helpFile, 'utf8').includes(
        '<link rel="canonical" href="http://[::1]:8080/help/"/>',
      ),
    );
  } finally {
    fixture.cleanup();
  }
});

test('logs a warning to stderr and leaves static files untouched when COPALIBRE_APP_URL is unset, blank, or invalid', () => {
  const invalidValues = [
    undefined,
    '',
    '   ',
    'ftp://example.com',
    'https://user:pass@example.com',
    'not-a-url',
    'http://bad host.example/path',
    'http://bad[host',
    'http://bad]host',
    'http://[::1',
    'http://example.com:99999',
    'javascript:alert(1)',
  ];

  for (const invalidValue of invalidValues) {
    const fixture = createScratchTree();
    try {
      const beforeHelp = readFileSync(join(fixture.webRoot, 'help', 'index.html'), 'utf8');
      const beforeLlms = readFileSync(join(fixture.webRoot, 'llms.txt'), 'utf8');

      const run = runEntrypoint({
        ...fixture,
        appUrl: invalidValue,
        command: ['sh', '-c', 'printf "started-ok"'],
      });

      assert.equal(run.status, 0, `expected exit 0 for ${String(invalidValue)}`);
      assert.equal(run.stdout, 'started-ok');
      assert.match(run.stderr, /copalibre-web-entrypoint: warning: COPALIBRE_APP_URL/);
      assert.equal(readFileSync(join(fixture.webRoot, 'help', 'index.html'), 'utf8'), beforeHelp);
      assert.equal(readFileSync(join(fixture.webRoot, 'llms.txt'), 'utf8'), beforeLlms);
    } finally {
      fixture.cleanup();
    }
  }
});

test('execs the forwarded command with intact arguments and preserves exit status', () => {
  const fixture = createScratchTree();
  try {
    const forwarded = runEntrypoint({
      ...fixture,
      appUrl: 'https://play.copalibre.app',
      command: [
        'sh',
        '-c',
        'printf "%s|%s" "$1" "$2"; exit 17',
        'sh',
        'arg with spaces',
        '--adapter=caddyfile',
      ],
    });
    assert.equal(forwarded.status, 17);
    assert.equal(forwarded.stdout, 'arg with spaces|--adapter=caddyfile');
    assert.equal(forwarded.stderr, '');

    // Executable bit is set on deploy/web/entrypoint.sh for direct container ENTRYPOINT invocation.
    const directOutput = execFileSync(ENTRYPOINT, ['sh', '-c', 'printf "direct-exec-ok"'], {
      env: {
        ...process.env,
        COPALIBRE_WEB_ROOT: fixture.webRoot,
        COPALIBRE_WEB_ORIGIN_STATE_FILE: fixture.stateFile,
        COPALIBRE_APP_URL: 'https://play.copalibre.app',
      },
      encoding: 'utf8',
    });
    assert.equal(directOutput, 'direct-exec-ok');
  } finally {
    fixture.cleanup();
  }
});
