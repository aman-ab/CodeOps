import { ORDER_STATUSES, type OrderStatus } from './order.types';
import { TRANSITIONS } from './orders.service';

describe('Order status transition table', () => {
  const allowed = new Set<string>([
    'PENDING->PREPARING',
    'PENDING->CANCELLED',
    'PREPARING->ON_THE_WAY',
    'PREPARING->CANCELLED',
    'ON_THE_WAY->DELIVERED',
    'ON_THE_WAY->CANCELLED',
  ]);

  it('defines exactly six allowed transitions', () => {
    const actual = ORDER_STATUSES.flatMap((from) =>
      TRANSITIONS[from].map((to) => `${from}->${to}`),
    );
    expect(actual).toHaveLength(6);
    expect(new Set(actual)).toEqual(allowed);
  });

  // Every possible pair is checked: 5 starting statuses x 5 target statuses = 25.
  for (const from of ORDER_STATUSES) {
    for (const to of ORDER_STATUSES) {
      const expected = allowed.has(`${from}->${to}`);
      it(`${from} -> ${to} is ${expected ? 'allowed' : 'rejected'}`, () => {
        expect(TRANSITIONS[from as OrderStatus].includes(to)).toBe(expected);
      });
    }
  }
});
