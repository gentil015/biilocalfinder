import { Module } from '@nestjs/common';
import { ServicesModule } from '../services/services.module';
import { CustomerAssistController } from './customer-assist.controller';
import { CustomerAssistService } from './customer-assist.service';
import { MockCustomerAssistProvider } from './providers/mock-customer-assist.provider';
import { CUSTOMER_ASSIST_PROVIDER } from './customer-assist.interface';
import { AiGatewayService } from '../ai/ai.gateway.service';
import { AiGatewayCustomerAssistProvider } from '../ai/ai-customer-assist.adapter';

@Module({
  imports: [ServicesModule],
  controllers: [CustomerAssistController],
  providers: [
    CustomerAssistService,
    {
      provide: CUSTOMER_ASSIST_PROVIDER,
      useFactory: (gateway: AiGatewayService) => {
        if (process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY) {
          return new AiGatewayCustomerAssistProvider(gateway);
        }
        return new MockCustomerAssistProvider();
      },
      inject: [AiGatewayService],
    },
  ],
})
export class CustomerAssistModule {}