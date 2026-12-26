import { Module, OnModuleInit } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { FilesModule } from '../files/files.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DataRetentionService } from './data-retention.service';
import { ScheduledTasksService } from '../common/services/scheduled-tasks.service';

@Module({
  imports: [
    FilesModule,
    NotificationsModule,
  ],
  controllers: [UsersController],
  providers: [UsersService, DataRetentionService],
  exports: [UsersService],
})
export class UsersModule implements OnModuleInit {
  constructor(
    private retention: DataRetentionService,
    private tasks: ScheduledTasksService,
  ) {}

  onModuleInit() {
    this.tasks.register('data-retention', { dailyAtUtc: '03:30' }, () => this.retention.purge());
  }
}
