import { Module } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module';
import { LocationsModule } from '../locations/locations.module';
import { ProvidersModule } from '../providers/providers.module';
import { SearchModule } from '../search/search.module';
import { ServiceOfferingsModule } from '../service-offerings/service-offerings.module';
import { ServicesModule } from '../services/services.module';
import { McpController } from './mcp.controller';
import { McpMarketplaceService } from './mcp-marketplace.service';

/** Lets AI assistants outside our app search the marketplace. See docs/ai/MCP.md. */
@Module({
  imports: [AvailabilityModule, LocationsModule, ProvidersModule, SearchModule, ServiceOfferingsModule, ServicesModule],
  controllers: [McpController],
  providers: [McpMarketplaceService],
})
export class McpModule {}
