import { Injectable } from '@nestjs/common';
import { AuthUser } from '../auth/roles';
import type { Order, OrderStatus } from '../../orders/order.types';

// A policy answers ONE question: "may this user do this action to this order?"
// Role + ownership + state in a single readable function. It returns a boolean and throws nothing:
// the caller (a guard, a service, a gateway, a spec) decides what a "no" looks like.
export type OrderAction = 'read' | 'cancel' | 'updateStatus';

// A courier acts on an order only while it is in their hands.
const COURIER_ACTS_ON: readonly OrderStatus[] = ['PREPARING', 'ON_THE_WAY'];

@Injectable()
export class OrderPolicy {
  can(user: AuthUser, action: OrderAction, order: Order): boolean {
    // staff bypass: written ONCE, here. (The state machine of Day 58 still applies to them: a 409.)
    if (user.roles.includes('staff')) return true;

    switch (action) {
      case 'read':
        // the customer who owns it, or the courier it is assigned to
        return order.customerId === user.id || order.courierId === user.id;

      case 'cancel':
        // only the owner, and only while the kitchen has not started
        return order.customerId === user.id && order.status === 'PENDING';

      case 'updateStatus':
        return (
          user.roles.includes('courier') &&
          order.courierId === user.id &&
          COURIER_ACTS_ON.includes(order.status)
        );

      default: {
        // THE NEVER DEFAULT: add 'refund' to OrderAction and this line stops compiling until somebody
        // decides who may refund. Without it a new action silently falls through to false (or worse, true).
        const unreachable: never = action;
        return unreachable;
      }
    }
  }

  // The guard cannot see the request BODY (it runs before pipes), so it cannot know where the caller
  // wants to MOVE the order. This second question is asked by the service, which has the target.
  // Without it a courier could "cancel" by sending { status: "CANCELLED" }, a transition Day 58 allows.
  canMove(user: AuthUser, order: Order, target: OrderStatus): boolean {
    if (user.roles.includes('staff')) return true; // only the transition table (409) limits staff
    if (!user.roles.includes('courier') || order.courierId !== user.id) return false;
    return (
      (order.status === 'PREPARING' && target === 'ON_THE_WAY') || // picks it up
      (order.status === 'ON_THE_WAY' && target === 'DELIVERED')    // hands it over
    );
  }
}
