import type { Order, OrderStatus } from './order.types';

export const ORDER_APP_EVENTS = {
  CREATED: 'order.created',
  STATUS_CHANGED: 'order.status.changed',
} as const;

export interface OrderStatusChangedEvent {
  orderId: number;
  from: OrderStatus;
  to: OrderStatus;
  customerId: number;
  courierId?: number;
}

export interface OrderCreatedEvent {
  orderId: number;
  restaurantId: number;
  at: string;
}

export function toOrderCreatedEvent(order: Order): OrderCreatedEvent {
  return {
    orderId: order.id,
    restaurantId: order.restaurantId,
    at: new Date().toISOString(),
  };
}
