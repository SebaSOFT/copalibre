import { jest } from '@jest/globals';
import {
  runDoctor,
  validateDatabase,
  validateDevelopmentRoleHeartbeats,
  isHybridDevelopmentEnvironment,
  validateHostEnvironment,
  validateJwksContent,
  validateModuleAssets,
  validateObjectStorage,
  validatePersistentPath,
  validatePublicUrls,
  validateRetirableModules,
  validateRuntimePrivileges,
  validateReverseProxy,
  validateServicePorts,
  type DoctorDependencies,
  validateCspIdentityOrigin,
  validateSessionCookieSetting,
  validateTrustedProxiesSetting,
  validateEdgeSecurityHeaders,
} from './doctor.js';

const environment: NodeJS.ProcessEnv = {
  DATABASE_URL: 'postgres://copalibre:secret@postgres:5432/copalibre',
  COPALIBRE_APP_URL: 'https://copalibre.example',
  COPALIBRE_BOOTSTRAP_TOKEN: 'opaque-bootstrap-token',
  COPALIBRE_JWKS_URI: 'https://identity.example/jwks.json',
  COPALIBRE_JWT_ISSUER: 'https://identity.example',
  COPALIBRE_CSP_IDENTITY_ORIGIN: 'https://identity.example',
  COPALIBRE_JWT_AUDIENCE: 'copalibre',
  COPALIBRE_OIDC_CLIENT_ID: 'copalibre-web',
  COPALIBRE_EMAIL_PROVIDER: 'smtp',
  COPALIBRE_EMAIL_FROM: 'noreply@copalibre.example',
  COPALIBRE_SMTP_URL: 'smtp://smtp.example:587',
};

function dependencies(overrides: Partial<DoctorDependencies> = {}): DoctorDependencies {
  return {
    lookupHost: jest.fn(async () => undefined),
    probeDatabase: jest.fn(async () => undefined),
    ensureWritable: jest.fn(async () => undefined),
    retirableModules: jest.fn(async () => []),
    runtimePrivilegeProblems: jest.fn(async () => []),
    probeDataIntegrity: jest.fn(async () => ({
      invalidStatusTournaments: [],
      reservedAliasOrganizations: [],
      unknownTimeZoneOrganizations: [],
    })),
    probeModuleAssets: jest.fn(async () => ({ inspected: 0, problems: [] })),
    objectStorageRoundTrip: jest.fn(async () => undefined),
    fetch: jest.fn(async (input: string | URL | Request) => {
      // The JWKS content check, the SSE proxy-conformance check and the edge
      // security-header check share this default mock; discriminate by URL so
      // each gets a response shaped for what it validates.
      if (String(input).includes('/jwks')) {
        return new Response(
          JSON.stringify({
            keys: [{ kty: 'RSA', kid: 'test-key', use: 'sig', n: 'x', e: 'AQAB' }],
          }),
          { headers: { 'content-type': 'application/json' } },
        );
      }
      if (String(input).endsWith('/runtime-config.json')) {
        return new Response('{}', {
          headers: {
            'content-security-policy': "default-src 'self'; frame-ancestors 'self'",
            'x-content-type-options': 'nosniff',
          },
        });
      }
      return new Response(': copalibre-proxy-check-1\n\n: copalibre-proxy-check-2\n\n', {
        headers: {
          'cache-control': 'no-cache, no-transform',
          'content-type': 'text/event-stream',
          'x-accel-buffering': 'no',
        },
      });
    }) as unknown as typeof fetch,
    ...overrides,
  };
}

describe('copalibre doctor', () => {
  it('validates host .env values and accepts a configured database and provider credential', () => {
    const report = validateHostEnvironment({
      ...environment,
      GARAGE_RPC_SECRET: 'generated-garage-secret',
      POSTGRES_PASSWORD: 'operator-chosen-database-secret',
    });

    expect(report.ok).toBe(true);
    expect(report.checks).toContainEqual(
      expect.objectContaining({ name: 'host-env:email', status: 'pass' }),
    );
  });

  it('reports missing values and default placeholder secrets without exposing their values', () => {
    const report = validateHostEnvironment({
      ...environment,
      COPALIBRE_APP_URL: '  ',
      COPALIBRE_BOOTSTRAP_TOKEN: 'copalibre_bootstrap_token_secret',
      COPALIBRE_SMTP_URL: '',
      GARAGE_RPC_SECRET: 'copalibre_garage_rpc_secret_change_me',
    });

    expect(report.ok).toBe(false);
    expect(report.checks).toContainEqual(
      expect.objectContaining({ name: 'host-env:COPALIBRE_APP_URL', status: 'fail' }),
    );
    expect(report.checks).toContainEqual(
      expect.objectContaining({ name: 'host-env:COPALIBRE_BOOTSTRAP_TOKEN', status: 'fail' }),
    );
    expect(report.checks).toContainEqual(
      expect.objectContaining({ name: 'host-env:email', status: 'fail' }),
    );
    expect(report.checks.map((check) => check.message).join(' ')).not.toContain(
      'copalibre_bootstrap_token_secret',
    );
  });

  it.each(['not-a-url', 'ftp://copalibre.example'])(
    'rejects non-http(s) or malformed COPALIBRE_APP_URL (%s) in host and container doctor checks',
    async (invalidAppUrl) => {
      const hostReport = validateHostEnvironment({
        ...environment,
        COPALIBRE_APP_URL: invalidAppUrl,
        GARAGE_RPC_SECRET: 'generated-garage-secret',
      });
      expect(hostReport.ok).toBe(false);
      expect(hostReport.checks).toContainEqual(
        expect.objectContaining({
          name: 'host-env:COPALIBRE_APP_URL',
          status: 'fail',
          message: expect.stringContaining(
            'COPALIBRE_APP_URL must be a valid http:// or https:// URL',
          ),
        }),
      );

      const containerReport = await runDoctor(
        { ...environment, COPALIBRE_APP_URL: invalidAppUrl },
        dependencies(),
      );
      expect(containerReport.ok).toBe(false);
      expect(containerReport.checks).toContainEqual(
        expect.objectContaining({
          name: 'secret:COPALIBRE_APP_URL',
          status: 'fail',
          message: expect.stringContaining(
            'COPALIBRE_APP_URL must be a valid http:// or https:// URL',
          ),
        }),
      );
    },
  );

  it('accepts POSTGRES_PASSWORD when DATABASE_URL is omitted', () => {
    const report = validateHostEnvironment({
      ...environment,
      DATABASE_URL: '',
      POSTGRES_PASSWORD: 'operator-chosen-database-secret',
      GARAGE_RPC_SECRET: 'generated-garage-secret',
    });

    expect(report.checks).not.toContainEqual(
      expect.objectContaining({ name: 'host-env:database', status: 'fail' }),
    );
  });

  it('reports a specific missing dependency and exits non-zero', async () => {
    const report = await runDoctor({}, dependencies());

    expect(report.ok).toBe(false);
    expect(report.checks).toContainEqual(
      expect.objectContaining({
        name: 'secret:DATABASE_URL',
        status: 'fail',
        message: 'DATABASE_URL is required',
      }),
    );
  });

  it('validates complete contract configuration without disclosing secrets', async () => {
    const report = await runDoctor(environment, dependencies());

    expect(report.ok).toBe(true);
    expect(report.checks).toContainEqual(
      expect.objectContaining({ name: 'postgresql', status: 'pass' }),
    );
    expect(report.checks.map((check) => check.message).join('\n')).not.toContain(
      'opaque-bootstrap-token',
    );
  });

  it('reports a PostgreSQL connection failure precisely', async () => {
    const report = await runDoctor(
      environment,
      dependencies({ probeDatabase: async () => Promise.reject(new Error('connection refused')) }),
    );

    expect(report.ok).toBe(false);
    expect(report.checks).toContainEqual(
      expect.objectContaining({
        name: 'postgresql',
        message: 'PostgreSQL is unreachable: connection refused',
      }),
    );
  });

  it('reports malformed URLs and database addresses without attempting startup', async () => {
    await expect(
      validatePublicUrls({ COPALIBRE_APP_URL: 'ftp://copalibre.example' }, dependencies()),
    ).resolves.toContainEqual(expect.objectContaining({ status: 'fail' }));
    await expect(
      validateDatabase({ DATABASE_URL: 'not-a-url' }, dependencies()),
    ).resolves.toContainEqual(expect.objectContaining({ status: 'fail' }));
  });

  it('passes the JWKS content check when the URI serves a valid key set', async () => {
    const report = await validateJwksContent(environment, dependencies());
    expect(report).toContainEqual(
      expect.objectContaining({ name: 'jwks-content', status: 'pass' }),
    );
  });

  it('fails the JWKS content check when the URI is reachable but not a JWKS document', async () => {
    const report = await validateJwksContent(
      environment,
      dependencies({
        fetch: jest.fn(
          async () => new Response('<html>not json</html>', { status: 200 }),
        ) as unknown as typeof fetch,
      }),
    );
    expect(report).toContainEqual(
      expect.objectContaining({
        name: 'jwks-content',
        status: 'fail',
        message: expect.stringContaining('does not serve a valid JWKS document'),
      }),
    );
  });

  it('fails the JWKS content check when the JSON body has no keys array', async () => {
    const report = await validateJwksContent(
      environment,
      dependencies({
        fetch: jest.fn(
          async () => new Response(JSON.stringify({}), { status: 200 }),
        ) as unknown as typeof fetch,
      }),
    );
    expect(report).toContainEqual(
      expect.objectContaining({ name: 'jwks-content', status: 'fail' }),
    );
  });

  it('fails the JWKS content check when the endpoint is unreachable', async () => {
    const report = await validateJwksContent(
      environment,
      dependencies({
        fetch: jest.fn(() => Promise.reject(new Error('ECONNREFUSED'))) as unknown as typeof fetch,
      }),
    );
    expect(report).toContainEqual(
      expect.objectContaining({
        name: 'jwks-content',
        status: 'fail',
        message: expect.stringContaining('ECONNREFUSED'),
      }),
    );
  });

  it('before start, leaves a key set served by this installation’s api unchecked', async () => {
    const healthy = dependencies();
    const unreachable = dependencies({
      lookupHost: jest.fn(async (host: string) => {
        if (host === 'api') throw new Error('getaddrinfo ENOTFOUND api');
        await healthy.lookupHost(host);
      }),
      fetch: jest.fn(async (input: string | URL | Request, init?: RequestInit) => {
        if (String(input instanceof Request ? input.url : input).startsWith('http://api:')) {
          throw new Error('fetch failed');
        }
        return healthy.fetch(input, init);
      }) as unknown as typeof fetch,
    });
    const stackApi = { ...environment, COPALIBRE_JWKS_URI: 'http://api:3001/api/auth/jwks.json' };

    const before = await runDoctor(stackApi, unreachable, { beforeStart: true });
    expect(before.ok).toBe(true);
    for (const name of ['dns:COPALIBRE_JWKS_URI', 'jwks-content']) {
      expect(before.checks).toContainEqual(
        expect.objectContaining({
          name,
          status: 'skip',
          message: expect.stringContaining('starts after this check'),
        }),
      );
    }

    const running = await runDoctor(stackApi, unreachable);
    expect(running.ok).toBe(false);
    expect(running.checks).toContainEqual(
      expect.objectContaining({ name: 'jwks-content', status: 'fail' }),
    );
  });

  it('before start, still checks a key set served by an external identity provider', async () => {
    const report = await runDoctor(
      { ...environment, COPALIBRE_JWKS_URI: 'https://id.liga.example/jwks.json' },
      dependencies({
        fetch: jest.fn(() => Promise.reject(new Error('ECONNREFUSED'))) as unknown as typeof fetch,
      }),
      { beforeStart: true },
    );
    expect(report.checks).toContainEqual(
      expect.objectContaining({ name: 'jwks-content', status: 'fail' }),
    );
  });

  it('skips the JWKS content check when no URI is configured', async () => {
    await expect(validateJwksContent({}, dependencies())).resolves.toEqual([]);
  });

  it('rejects invalid or colliding service ports', () => {
    expect(validateServicePorts({ COPALIBRE_API_PORT: '0' })).toContainEqual(
      expect.objectContaining({
        status: 'fail',
        message: expect.stringContaining('between 1 and 65535'),
      }),
    );
    expect(
      validateServicePorts({ COPALIBRE_API_PORT: '3001', COPALIBRE_EVENTS_PORT: '3001' }),
    ).toContainEqual(
      expect.objectContaining({ status: 'fail', message: expect.stringContaining('distinct') }),
    );
  });

  it('reports worker, scheduler, and events heartbeat status for hybrid development', async () => {
    const requestFetch = jest.fn(async (input: string | URL | Request) => {
      const role =
        new URL(String(input)).port === '3002'
          ? 'events'
          : new URL(String(input)).port === '3003'
            ? 'worker'
            : 'scheduler';
      return new Response(JSON.stringify({ role, version: '1.2.6' }), { status: 200 });
    }) as unknown as typeof fetch;
    await expect(validateDevelopmentRoleHeartbeats({}, requestFetch)).resolves.toEqual([
      expect.objectContaining({ name: 'dev-heartbeat:events', status: 'pass' }),
      expect.objectContaining({ name: 'dev-heartbeat:worker', status: 'pass' }),
      expect.objectContaining({ name: 'dev-heartbeat:scheduler', status: 'pass' }),
    ]);
    expect(requestFetch).toHaveBeenCalledTimes(3);
  });

  it('treats the dev web port as hybrid development only outside a container', () => {
    const appUrl = 'http://localhost:4321';
    expect(isHybridDevelopmentEnvironment({ COPALIBRE_APP_URL: appUrl })).toBe(true);
    expect(
      isHybridDevelopmentEnvironment({ COPALIBRE_APP_URL: appUrl, COPALIBRE_IN_CONTAINER: 'true' }),
    ).toBe(false);
    expect(
      isHybridDevelopmentEnvironment({
        COPALIBRE_APP_URL: 'https://app.example',
        COPALIBRE_IN_CONTAINER: 'true',
        COPALIBRE_DEV_HYBRID: 'true',
      }),
    ).toBe(true);
  });

  it('fails a role heartbeat when its endpoint returns an unexpected role', async () => {
    const requestFetch = jest.fn(
      async () => new Response(JSON.stringify({ role: 'api', version: '1.2.6' }), { status: 200 }),
    ) as unknown as typeof fetch;
    await expect(validateDevelopmentRoleHeartbeats({}, requestFetch)).resolves.toContainEqual(
      expect.objectContaining({
        name: 'dev-heartbeat:events',
        status: 'fail',
        message: expect.stringContaining('Unexpected heartbeat'),
      }),
    );
  });

  it('reports a pass when the object-storage round-trip succeeds', async () => {
    await expect(validateObjectStorage({}, dependencies())).resolves.toMatchObject({
      name: 'object-storage',
      status: 'pass',
    });
  });

  it('reports a failure naming the error when the object-storage round-trip fails', async () => {
    await expect(
      validateObjectStorage(
        {},
        dependencies({
          objectStorageRoundTrip: async () => Promise.reject(new Error('bucket not found')),
        }),
      ),
    ).resolves.toMatchObject({
      name: 'object-storage',
      status: 'fail',
      message: expect.stringContaining('bucket not found'),
    });
  });

  it('reports a failure when the persistent path is not writable', async () => {
    await expect(
      validatePersistentPath(
        { COPALIBRE_DATA_DIR: '/not-writable' },
        dependencies({
          ensureWritable: async () => Promise.reject(new Error('permission denied')),
        }),
      ),
    ).resolves.toContainEqual(expect.objectContaining({ status: 'fail' }));
  });

  it('checks the operator proxy only when requested', async () => {
    const report = await runDoctor(environment, dependencies(), {
      checkProxy: true,
      proxyUrl: 'https://copalibre.example/events/proxy-check',
    });

    expect(report.ok).toBe(true);
    expect(report.checks).toContainEqual(
      expect.objectContaining({ name: 'reverse-proxy', status: 'pass' }),
    );
  });

  it('validates native email-provider credentials through the same contract', async () => {
    const report = await runDoctor(
      {
        ...environment,
        COPALIBRE_EMAIL_PROVIDER: 'resend',
        COPALIBRE_RESEND_API_KEY: 'resend-key',
        COPALIBRE_SMTP_URL: undefined,
      },
      dependencies(),
    );

    expect(report.checks).toContainEqual(
      expect.objectContaining({
        name: 'smtp',
        status: 'pass',
        message: expect.stringContaining('resend'),
      }),
    );
  });

  it('catches a buffering proxy response', async () => {
    const check = await validateReverseProxy(
      { proxyUrl: 'https://copalibre.example/events/proxy-check' },
      dependencies({
        fetch: jest.fn(
          async () =>
            new Response(': copalibre-proxy-check-1\n\n: copalibre-proxy-check-2\n\n', {
              headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-transform' },
            }),
        ) as unknown as typeof fetch,
      }),
    );

    expect(check).toMatchObject({ status: 'fail', message: expect.stringContaining('buffering') });
  });

  it('requires a proxy URL when conformance is requested', async () => {
    await expect(validateReverseProxy({}, dependencies())).resolves.toMatchObject({
      status: 'fail',
      message: expect.stringContaining('--proxy-url'),
    });
  });

  it('rejects proxies that omit SSE semantics', async () => {
    const typeCheck = await validateReverseProxy(
      { proxyUrl: 'https://copalibre.example/events/proxy-check' },
      dependencies({
        fetch: jest.fn(async () => new Response('not sse')) as unknown as typeof fetch,
      }),
    );
    const cacheCheck = await validateReverseProxy(
      { proxyUrl: 'https://copalibre.example/events/proxy-check' },
      dependencies({
        fetch: jest.fn(
          async () =>
            new Response(': copalibre-proxy-check-1\n\n: copalibre-proxy-check-2\n\n', {
              headers: { 'content-type': 'text/event-stream', 'x-accel-buffering': 'no' },
            }),
        ) as unknown as typeof fetch,
      }),
    );

    expect(typeCheck.message).toContain('content type');
    expect(cacheCheck.message).toContain('no-transform');
  });

  it('rejects a proxy that buffers the initial heartbeat until its stream closes', async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const delayedBody = new ReadableStream<Uint8Array>({
      start(controller) {
        timer = setTimeout(() => {
          controller.enqueue(new TextEncoder().encode(': copalibre-proxy-check-1\n\n'));
          controller.enqueue(new TextEncoder().encode(': copalibre-proxy-check-2\n\n'));
          controller.close();
        }, 1_100);
      },
      cancel() {
        if (timer !== undefined) clearTimeout(timer);
      },
    });
    const check = await validateReverseProxy(
      { proxyUrl: 'https://copalibre.example/events/proxy-check' },
      dependencies({
        fetch: jest.fn(
          async () =>
            new Response(delayedBody, {
              headers: {
                'content-type': 'text/event-stream',
                'cache-control': 'no-cache, no-transform',
                'x-accel-buffering': 'no',
              },
            }),
        ) as unknown as typeof fetch,
      }),
    );

    expect(check).toMatchObject({ status: 'fail', message: expect.stringContaining('timeout') });
  });

  it('passes the runtime privilege check for a role with row access only', async () => {
    const check = await validateRuntimePrivileges(environment, dependencies());
    expect(check).toMatchObject({ name: 'database:runtime-privileges', status: 'pass' });
  });

  it('fails the runtime privilege check, naming each problem, never the connection string', async () => {
    const check = await validateRuntimePrivileges(
      environment,
      dependencies({
        runtimePrivilegeProblems: async () => [
          'role "copalibre" is a superuser',
          'role "copalibre" owns 3 object(s) in schema public',
        ],
      }),
    );
    expect(check).toMatchObject({ name: 'database:runtime-privileges', status: 'fail' });
    expect(check.message).toContain('is a superuser; role "copalibre" owns 3 object(s)');
    expect(check.message).toContain('docs/self-hosting.md#database-roles');
    expect(check.message).not.toContain(environment.DATABASE_URL);
  });

  it('skips the runtime privilege check without a database, or when it cannot ask', async () => {
    expect(await validateRuntimePrivileges({}, dependencies())).toMatchObject({ status: 'skip' });
    const unreachable = await validateRuntimePrivileges(
      environment,
      dependencies({ runtimePrivilegeProblems: async () => Promise.reject(new Error('refused')) }),
    );
    expect(unreachable).toMatchObject({ status: 'skip' });
  });

  it('fails a Compose host .env without the database passwords or with their placeholders', () => {
    const missing = validateHostEnvironment({
      ...environment,
      DATABASE_URL: '',
      POSTGRES_PASSWORD: 'operator-chosen-database-secret',
      GARAGE_RPC_SECRET: 'generated-garage-secret',
    });
    expect(missing.checks).toContainEqual(
      expect.objectContaining({ name: 'host-env:COPALIBRE_DATABASE_APP_PASSWORD', status: 'fail' }),
    );
    const placeholder = validateHostEnvironment({
      ...environment,
      GARAGE_RPC_SECRET: 'generated-garage-secret',
      COPALIBRE_DATABASE_OWNER_PASSWORD: 'copalibre_owner_password_change_me',
    });
    expect(placeholder.checks).toContainEqual(
      expect.objectContaining({
        name: 'host-env:COPALIBRE_DATABASE_OWNER_PASSWORD',
        status: 'fail',
      }),
    );
  });

  it('skips the retirable-modules check when no database is configured', async () => {
    const check = await validateRetirableModules({}, dependencies());
    expect(check).toMatchObject({ name: 'retirable-modules', status: 'skip' });
  });

  it('reports retirable module versions by alias', async () => {
    const check = await validateRetirableModules(
      environment,
      dependencies({
        retirableModules: async () => [{ alias: 'orbital-frisbee', version: '1.0.0' }],
      }),
    );
    expect(check).toMatchObject({
      name: 'retirable-modules',
      status: 'pass',
      message: expect.stringContaining('orbital-frisbee@1.0.0'),
    });
  });

  it('passes with no retirable versions when none are found', async () => {
    const check = await validateRetirableModules(environment, dependencies());
    expect(check).toMatchObject({ name: 'retirable-modules', status: 'pass' });
    expect(check.message).toContain('No installed discipline versions are retirable');
  });

  it('skips (never fails) the retirable-modules check when the query itself fails, e.g. an unmigrated database', async () => {
    const check = await validateRetirableModules(
      environment,
      dependencies({
        retirableModules: async () => Promise.reject(new Error('connection refused')),
      }),
    );
    expect(check).toMatchObject({
      name: 'retirable-modules',
      status: 'skip',
      message: expect.stringContaining('connection refused'),
    });
  });

  it('requires both a recognizable first heartbeat and a later idle heartbeat', async () => {
    const headers = {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache, no-transform',
      'x-accel-buffering': 'no',
    };
    const missingFirst = await validateReverseProxy(
      { proxyUrl: 'https://copalibre.example/events/proxy-check' },
      dependencies({
        fetch: jest.fn(
          async () => new Response(': unrelated\n\n', { headers }),
        ) as unknown as typeof fetch,
      }),
    );
    const missingSecond = await validateReverseProxy(
      { proxyUrl: 'https://copalibre.example/events/proxy-check' },
      dependencies({
        fetch: jest.fn(
          async () => new Response(': copalibre-proxy-check-1\n\n', { headers }),
        ) as unknown as typeof fetch,
      }),
    );
    const twoChunks = new ReadableStream<Uint8Array>({
      start(controller) {
        const encoder = new TextEncoder();
        controller.enqueue(encoder.encode(': copalibre-proxy-check-1\n\n'));
        controller.enqueue(encoder.encode(': still-open\n\n'));
        controller.enqueue(encoder.encode(': copalibre-proxy-check-2\n\n'));
        controller.close();
      },
    });
    const validStream = await validateReverseProxy(
      { proxyUrl: 'https://copalibre.example/events/proxy-check' },
      dependencies({
        fetch: jest.fn(async () => new Response(twoChunks, { headers })) as unknown as typeof fetch,
      }),
    );

    expect(missingFirst.message).toContain('initial SSE heartbeat');
    expect(missingSecond.message).toContain('idle heartbeat');
    expect(validStream.status).toBe('pass');
  });

  it('runs post-setup smoke tests against gateway, auth, organizations, and sse when smoke option is set', async () => {
    const fetchMock = jest.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('/health')) {
        return new Response(JSON.stringify({ status: 'ok' }), { status: 200 });
      }
      if (url.includes('/jwks.json')) {
        return new Response(JSON.stringify({ keys: [{ kid: 'key-1', kty: 'RSA' }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.includes('/api/organizations')) {
        return new Response(JSON.stringify({ organizations: [] }), { status: 200 });
      }
      if (url.includes('/events/')) {
        return new Response('event: ping\ndata: {}\n\n', {
          status: 200,
          headers: { 'content-type': 'text/event-stream' },
        });
      }
      return new Response('Not found', { status: 404 });
    });

    const report = await runDoctor(
      environment,
      dependencies({ fetch: fetchMock as unknown as typeof fetch }),
      { smoke: true },
    );

    const smokeChecks = report.checks.filter((c) => c.name.startsWith('smoke:'));
    expect(smokeChecks).toHaveLength(4);
    expect(smokeChecks.every((c) => c.status === 'pass')).toBe(true);
  });

  it('reports failures when smoke test endpoints fail or error', async () => {
    // Test failures on all smoke endpoints
    const failingFetch = jest.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('/health')) {
        return new Response('Internal error', { status: 500 });
      }
      if (url.includes('/jwks.json')) {
        return new Response(JSON.stringify({}), { status: 200 }); // missing keys array
      }
      if (url.includes('/api/organizations')) {
        return new Response('Server Error', { status: 500 });
      }
      if (url.includes('/events/')) {
        return new Response('Not found', { status: 404 });
      }
      return new Response('', { status: 500 });
    });

    const report = await runDoctor(
      environment,
      dependencies({ fetch: failingFetch as unknown as typeof fetch }),
      { smoke: true },
    );

    const smokeChecks = report.checks.filter((c) => c.name.startsWith('smoke:'));
    expect(smokeChecks).toHaveLength(4);
    expect(smokeChecks.every((c) => c.status === 'fail')).toBe(true);

    // Test network/timeout errors
    const errorFetch = jest.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('/events/')) {
        throw new Error('Connection aborted');
      }
      throw new Error('Network error');
    });

    const reportWithError = await runDoctor(
      environment,
      dependencies({ fetch: errorFetch as unknown as typeof fetch }),
      { smoke: true },
    );

    const errorSmokeChecks = reportWithError.checks.filter((c) => c.name.startsWith('smoke:'));
    expect(errorSmokeChecks.find((c) => c.name === 'smoke:gateway')?.status).toBe('fail');
    expect(errorSmokeChecks.find((c) => c.name === 'smoke:auth')?.status).toBe('fail');
    expect(errorSmokeChecks.find((c) => c.name === 'smoke:organizations')?.status).toBe('fail');
    // Aborted event stream counts as pass because connection was held
    expect(errorSmokeChecks.find((c) => c.name === 'smoke:events-sse')?.status).toBe('pass');

    // Test SSE endpoint with plain ok but not text/event-stream
    const plainOkFetch = jest.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('/events/')) {
        return new Response('ok', { status: 200, headers: { 'content-type': 'text/plain' } });
      }
      if (url.includes('/jwks.json')) {
        return new Response('Forbidden', { status: 403 });
      }
      return new Response('ok', { status: 200 });
    });

    const reportPlain = await runDoctor(
      environment,
      dependencies({ fetch: plainOkFetch as unknown as typeof fetch }),
      { smoke: true },
    );
    expect(reportPlain.checks.find((c) => c.name === 'smoke:events-sse')?.status).toBe('pass');
    expect(reportPlain.checks.find((c) => c.name === 'smoke:auth')?.status).toBe('fail');
  });
});

describe('validateModuleAssets', () => {
  it('skips without a database', async () => {
    const check = await validateModuleAssets({}, dependencies());
    expect(check).toMatchObject({ name: 'data:module-assets', status: 'skip' });
    expect(check.message).toContain('DATABASE_URL');
  });

  it('skips with the reason when the probe fails', async () => {
    const check = await validateModuleAssets(
      environment,
      dependencies({
        probeModuleAssets: jest.fn(async () => {
          throw new Error('relation "installed_modules" does not exist');
        }),
      }),
    );
    expect(check.status).toBe('skip');
    expect(check.message).toContain('installed_modules');
  });

  it('warns without failing the run when an asset is stored under another profile', async () => {
    const report = await runDoctor(
      environment,
      dependencies({
        probeModuleAssets: jest.fn(async () => ({
          inspected: 1,
          problems: [
            {
              alias: 'rink-hockey',
              version: '1.0.0',
              path: 'background.jpg',
              problem: {
                kind: 'profile-mismatch' as const,
                recordedProfile: 'filesystem',
                activeProfile: 's3',
              },
            },
          ],
        })),
      }),
    );
    const check = report.checks.find((candidate) => candidate.name === 'data:module-assets');
    expect(check?.status).toBe('warn');
    expect(check?.message).toContain('rink-hockey@1.0.0 background.jpg');
    expect(report.ok).toBe(report.checks.every((candidate) => candidate.status !== 'fail'));
  });
});

describe('session cookie setting', () => {
  it.each([
    [{ COPALIBRE_APP_URL: 'https://app.example' }, 'pass'],
    [
      { COPALIBRE_APP_URL: 'http://localhost:8080', COPALIBRE_SESSION_COOKIE_SECURE: 'true' },
      'pass',
    ],
    [{ COPALIBRE_APP_URL: 'http://10.0.0.5', COPALIBRE_SESSION_COOKIE_SECURE: 'false' }, 'pass'],
  ])('passes a setting that agrees with the URL: %o', (environment, status) => {
    expect(validateSessionCookieSetting(environment)).toMatchObject({ status });
  });

  it('warns when Secure is off for an https URL, naming both values', () => {
    expect(
      validateSessionCookieSetting({
        COPALIBRE_APP_URL: 'https://app.example',
        COPALIBRE_SESSION_COOKIE_SECURE: 'false',
      }),
    ).toMatchObject({
      status: 'warn',
      message: expect.stringMatching(
        /COPALIBRE_SESSION_COOKIE_SECURE=false.*COPALIBRE_APP_URL=https:\/\/app\.example/,
      ),
    });
  });

  it('warns when Secure is on for plain HTTP to another host', () => {
    expect(
      validateSessionCookieSetting({
        COPALIBRE_APP_URL: 'http://10.0.0.5',
        COPALIBRE_SESSION_COOKIE_SECURE: 'true',
      }),
    ).toMatchObject({ status: 'warn', message: expect.stringContaining('expected false') });
  });

  it('fails an unreadable value and skips without a usable URL', () => {
    expect(
      validateSessionCookieSetting({
        COPALIBRE_APP_URL: 'https://app.example',
        COPALIBRE_SESSION_COOKIE_SECURE: 'maybe',
      }),
    ).toMatchObject({ status: 'fail' });
    expect(validateSessionCookieSetting({})).toMatchObject({ status: 'skip' });
  });
});

describe('Content Security Policy configuration', () => {
  const base = { COPALIBRE_APP_URL: 'https://app.example' };

  it('passes the built-in provider with no extra origin', () => {
    expect(
      validateCspIdentityOrigin({ ...base, COPALIBRE_JWT_ISSUER: 'https://app.example' }),
    ).toMatchObject({ status: 'pass' });
  });

  it('fails an external issuer the policy does not allow, naming the value to set', () => {
    expect(
      validateCspIdentityOrigin({
        ...base,
        COPALIBRE_JWT_ISSUER: 'https://id.example/realms/copa',
      }),
    ).toMatchObject({
      status: 'fail',
      message: expect.stringContaining('COPALIBRE_CSP_IDENTITY_ORIGIN=https://id.example'),
    });
  });

  it('passes an external issuer whose origin is configured', () => {
    expect(
      validateCspIdentityOrigin({
        ...base,
        COPALIBRE_JWT_ISSUER: 'https://id.example/realms/copa',
        COPALIBRE_CSP_IDENTITY_ORIGIN: 'https://id.example',
      }),
    ).toMatchObject({ status: 'pass' });
  });

  it('warns about an origin the built-in provider does not need', () => {
    expect(
      validateCspIdentityOrigin({
        ...base,
        COPALIBRE_JWT_ISSUER: 'https://app.example',
        COPALIBRE_CSP_IDENTITY_ORIGIN: 'https://id.example',
      }),
    ).toMatchObject({ status: 'warn' });
  });

  it('requires the edge to pass the web role policy through', async () => {
    const respond = (headers: Record<string, string>) =>
      dependencies({ fetch: jest.fn(async () => new Response('{}', { headers })) });
    const options = { proxyUrl: 'https://app.example/events/proxy-check' };

    await expect(
      validateEdgeSecurityHeaders(
        options,
        respond({
          'content-security-policy': "default-src 'self'; frame-ancestors 'self'",
          'x-content-type-options': 'nosniff',
        }),
      ),
    ).resolves.toMatchObject({ status: 'pass' });
    await expect(validateEdgeSecurityHeaders(options, respond({}))).resolves.toMatchObject({
      status: 'fail',
      message: expect.stringContaining('/runtime-config.json'),
    });
  });
});

describe('trusted proxies check', () => {
  it('passes the default and names what it trusts', () => {
    expect(validateTrustedProxiesSetting({})).toMatchObject({
      status: 'pass',
      message: expect.stringContaining('uniquelocal'),
    });
  });

  it('fails a setting the API would refuse at startup', () => {
    expect(validateTrustedProxiesSetting({ COPALIBRE_TRUSTED_PROXIES: '0.0.0.0/0' })).toMatchObject(
      { status: 'fail' },
    );
    expect(validateTrustedProxiesSetting({ COPALIBRE_TRUSTED_PROXIES: 'true' })).toMatchObject({
      status: 'fail',
    });
  });
});
