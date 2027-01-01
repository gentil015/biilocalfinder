import { Module } from '@nestjs/common';
import { GoogleBusinessesController } from './google-businesses.controller';
import { GoogleBusinessesService } from './google-businesses.service';

@Module({ controllers: [GoogleBusinessesController], providers: [GoogleBusinessesService] })
export class GoogleBusinessesModule {}
