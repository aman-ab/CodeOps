import type { Order, OrderStatus } from './order.types';

export const ORDER_APP_EVENTS = {
  CREATED: 'order.created',
  STATUS_CHANGED: 'order.status.changed',
} as const;

export interface OrderStatusEvent {
  orderId: number;
  status: OrderStatus;
  at: string;
}

export interface OrderCreatedEvent {
  orderId: number;
  restaurantId: number;
  at: string;
}

export function toOrderStatusEvent(order: Order): OrderStatusEvent {
  return { orderId: order.id, status: order.status, at: new Date().toISOString() };
}

export function toOrderCreatedEvent(order: Order): OrderCreatedEvent {
  return { orderId: order.id, restaurantId: order.restaurantId, at: new Date().toISOString() };
}
