import { NotificationsService } from './notifications.service';
import type { Order } from '../orders/order.types';
import { jest } from '@jest/globals';

describe('NotificationsService order confirmation', () => {
  const order: Order = {
    id: 901,
    customer: 'Almaz Bekele',
    customerId: 2,
    area: 'Bole',
    status: 'PENDING',
    restaurantId: 1,
    lines: [{ dishId: 1, quantity: 2 }],
    totalSantim: 64000,
  };

  function createService(send: jest.Mock) {
    const mailer = { send };
    const users = { findById: jest.fn().mockResolvedValue({ id: 2, email: 'almaz@example.et' }) };
    const restaurants = { findOne: jest.fn().mockReturnValue({ id: 1, name: 'Yod Abyssinia' }) };
    const dishes = { findByIds: jest.fn().mockReturnValue([{ id: 1, name: 'Doro Wat', priceSantim: 32000 }]) };
    const config = { get: jest.fn().mockReturnValue('http://localhost:3000') };
    const logger = { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn(), verbose: jest.fn() };
    const redis = { get: jest.fn().mockResolvedValue(null), set: jest.fn().mockResolvedValue('OK') };
    const queue = { client: Promise.resolve(redis), add: jest.fn().mockResolvedValue(undefined) };
    return new NotificationsService(
      mailer as never,
      users as never,
      restaurants as never,
      dishes as never,
      config as never,
      logger as never,
      queue as never,
    );
  }

  it('sends only once for the same order, including concurrent calls', async () => {
    const send = jest.fn().mockResolvedValue(undefined);
    const service = createService(send);

    await Promise.all([
      service.sendQueuedConfirmation(order, 'order-confirmed:901'),
      service.sendQueuedConfirmation(order, 'order-confirmed:901'),
    ]);
    await service.sendQueuedConfirmation(order, 'order-confirmed:901');

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].idempotencyKey).toBe('order-confirmed:901');
    expect(send.mock.calls[0][0].to).toBe('almaz@example.et');
    expect(send.mock.calls[0][0].subject).toContain('Yod Abyssinia');
    expect(send.mock.calls[0][0].subject).toContain('640.00 ETB');
    expect(send.mock.calls[0][0].text).toContain('Doro Wat');
  });


  it('sends an order-status email to the customer using the current order data', async () => {
    const send = jest.fn().mockResolvedValue(undefined);
    const service = createService(send);

    await service.sendOrderStatusChanged(order, 'ON_THE_WAY');

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].to).toBe('almaz@example.et');
    expect(send.mock.calls[0][0].subject).toContain('ON THE WAY');
    expect(send.mock.calls[0][0].text).toContain('Yod Abyssinia');
    expect(send.mock.calls[0][0].idempotencyKey).toBe('order-status:901:ON_THE_WAY');
  });

  it('does not reject when the mail provider fails', async () => {
    const send = jest.fn().mockRejectedValue(new Error('provider unavailable'));
    const service = createService(send);

    await expect(service.sendQueuedConfirmation(order, 'order-confirmed:901')).resolves.toBeUndefined();
    expect(send).toHaveBeenCalledTimes(1);
  });
});
