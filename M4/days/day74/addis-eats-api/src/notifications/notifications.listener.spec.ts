import { jest } from '@jest/globals';
import { NotificationsListener } from './notifications.listener';
import { JOB_ORDER_STATUS } from '../jobs/jobs.constants';
import type { OrderStatusChangedEvent } from '../orders/order-events';
import { requestContext } from '../common/request-context';

describe('NotificationsListener', () => {
  it('queues an order status notification with a deterministic job id', async () => {
    const queue = { add: jest.fn().mockResolvedValue(undefined) };
    const logger = { info: jest.fn() };
    const listener = new NotificationsListener(queue as never, logger as never);
    const event: OrderStatusChangedEvent = {
      orderId: 42,
      from: 'PREPARING',
      to: 'ON_THE_WAY',
      customerId: 7,
      courierId: 9,
    };

    await listener.notify(event);

    expect(queue.add).toHaveBeenCalledWith(
      JOB_ORDER_STATUS,
      { orderId: 42, to: 'ON_THE_WAY' },
      { jobId: 'order-status:42:ON_THE_WAY' },
    );
  });

  it('propagates the originating HTTP reqId into the queued job and log', async () => {
    const queue = { add: jest.fn().mockResolvedValue(undefined) };
    const logger = { info: jest.fn() };
    const listener = new NotificationsListener(queue as never, logger as never);
    const event: OrderStatusChangedEvent = {
      orderId: 43,
      from: 'PREPARING',
      to: 'ON_THE_WAY',
      customerId: 7,
    };

    await requestContext.run('day74-proof-43', () => listener.notify(event));

    expect(queue.add).toHaveBeenCalledWith(
      JOB_ORDER_STATUS,
      { orderId: 43, to: 'ON_THE_WAY', reqId: 'day74-proof-43' },
      { jobId: 'order-status:43:ON_THE_WAY' },
    );
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ reqId: 'day74-proof-43', orderId: 43 }),
      'job queued',
    );
  });
});
