import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { BullModule, InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { FilesModule } from '../files/files.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DataRetentionService } from './data-retention.service';
import { DataRetentionProcessor } from './data-retention.processor';
import { DATA_RETENTION_QUEUE } from './data-retention.constants';
import { runInBackground } from '../common/utils/background';

@Module({
  imports: [
    FilesModule,
    NotificationsModule,
    BullModule.registerQueue({ name: DATA_RETENTION_QUEUE }),
  ],
  controllers: [UsersController],
  providers: [UsersService, DataRetentionService, DataRetentionProcessor],
  exports: [UsersService],
})
export class UsersModule implements OnModuleInit {
  private readonly logger = new Logger(UsersModule.name);

  constructor(@InjectQueue(DATA_RETENTION_QUEUE) private queue: Queue) {}

  onModuleInit() {
    runInBackground(this.logger, 'Scheduling the daily data-retention purge', async () => {
      await this.queue.upsertJobScheduler(
        'data-retention-daily-purge',
        { pattern: '30 3 * * *' },
        { name: 'purge' },
      );
    });
  }
}
