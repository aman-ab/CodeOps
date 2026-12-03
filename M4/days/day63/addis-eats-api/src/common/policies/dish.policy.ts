import { Injectable } from '@nestjs/common';
import { AuthUser } from '../auth/roles';
import type { Dish } from '../../dishes/dish.types';

export type DishAction = 'edit';

@Injectable()
export class DishPolicy {
  // What it needs beyond req.user: THE DISH, because only the dish knows which menu it is on.
  // (And req.user must carry restaurantId: a role says "restaurant", never WHICH one.)
  can(user: AuthUser, action: DishAction, dish: Dish): boolean {
    if (user.roles.includes('staff')) return true;

    switch (action) {
      case 'edit':
        return (
          user.roles.includes('restaurant') &&
          user.restaurantId !== undefined &&
          dish.restaurantId === user.restaurantId
        );

      default: {
        const unreachable: never = action;
        return unreachable;
      }
    }
  }
}
