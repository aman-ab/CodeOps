import { SetMetadata } from '@nestjs/common';
import type { DishAction } from './dish.policy';
import type { OrderAction } from './order.policy';

export const POLICY_KEY = 'policyAction';

// Day 59's metadata pattern, one more time: the decorator only attaches the action.
// @CheckPolicy("cancel") on a method is the whole configuration of the guard.
export const CheckPolicy = (action: OrderAction) => SetMetadata(POLICY_KEY, action);
export const CheckDishPolicy = (action: DishAction) => SetMetadata(POLICY_KEY, action);
