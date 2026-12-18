import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { DishNotFoundError, NotPermittedError } from '../domain-errors';
import { POLICY_KEY } from '../policies/check-policy.decorator';
import { DishAction, DishPolicy } from '../policies/dish.policy';
import { DishesService } from '../../dishes/dishes.service';

// Dish edits are restaurant-scoped. Day 73 conceals cross-restaurant ownership with the same 404 as a missing dish.
@Injectable()
export class DishPolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly dishes: DishesService,
    private readonly policy: DishPolicy,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const action = this.reflector.get<DishAction | undefined>(POLICY_KEY, ctx.getHandler());
    if (!action) return true;

    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!req.user) throw new NotPermittedError(action, 'dish'); // fail closed

    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) return true; // ParseIntPipe answers 400

    const dish = await this.dishes.tryFindOne(id);
    if (!dish) throw new DishNotFoundError(id);
    if (!this.policy.can(req.user, action, dish)) {
      // Day 73: conceal cross-restaurant dish ownership with the same 404 as a missing dish.
      throw new DishNotFoundError(id);
    }
    return true;
  }
}
