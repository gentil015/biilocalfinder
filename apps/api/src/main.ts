import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { json, urlencoded } from 'express';
import * as compression from 'compression';
import helmet from 'helmet';
import * as Sentry from '@sentry/node';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { FaultsService } from './faults/faults.service';
import { QuietStartLogger } from './common/quiet-start-logger';
import { requestIdMiddleware } from './common/middleware/request-id.middleware';
import { ScheduledTasksService } from './common/services/scheduled-tasks.service';
import { isAllowedOrigin } from './common/utils/cors';
import { WELL_KNOWN } from './mcp/oauth/oauth-metadata';
import { isLive } from './common/utils/is-live';

// Monitoring integration points (spec §Monitoring — "prepare integration
// points... do not over-engineer"). Sentry activates only if SENTRY_DSN is
// set, so local dev never sends anything anywhere. OpenTelemetry is left
// as a documented point rather than wired up: add an `instrumentation.ts`
// bootstrapped via `--require` (or `@opentelemetry/auto-instrumentations-node`)
// when tracing is actually needed — doing it now would be exactly the
// over-engineering the spec warns against for an MVP.
if (process.env.SENTRY_DSN) {
  Sentry.init({ dsn: process.env.SENTRY_DSN, tracesSampleRate: 0.1 });
}

function assertProductionSecrets() {
  if (!isLive()) return;
  if (process.env.NODE_ENV !== 'production') {
    console.warn('[security] NODE_ENV is not "production" on a live server');
  }
  const required = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'CORS_ORIGIN'];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(`Missing required production configuration: ${missing.join(', ')}`);
  }
  for (const name of ['JWT_SECRET', 'JWT_REFRESH_SECRET']) {
    if ((process.env[name] ?? '').startsWith('change-me')) {
      throw new Error(`${name} still uses the example value; anyone could sign in as anyone`);
    }
    // Warned rather than fatal so a deploy can't take down a running site.
    if ((process.env[name] ?? '').length < 32) {
      console.warn(`[security] ${name} is shorter than 32 characters and may be guessable; rotate it`);
    }
  }
  if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) {
    console.warn('[security] JWT_SECRET and JWT_REFRESH_SECRET are identical; use two different values');
  }
}

async function bootstrap() {
  assertProductionSecrets();
  const app = await NestFactory.create(AppModule, isLive() ? { logger: new QuietStartLogger() } : {});
  // nginx terminates TLS and forwards the client address; without this the
  // global throttler would see every request coming from the proxy IP.
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.use(helmet());
  // Auth responses carry tokens, and compressing secrets next to
  // attacker-influenced text can leak them through response size. Streams opt
  // out themselves with `Cache-Control: no-transform`.
  app.use(
    compression({
      filter: (req, res) => !/^\/api\/(auth|oauth)\//.test(req.originalUrl) && compression.filter(req, res),
    }),
  );
  app.use(requestIdMiddleware);
  const scheduledTasks = app.get(ScheduledTasksService);
  app.use((_req: unknown, _res: unknown, next: () => void) => {
    scheduledTasks.onRequest();
    next();
  });
  app.use(
    json({
      limit: '1mb',
      // Meta signs the exact bytes, so the check needs them unparsed.
      verify: (req: any, _res, body) => {
        if (req.originalUrl?.startsWith('/api/webhooks/whatsapp')) req.rawBody = body;
      },
    }),
  );
  app.use(urlencoded({ extended: true, limit: '1mb' }));
  app.enableCors({
    origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter(app.get(FaultsService)));
  // Assistants look for the sign-in rules at the root of the address.
  app.setGlobalPrefix('api', { exclude: WELL_KNOWN });

  // A list of every address of the API is only for people building it.
  if (!isLive()) {
    const config = new DocumentBuilder()
      .setTitle('Bii Localfinder API')
      .setDescription('Service marketplace platform API (Phase 1: auth + RBAC)')
      .setVersion('0.1')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 4000);
  await app.listen(port, '0.0.0.0');
  // eslint-disable-next-line no-console
  console.log(`Bii Localfinder API listening on 0.0.0.0:${port}/api`);
}
bootstrap();
