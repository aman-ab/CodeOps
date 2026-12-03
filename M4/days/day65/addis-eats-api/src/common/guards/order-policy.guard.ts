import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { NotPermittedError, OrderNotFoundError } from '../domain-errors';
import { POLICY_KEY } from '../policies/check-policy.decorator';
import { OrderAction, OrderPolicy } from '../policies/order.policy';
import type { Order } from '../../orders/order.types';
import { OrdersService } from '../../orders/orders.service';

export interface OrderRequest extends AuthenticatedRequest {
  order?: Order;
}

// ONE guard for every order rule. It runs after JwtAuthGuard and RolesGuard (global guards first),
// so req.user is real and the role is already right: this answers "THIS order?".
@Injectable()
export class OrderPolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly orders: OrdersService,
    private readonly policy: OrderPolicy,
    @InjectPinoLogger(OrderPolicyGuard.name) private readonly logger: PinoLogger,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const action = this.reflector.get<OrderAction | undefined>(POLICY_KEY, ctx.getHandler());
    if (!action) return true; // no @CheckPolicy: nothing to decide here

    const req = ctx.switchToHttp().getRequest<OrderRequest>();
    const user = req.user;
    if (!user) throw new OrderNotFoundError(0); // fail CLOSED: JwtAuthGuard should have set it

    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) return true; // ParseIntPipe answers 400; no order to protect yet

    const order = await this.orders.tryFindOne(id);

    if (!order) {
      // Staff cancelling something already gone: still 204 (Day 57's idempotent DELETE). Staff may know
      // what exists, so nothing leaks. Everyone else gets the 404 below.
      if (action === 'cancel' && user.roles.includes('staff')) return true;
      throw new OrderNotFoundError(id);
    }

    // 1 - may they even SEE it? If not, answer exactly as if it did not exist (404): same status,
    //     same message as a genuinely missing order, so 4821 and 4822 cannot be told apart.
    if (!this.policy.can(user, 'read', order)) {
      // The caller learns nothing; WE learn everything.
      this.logger.warn({ userId: user.id, orderId: id, action, answered: 404 }, 'access to an order the caller may not see');
      throw new OrderNotFoundError(id);
    }

    // 2 - they can see it, but may they do THIS to it? Now telling the truth leaks nothing: 403.
    if (action !== 'read' && !this.policy.can(user, action, order)) {
      this.logger.warn({ userId: user.id, orderId: id, action, answered: 403 }, 'action refused on a visible order');
      throw new NotPermittedError(action === 'updateStatus' ? 'change the status of' : action, 'order');
    }

    req.order = order; // already loaded: do not load it twice
    return true;
  }
}
