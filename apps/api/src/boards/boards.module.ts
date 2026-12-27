import { Module } from '@nestjs/common';
import { IdeasModule } from '../ideas/ideas.module';
import { BoardsController } from './boards.controller';
import { BoardsService } from './boards.service';

@Module({ imports: [IdeasModule], controllers: [BoardsController], providers: [BoardsService] })
export class BoardsModule {}
