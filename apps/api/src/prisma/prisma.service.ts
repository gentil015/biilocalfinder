import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { runInBackground } from '../common/utils/background';
// `require` is needed at runtime; the cast keeps every query type-checked, so a
// misspelt relation fails the build instead of returning a 500.
const { PrismaClient } = require('@prisma/client') as typeof import('@prisma/client');

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      transactionOptions: { maxWait: 10_000, timeout: 30_000 },
    });
  }

  /**
   * Opens the connection early without holding up startup. If the database is
   * briefly unreachable, Prisma connects again on the next query, so requests
   * recover by themselves instead of the whole API stopping.
   */
  onModuleInit() {
    runInBackground(this.logger, 'Connecting to the database', () => this.connectWithRetry());
  }

  private async connectWithRetry() {
    const maxAttempts = Number(process.env.PRISMA_CONNECT_MAX_ATTEMPTS ?? 5);
    const baseDelayMs = Number(process.env.PRISMA_CONNECT_RETRY_DELAY_MS ?? 1000);
    let lastError: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await this.$connect();
        if (attempt > 1) this.logger.log(`Database connected after ${attempt} attempts`);
        return;
      } catch (error) {
        lastError = error;
        const delayMs = baseDelayMs * attempt;
        this.logger.error(
          `Database connection attempt ${attempt}/${maxAttempts} failed: ${(error as Error).message}`,
        );
        if (attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    }

    throw lastError;
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
