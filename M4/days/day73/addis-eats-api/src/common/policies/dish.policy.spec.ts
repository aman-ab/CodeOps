import type { AuthUser } from '../auth/roles';
import type { Dish } from '../../dishes/dish.types';
import { DishPolicy } from './dish.policy';

const policy = new DishPolicy();
const dishOnRestaurant1: Dish = { id: 1, restaurantId: 1, name: 'Doro Wat', priceSantim: 32000, available: true };
const dishOnRestaurant2: Dish = { id: 4, restaurantId: 2, name: 'Kitfo', priceSantim: 35000, available: true };

const meseret: AuthUser = { id: 5, email: 'meseret@yod.et', roles: ['restaurant'], restaurantId: 1 };
const almaz: AuthUser = { id: 2, email: 'almaz@example.et', roles: ['customer'] };
const staff: AuthUser = { id: 1, email: 'staff@addis-eats.et', roles: ['staff'] };

describe('DishPolicy', () => {
  it('lets a restaurant edit a dish on ITS OWN menu', () => {
    expect(policy.can(meseret, 'edit', dishOnRestaurant1)).toBe(true);
  });
  it('refuses a restaurant editing a dish on ANOTHER restaurant\'s menu', () => {
    expect(policy.can(meseret, 'edit', dishOnRestaurant2)).toBe(false);
  });
  it('refuses a restaurant user with no restaurantId (a role says restaurant, never which one)', () => {
    expect(policy.can({ ...meseret, restaurantId: undefined }, 'edit', dishOnRestaurant1)).toBe(false);
  });
  it('refuses a customer editing any dish', () => {
    expect(policy.can(almaz, 'edit', dishOnRestaurant1)).toBe(false);
  });
  it('lets staff edit any dish', () => {
    expect(policy.can(staff, 'edit', dishOnRestaurant2)).toBe(true);
  });
});
