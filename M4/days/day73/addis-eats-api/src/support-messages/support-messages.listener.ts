import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import { NOTIFICATIONS_QUEUE, JOB_SUPPORT_TRIAGE } from '../jobs/jobs.constants';
import { SUPPORT_MESSAGE_CREATED } from './support-message.types';
import { SupportMessagesService } from './support-messages.service';

@Injectable()
export class SupportMessagesListener {
  constructor(
    private readonly supportMessages: SupportMessagesService,
    @InjectQueue(NOTIFICATIONS_QUEUE) private readonly queue: Queue,
  ) {}

  @OnEvent(SUPPORT_MESSAGE_CREATED, { async: true })
  async handleCreated(id: string): Promise<void> {
    const record = this.supportMessages.findOne(id);
    if (!record) return;
    await this.queue.add(
      JOB_SUPPORT_TRIAGE,
      { id: record.id, message: record.message },
      { jobId: `support-triage-${record.id}` },
    );
  }
}
