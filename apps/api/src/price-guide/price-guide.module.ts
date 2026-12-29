import { Module } from '@nestjs/common';
import { AdminPriceGuideController, PriceGuideController } from './price-guide.controller';
import { PriceGuideService } from './price-guide.service';

@Module({ controllers: [PriceGuideController, AdminPriceGuideController], providers: [PriceGuideService] })
export class PriceGuideModule {}
