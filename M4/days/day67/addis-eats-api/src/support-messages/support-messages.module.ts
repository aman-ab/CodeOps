import { Module } from '@nestjs/common';
import { AiModule } from '../common/ai/ai.module';
import { SupportMessagesController } from './support-messages.controller';
import { SupportMessagesListener } from './support-messages.listener';
import { SupportMessagesService } from './support-messages.service';

@Module({
  imports: [AiModule],
  controllers: [SupportMessagesController],
  providers: [SupportMessagesService, SupportMessagesListener],
  exports: [SupportMessagesService],
})
export class SupportMessagesModule {}
