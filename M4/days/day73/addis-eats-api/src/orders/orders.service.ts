import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { AuthUser } from '../common/auth/roles';
import {
  DishNotFoundError, DishNotOnMenuError, InvalidTransitionError, NotPermittedError,
  OrderNotFoundError, RestaurantClosedError,
} from '../common/domain-errors';
import { pickFields } from '../common/fields';
import { Page, paginate } from '../common/page';
import { OrderPolicy } from '../common/policies/order.policy';
import { parseSort, sortRows } from '../common/sort';
import { DishesService } from '../dishes/dishes.service';
import  type { Area } from '../restaurants/restaurant.types';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { ORDER_APP_EVENTS } from './order-events';
import { CreateOrderDto } from './dto/create-order.dto';
import { FindOrdersQuery, ORDER_SORT_FIELDS } from './dto/find-orders.query';
import { Order, OrderLine,  type OrderStatus } from './order.types';
import { ORDER_REPOSITORY, type OrderRepository } from './orders.repository';

export interface OrderScope {
  viewer: AuthUser;           // Day 62: WHO is asking. A collection shows only what they may read.
  restaurantId?: number;      // from the path: /restaurants/:id/orders
  areas?: readonly Area[];    // from ?area=, normalised by ParseAreaPipe
}

// The complete status state machine. Keep this table as the single source of truth.
// Staff may perform any listed transition; courier policy remains narrower.
export const TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  PENDING: ['PREPARING', 'CANCELLED'],
  PREPARING: ['ON_THE_WAY', 'CANCELLED'],
  ON_THE_WAY: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

@Injectable()
export class OrdersService {
  constructor(
    @Inject(ORDER_REPOSITORY) private readonly repo: OrderRepository,
    private readonly restaurants: RestaurantsService,
    private readonly dishes: DishesService,
    private readonly policy: OrderPolicy,
    @InjectPinoLogger(OrdersService.name) private readonly logger: PinoLogger,
    private readonly events: EventEmitter2,
  ) {}

  // THE COLLECTION (Day 62's criterion 3). A guard protects /orders/:id and can do nothing for a LIST:
  // it has no single order to look at. So the list filters itself, with the SAME policy.can('read')
  // the member route uses, so the two can never drift apart. Filter BEFORE paging: `total` must not
  // count (and so reveal) orders the caller cannot see.
  findAll(q: FindOrdersQuery, scope: OrderScope): Page<Partial<Order>> {
    let rows = this.repo.all().filter((o) => this.policy.can(scope.viewer, 'read', o));

    // 1 - filter
    const { restaurantId, areas } = scope;
    if (restaurantId !== undefined) rows = rows.filter((o) => o.restaurantId === restaurantId);
    const statuses = q.status;
    if (statuses?.length) rows = rows.filter((o) => statuses.includes(o.status));
    if (areas?.length) rows = rows.filter((o) => areas.includes(o.area));

    // 2 - sort
    rows = sortRows(rows, parseSort<(typeof ORDER_SORT_FIELDS)[number]>(q.sort));

    // 3 - page
    const page = paginate(rows, q.limit, q.offset);

    // 4 - shrink if ?fields= was given
    const fields = q.fields;
    if (!fields?.length) return page;
    return { ...page, items: page.items.map((o) => pickFields(o, fields)) };
  }

  findOne(id: number): Order {
    const hit = this.repo.byId(id);
    if (!hit) throw new OrderNotFoundError(id);
    return hit;
  }

  // For the policy guard: "does it exist?" must not throw, because the guard decides which 404 to give.
  async tryFindOne(id: number): Promise<Order | undefined> {
    return this.repo.byId(id);
  }

  // GUARD CLAUSES, in a fixed order: existence, state, relationship, work (Day 58).
  // The order belongs to whoever PLACED it: owner comes from the token, never from the body.
  async create(dto: CreateOrderDto, owner: AuthUser): Promise<Order> {
    // 1 - existence first: cheapest, and a 404 outranks everything
    const restaurant = this.restaurants.findOne(dto.restaurantId);
    const dishes = this.dishes.findByIds(dto.lines.map((l) => l.dishId));

    // 2 - state of the things we found
    if (!restaurant.isOpen) throw new RestaurantClosedError(restaurant.id);       // 409

    // 3 - relationships between them
    if (dishes.some((d) => d.restaurantId !== restaurant.id)) {
      throw new DishNotOnMenuError(restaurant.id);                                 // 422
    }

    // 4 - only now compute and write. Priced on the server, from the dishes.
    const dishById = new Map(dishes.map((dish) => [dish.id, dish]));
    const lines: OrderLine[] = dto.lines.map((line) => {
      const dish = dishById.get(line.dishId);
      if (!dish) throw new DishNotFoundError(line.dishId);
      return {
        dishId: line.dishId,
        quantity: line.quantity,
        unitPriceSantim: dish.priceSantim,
      };
    });
    const totalSantim = this.priceOrder(lines) + (dto.tipSantim ?? 0);

    const id = Math.max(0, ...this.repo.all().map((o) => o.id)) + 1; // naive: Module 5 fixes
    const order = this.repo.save({
      id,
      customer: dto.customer,
      customerId: owner.id,
      area: dto.area,
      restaurantId: restaurant.id,
      lines,
      tipSantim: dto.tipSantim,
      phone: dto.phone,
      totalSantim,
      status: 'PENDING',
    });

    this.logger.info(
      { orderId: order.id, customerId: owner.id, restaurantId: order.restaurantId, area: order.area, totalSantim, lineCount: lines.length },
      'order created',
    );

    // Publish a domain fact. Email and kitchen sockets listen independently; this service knows neither.
    await this.events.emitAsync(ORDER_APP_EVENTS.CREATED, order);
    return order;
  }

  // Checked in this order: it exists (404), THIS caller may do THIS (403), the move is legal (409).
  // The guard already asked the first two without the target; this is the load-bearing re-check that
  // also holds for a job or a gateway that never went through a guard (Day 62: defence in depth).

  updateStatus(id: number, next: OrderStatus, actor: AuthUser): Order {
    const order = this.findOne(id);

    if (!this.policy.canMove(actor, order, next)) {
      throw new NotPermittedError('move', 'order to that status');
    }

    if (!TRANSITIONS[order.status].includes(next)) {
      throw new InvalidTransitionError(order.status, next);
    }

    const saved = this.repo.save({ ...order, status: next });

    this.logger.info(
      { orderId: id, from: order.status, to: next, actorId: actor.id },
      'order status changed',
    );

    // Publish a small domain event. The gateway and notification listener consume it independently.
    this.events.emit(ORDER_APP_EVENTS.STATUS_CHANGED, {
      orderId: saved.id,
      from: order.status,
      to: next,
      customerId: saved.customerId,
      courierId: saved.courierId,
    });

    return saved;
  }

  // IDEMPOTENT for staff (Day 57): a second delete is a no-op. Anyone else never reaches a missing
  // order here: the guard answers 404, because "already gone" and "not yours" must look the same.
  cancel(id: number, actor: AuthUser): void {
    const order = this.repo.byId(id);
    if (!order) return;
    if (!this.policy.can(actor, 'cancel', order)) throw new NotPermittedError('cancel', 'order');

    const removed = this.repo.remove(id);
    this.logger.info({ orderId: id, removed, actorId: actor.id }, 'order cancelled');
  }

  private priceOrder(lines: readonly OrderLine[]): number {
    return lines.reduce(
      (total, line) => total + line.unitPriceSantim * line.quantity,
      0,
    );
  }
}
