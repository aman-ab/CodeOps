import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { OrderRequest } from '../guards/order-policy.guard';
import type { Order } from '../../orders/order.types';

// The guard already paid for the lookup and stashed the order on the request.
// @CurrentOrder() order: Order  ->  the handler does not load it a second time.
export const CurrentOrder = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Order | undefined =>
    ctx.switchToHttp().getRequest<OrderRequest>().order,
);
