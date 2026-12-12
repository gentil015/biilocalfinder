import { Module } from '@nestjs/common';
import { ServicesModule } from '../services/services.module';
import { CategoriesModule } from '../categories/categories.module';
import { BookingAssistController } from './booking-assist.controller';
import { BookingAssistService } from './booking-assist.service';
import { MockBookingAssistProvider } from './providers/mock-booking-assist.provider';
import { BOOKING_ASSIST_PROVIDER } from './booking-assist.interface';
import { AiGatewayService } from '../ai/ai.gateway.service';
import { AiGatewayBookingAssistProvider } from '../ai/ai-booking-assist.adapter';

@Module({
  imports: [ServicesModule, CategoriesModule],
  controllers: [BookingAssistController],
  providers: [
    BookingAssistService,
    {
      provide: BOOKING_ASSIST_PROVIDER,
      useFactory: (gateway: AiGatewayService) => {
        if (process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY) {
          return new AiGatewayBookingAssistProvider(gateway);
        }
        return new MockBookingAssistProvider();
      },
      inject: [AiGatewayService],
    },
  ],
})
export class BookingAssistModule {}
