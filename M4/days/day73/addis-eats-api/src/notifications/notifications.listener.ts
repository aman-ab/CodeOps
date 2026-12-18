import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import { NOTIFICATIONS_QUEUE, JOB_ORDER_STATUS } from '../jobs/jobs.constants';
import { ORDER_APP_EVENTS, type OrderStatusChangedEvent } from '../orders/order-events';

@Injectable()
export class NotificationsListener {
  constructor(
    @InjectQueue(NOTIFICATIONS_QUEUE) private readonly queue: Queue,
  ) {}

  @OnEvent(ORDER_APP_EVENTS.STATUS_CHANGED, { async: true })
  async notify(event: OrderStatusChangedEvent): Promise<void> {
    await this.queue.add(
      JOB_ORDER_STATUS,
      { orderId: event.orderId, to: event.to },
      { jobId: `order-status:${event.orderId}:${event.to}` },
    );
  }
}
