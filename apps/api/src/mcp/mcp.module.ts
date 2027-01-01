import { Module, OnModuleInit } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module';
import { BookingsModule } from '../bookings/bookings.module';
import { ScheduledTasksService } from '../common/services/scheduled-tasks.service';
import { LocationsModule } from '../locations/locations.module';
import { ProvidersModule } from '../providers/providers.module';
import { QuotesModule } from '../quotes/quotes.module';
import { SearchModule } from '../search/search.module';
import { ServiceOfferingsModule } from '../service-offerings/service-offerings.module';
import { ServiceRequestsModule } from '../service-requests/service-requests.module';
import { ServicesModule } from '../services/services.module';
import { McpController } from './mcp.controller';
import { McpActionsService } from './mcp-actions.service';
import { McpCustomerService } from './mcp-customer.service';
import { McpMarketplaceService } from './mcp-marketplace.service';
import { McpUsageService } from './mcp-usage.service';
import { AdminAssistantsController } from './oauth/admin-assistants.controller';
import { AssistantsController } from './oauth/assistants.controller';
import { OAuthController, WellKnownController } from './oauth/oauth.controller';
import { OAuthService } from './oauth/oauth.service';

/** Lets AI assistants outside our app search the marketplace, and book for a customer if that customer agrees. See docs/ai/MCP.md. */
@Module({
  imports: [AvailabilityModule, BookingsModule, LocationsModule, ProvidersModule, QuotesModule, SearchModule, ServiceOfferingsModule, ServiceRequestsModule, ServicesModule],
  controllers: [McpController, OAuthController, WellKnownController, AssistantsController, AdminAssistantsController],
  providers: [McpMarketplaceService, McpCustomerService, McpActionsService, McpUsageService, OAuthService],
})
export class McpModule implements OnModuleInit {
  constructor(
    private tasks: ScheduledTasksService,
    private oauth: OAuthService,
  ) {}

  onModuleInit() {
    this.tasks.register('assistant-clean-up', { dailyAtUtc: '02:40' }, () => this.oauth.cleanUp());
  }
}
