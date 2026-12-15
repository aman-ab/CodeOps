import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SUPPORT_MESSAGE_CREATED } from './support-message.types';
import { SupportMessagesService } from './support-messages.service';

@Injectable()
export class SupportMessagesListener {
  constructor(private readonly supportMessages: SupportMessagesService) {}

  @OnEvent(SUPPORT_MESSAGE_CREATED, { async: true })
  async handleCreated(id: string): Promise<void> {
    await this.supportMessages.classify(id);
  }
}
