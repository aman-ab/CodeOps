import { jest } from '@jest/globals';
import { NotificationsListener } from './notifications.listener';
import { JOB_ORDER_STATUS } from '../jobs/jobs.constants';
import type { OrderStatusChangedEvent } from '../orders/order-events';

describe('NotificationsListener', () => {
  it('queues an order status notification with a deterministic job id', async () => {
    const queue = { add: jest.fn().mockResolvedValue(undefined) };
    const listener = new NotificationsListener(queue as never);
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
});
