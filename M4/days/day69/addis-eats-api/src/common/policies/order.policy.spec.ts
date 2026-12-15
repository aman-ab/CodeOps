import type { AuthUser } from '../auth/roles';
import type { Order, OrderStatus } from '../../orders/order.types';
import { OrderAction, OrderPolicy } from './order.policy';

const policy = new OrderPolicy();

const almaz: AuthUser = { id: 2, email: 'almaz@example.et', roles: ['customer'] };
const dawit: AuthUser = { id: 3, email: 'dawit@example.et', roles: ['customer'] };
const abebe: AuthUser = { id: 4, email: 'abebe@addis-eats.et', roles: ['courier'] };
const meseret: AuthUser = { id: 5, email: 'meseret@yod.et', roles: ['restaurant'], restaurantId: 1 };
const staff: AuthUser = { id: 1, email: 'staff@addis-eats.et', roles: ['staff'] };

const make = (status: OrderStatus, over: Partial<Order> = {}): Order => ({
  id: 1, customer: 'Almaz Bekele', customerId: 2, courierId: 4, area: 'Bole', status,
  restaurantId: 1, lines: [], totalSantim: 24000, ...over,
});

describe('OrderPolicy: the six rules', () => {
  // ---- permissions (they fail loudly the moment they break)
  it('lets staff do anything to any order', () => {
    for (const action of ['read', 'cancel', 'updateStatus'] as OrderAction[]) {
      expect(policy.can(staff, action, make('DELIVERED'))).toBe(true);
    }
  });

  it('lets a customer read and cancel their own PENDING order', () => {
    expect(policy.can(almaz, 'read', make('PENDING'))).toBe(true);
    expect(policy.can(almaz, 'cancel', make('PENDING'))).toBe(true);
  });

  // ---- REFUSALS: the tests that catch a rewrite going wrong, and the ones nobody writes
  it('refuses a customer reading ANOTHER customer\'s order', () => {
    expect(policy.can(dawit, 'read', make('PENDING'))).toBe(false);
  });

  it('refuses the owner cancelling once the order is ON_THE_WAY', () => {
    expect(policy.can(almaz, 'cancel', make('ON_THE_WAY'))).toBe(false);
    expect(policy.can(almaz, 'cancel', make('PREPARING'))).toBe(false);
    expect(policy.can(almaz, 'cancel', make('DELIVERED'))).toBe(false);
  });

  it('refuses a stranger cancelling a PENDING order', () => {
    expect(policy.can(dawit, 'cancel', make('PENDING'))).toBe(false);
  });

  it('refuses a courier cancelling an order assigned to them', () => {
    expect(policy.can(abebe, 'cancel', make('PREPARING'))).toBe(false);
  });

  it('refuses a courier touching an order assigned to SOMEONE ELSE', () => {
    const notTheirs = make('ON_THE_WAY', { courierId: 99 });
    expect(policy.can(abebe, 'read', notTheirs)).toBe(false);
    expect(policy.can(abebe, 'updateStatus', notTheirs)).toBe(false);
  });

  it('refuses a courier acting on an order that is not in their hands (PENDING, DELIVERED, CANCELLED)', () => {
    for (const s of ['PENDING', 'DELIVERED', 'CANCELLED'] as OrderStatus[]) {
      expect(policy.can(abebe, 'updateStatus', make(s))).toBe(false);
    }
  });

  it('refuses a customer changing the status, even of their own order', () => {
    expect(policy.can(almaz, 'updateStatus', make('PREPARING'))).toBe(false);
  });

  it('refuses a restaurant owner everything about orders today (no rule grants it)', () => {
    for (const action of ['read', 'cancel', 'updateStatus'] as OrderAction[]) {
      expect(policy.can(meseret, action, make('PENDING'))).toBe(false);
    }
  });

  // ---- the target-aware question the guard cannot ask
  it('lets an assigned courier pick up (PREPARING to ON_THE_WAY) and deliver (ON_THE_WAY to DELIVERED)', () => {
    expect(policy.canMove(abebe, make('PREPARING'), 'ON_THE_WAY')).toBe(true);
    expect(policy.canMove(abebe, make('ON_THE_WAY'), 'DELIVERED')).toBe(true);
  });

  it('refuses a courier CANCELLING by status, which the state machine alone would allow', () => {
    expect(policy.canMove(abebe, make('PREPARING'), 'CANCELLED')).toBe(false);
    expect(policy.canMove(abebe, make('PREPARING'), 'DELIVERED')).toBe(false); // skipping a step
  });
});

describe('OrderPolicy: exhaustive table (4 roles x 3 actions x 5 statuses = 60 cases)', () => {
  const statuses: OrderStatus[] = ['PENDING', 'PREPARING', 'ON_THE_WAY', 'DELIVERED', 'CANCELLED'];
  // The rules, written a SECOND way, independently of the implementation.
  const expected = (who: string, action: OrderAction, status: OrderStatus): boolean => {
    if (who === 'staff') return true;
    if (who === 'almaz') return action === 'read' || (action === 'cancel' && status === 'PENDING');
    if (who === 'abebe') return action === 'read' || (action === 'updateStatus' && (status === 'PREPARING' || status === 'ON_THE_WAY'));
    return false; // meseret: no rule grants a restaurant anything on orders
  };
  const people: Array<[string, AuthUser]> = [['staff', staff], ['almaz', almaz], ['abebe', abebe], ['meseret', meseret]];

  for (const [name, user] of people) {
    for (const action of ['read', 'cancel', 'updateStatus'] as OrderAction[]) {
      for (const status of statuses) {
        it(`${name} ${action} a ${status} order -> ${expected(name, action, status)}`, () => {
          expect(policy.can(user, action, make(status))).toBe(expected(name, action, status));
        });
      }
    }
  }
});
