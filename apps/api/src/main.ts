import { NestFactory } from '@nestjs/core';
import { trustedProxiesFromEnv } from '@copalibre/auth';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';
import { API_BODY_LIMIT_BYTES } from './http-body-limit.js';
import { applyApiPathPrefix } from './http/api-path-prefix.js';
import { applyApiSecurityHeaders } from './http/security-headers.js';
import { DEFAULT_PORT } from './role.js';
import { createApiValidationPipe } from './http/validation.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    // trustProxy: a self-hosted install sits behind a reverse proxy; without
    // it every request's `ip` is the proxy's own address, which would key the
    // per-IP rate limits off the proxy and collapse all clients into one
    // bucket. Only the configured proxies are believed, so a client reaching
    // this process directly cannot name its own address.
    new FastifyAdapter({
      bodyLimit: API_BODY_LIMIT_BYTES,
      trustProxy: trustedProxiesFromEnv() as string[] | false,
    }),
  );
  app.enableShutdownHooks();
  applyApiPathPrefix(app);
  await applyApiSecurityHeaders(app);
  if (process.env.COPALIBRE_APP_URL) {
    app.enableCors({ origin: process.env.COPALIBRE_APP_URL });
  }
  // Global request validation: every @Body DTO decorated
  // with class-validator rules is enforced here; unknown properties are
  // rejected with structured 400 validation responses.
  app.useGlobalPipes(createApiValidationPipe());
  const port = Number(process.env.PORT ?? DEFAULT_PORT);
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
