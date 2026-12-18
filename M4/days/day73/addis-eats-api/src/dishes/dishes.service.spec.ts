import { jest } from '@jest/globals';
import { DishesService } from './dishes.service';
import type { Dish } from './dish.types';

describe('DishesService update events', () => {
  it('emits a small dish.updated payload after saving the dish', () => {
    const dish: Dish = {
      id: 3,
      restaurantId: 1,
      name: 'Tibs',
      priceSantim: 29000,
      available: true,
    };
    const repository = {
      all: jest.fn(() => [dish]),
      byId: jest.fn((id: number) => id === dish.id ? dish : undefined),
      save: jest.fn((updated: Dish) => updated),
    };
    const events = { emit: jest.fn() };
    const service = new DishesService(repository as never, events as never);

    const result = service.update(3, { priceSantim: 31000, available: false });

    expect(result.priceSantim).toBe(31000);
    expect(result.available).toBe(false);
    expect(events.emit).toHaveBeenCalledWith('dish.updated', {
      dishId: 3,
      restaurantId: 1,
      priceSantim: 31000,
      available: false,
    });
  });
});
