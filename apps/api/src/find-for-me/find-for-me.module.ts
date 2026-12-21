import { Module } from '@nestjs/common';
import { SearchModule } from '../search/search.module';
import { SearchAssistModule } from '../search-assist/search-assist.module';
import { AvailabilityModule } from '../availability/availability.module';
import { FindForMeController } from './find-for-me.controller';
import { FindForMeService } from './find-for-me.service';

@Module({
  // Find For Me is deliberately a thin orchestration layer: the AI parse
  // comes from SearchAssistService and the provider lookup from the existing
  // ProviderSearchService, so the marketplace has exactly one search engine.
  imports: [SearchModule, SearchAssistModule, AvailabilityModule],
  controllers: [FindForMeController],
  providers: [FindForMeService],
  exports: [FindForMeService],
})
export class FindForMeModule {}
