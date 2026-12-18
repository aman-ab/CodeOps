import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import { NOTIFICATIONS_QUEUE, JOB_ORDER_STATUS } from '../jobs/jobs.constants';
import { ORDER_APP_EVENTS, type OrderStatusChangedEvent } from '../orders/order-events';
import { requestContext } from '../common/request-context';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';

@Injectable()
export class NotificationsListener {
  constructor(
    @InjectQueue(NOTIFICATIONS_QUEUE) private readonly queue: Queue,
    @InjectPinoLogger(NotificationsListener.name) private readonly logger: PinoLogger,
  ) {}

  @OnEvent(ORDER_APP_EVENTS.STATUS_CHANGED, { async: true })
  async notify(event: OrderStatusChangedEvent): Promise<void> {
    const reqId = requestContext.requestId();
    await this.queue.add(
      JOB_ORDER_STATUS,
      { orderId: event.orderId, to: event.to, ...(reqId ? { reqId } : {}) },
      { jobId: `order-status:${event.orderId}:${event.to}` },
    );
    this.logger.info({ reqId, orderId: event.orderId, job: JOB_ORDER_STATUS, to: event.to }, 'job queued');
  }
}
