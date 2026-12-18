import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import {
  NOTIFICATIONS_QUEUE,
  JOB_ORDER_CONFIRMED,
  JOB_ORDER_STATUS,
  JOB_SUPPORT_TRIAGE,
  JOB_SWEEP_ORPHANS,
} from './jobs.constants';
import { NotificationsService } from '../notifications/notifications.service';
import { SupportMessagesService } from '../support-messages/support-messages.service';
import { MaintenanceService } from '../maintenance/maintenance.service';
import { OrdersService } from '../orders/orders.service';
import { ORDER_STATUSES, type OrderStatus } from '../orders/order.types';

@Processor(NOTIFICATIONS_QUEUE)
export class JobsProcessor extends WorkerHost {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly support: SupportMessagesService,
    private readonly maintenance: MaintenanceService,
    private readonly orders: OrdersService,
    @InjectPinoLogger(JobsProcessor.name) private readonly logger: PinoLogger,
  ) { super(); }

  async process(job: Job): Promise<void> {
    switch (job.name) {
      case JOB_ORDER_CONFIRMED:
        await this.notifications.sendQueuedConfirmation(
          this.orders.findOne(Number(job.data.orderId)),
          String(job.data.idempotencyKey),
        );
        return;
      case JOB_ORDER_STATUS: {
        const status = String(job.data.to);
        if (!ORDER_STATUSES.includes(status as OrderStatus)) {
          throw new Error(`Invalid order status in job: ${status}`);
        }
        // Load the order at processing time; events/jobs carry IDs and transition data, not whole records.
        const order = this.orders.findOne(Number(job.data.orderId));
        await this.notifications.sendOrderStatusChanged(order, status as OrderStatus);
        return;
      }
      case JOB_SUPPORT_TRIAGE:
        await this.support.classify(String(job.data.id), String(job.data.message));
        return;
      case JOB_SWEEP_ORPHANS:
        await this.maintenance.sweepOrphans();
        return;
      default:
        throw new Error(`Unknown job: ${job.name}`);
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job): void {
    this.logger.info({ reqId: job.data?.reqId, job: job.name, jobId: job.id, durationMs: job.finishedOn && job.processedOn ? job.finishedOn - job.processedOn : undefined, attempts: job.attemptsMade }, 'background job completed');
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    this.logger.error({ reqId: job?.data?.reqId, job: job?.name, jobId: job?.id, attempts: job?.attemptsMade, errorName: error.name }, 'background job failed');
    if (job?.name === JOB_SUPPORT_TRIAGE && job.attemptsMade >= Number(job.opts.attempts ?? 1)) {
      this.support.markFailed(String(job.data.id));
    }
  }
}
