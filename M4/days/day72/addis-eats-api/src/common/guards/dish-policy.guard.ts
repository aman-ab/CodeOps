import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { DishNotFoundError, NotPermittedError } from '../domain-errors';
import { POLICY_KEY } from '../policies/check-policy.decorator';
import { DishAction, DishPolicy } from '../policies/dish.policy';
import { DishesService } from '../../dishes/dishes.service';

// The same idea for dishes. Different answer on purpose: the MENU IS PUBLIC, so a dish's existence is
// no secret. A restaurant editing another restaurant's dish can see it and may not touch it: 403, not 404.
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
    if (!this.policy.can(req.user, action, dish)) throw new NotPermittedError(action, 'dish');
    return true;
  }
}
