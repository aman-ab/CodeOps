import {
  Body, Controller, Delete, Get, Header, HttpCode, HttpStatus,
  Param, ParseIntPipe, Patch, Post, Query, Res, UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { API_BASE } from '../common/api.constants';
import type { AuthUser } from '../common/auth/roles';
import { ApiAreaQuery, ApiAuthRequired, ApiError } from '../common/decorators/api-docs.decorator';
import { CurrentOrder } from '../common/decorators/current-order.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { OrderPolicyGuard } from '../common/guards/order-policy.guard';
import { setLocation } from '../common/location';
import type { Page } from '../common/page';
import { CheckPolicy } from '../common/policies/check-policy.decorator';
import { ParseAreaPipe } from '../common/pipes/parse-area.pipe';
import type { Area } from '../restaurants/restaurant.types';
import { CreateOrderDto } from './dto/create-order.dto';
import { FindOrdersQuery } from './dto/find-orders.query';
import { OrderDto, PagedOrderDto } from './dto/order.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import  type { Order } from './order.types';
import { OrdersService } from './orders.service';

// Layers, outermost first:  JwtAuthGuard (401)  ->  RolesGuard (403, from the token alone)
//   ->  OrderPolicyGuard (404/403, needs THIS order)  ->  pipes  ->  handler  ->  service (409, and the re-check).
@ApiTags('orders')
@ApiAuthRequired()
@UseGuards(OrderPolicyGuard) // acts only where @CheckPolicy() is present
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @ApiOperation({
    summary: 'List the orders you may see, filtered, sorted and paged',
    description:
      'A customer sees their own orders, a courier the orders assigned to them, staff every order. ' +
      '`total` counts only what you may see. Oldest first unless `sort` says otherwise (`?sort=-id` for newest).',
  })
  @ApiAreaQuery()
  @ApiOkResponse({ type: PagedOrderDto })
  @ApiError(400, 'A query value is invalid: unknown status, area or sort field, limit over 50, unknown field name')
  findAll(
    @Query() q: FindOrdersQuery,
    @Query('area', ParseAreaPipe) areas: Area[] | undefined,
    @CurrentUser() user: AuthUser,
  ): Page<Partial<Order>> {
    return this.orders.findAll(q, { viewer: user, areas });
  }

  @Get(':id')
  @CheckPolicy('read')
  @ApiOperation({
    summary: 'One order by id',
    description: 'Staff, the customer who placed it, and the courier it is assigned to may read it. For anyone else it answers 404, exactly as if it did not exist.',
  })
  @ApiOkResponse({ type: OrderDto })
  @ApiError(400, 'The id is not a whole number')
  @ApiError(404, 'No order with that id, OR it exists and you may not see it. The two are deliberately indistinguishable')
  findOne(
    @Param('id', ParseIntPipe) _id: number, // validated here; the guard already loaded the order
    @CurrentOrder() order: Order,
  ): Order {
    return order; // already loaded by the guard
  }

  @Post()
  @Roles('customer', 'staff')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Place an order',
    description:
      'The order belongs to the caller (taken from the token, never from the body). The server prices it from the dishes: never send a total. ' +
      'Checked in this order: the restaurant exists (404), it is open (409), every dish exists (404) and is on its menu (422). ' +
      'Only customers (and staff) may place orders.',
  })
  @ApiCreatedResponse({
    type: OrderDto,
    description: 'Created, status PENDING. The Location header holds the new order\'s address, /api/v1/orders/{id}.',
  })
  @ApiError(400, 'Validation failed: `message` lists every problem at once. A field the API does not know (such as totalSantim) is also a 400')
  @ApiError(403, 'Your token has no customer (or staff) role')
  @ApiError(404, 'The restaurant or one of the dishes does not exist')
  @ApiError(409, 'The restaurant is closed and is not taking orders')
  @ApiError(422, 'A dish is not on the menu of the restaurant being ordered from')
  async create(
    @Body() dto: CreateOrderDto,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Order> {
    const order = await this.orders.create(dto, user);
    setLocation(res, `${API_BASE}/orders/${order.id}`);
    return order;
  }

  @Patch(':id/status')
  @Roles('courier', 'staff')
  @CheckPolicy('updateStatus')
  @ApiOperation({
    summary: 'Move an order to its next status',
    description:
      'Couriers may move only the orders assigned to them, only forward: PREPARING to ON_THE_WAY (pick-up) and ON_THE_WAY to DELIVERED. ' +
      'Staff may make any legal move. Legal moves: PENDING to PREPARING or CANCELLED, PREPARING to ON_THE_WAY or CANCELLED, ON_THE_WAY to DELIVERED or CANCELLED (cancellation is staff-only).',
  })
  @ApiOkResponse({ type: OrderDto })
  @ApiError(400, 'The id is not a whole number, or `status` is missing or not a known status')
  @ApiError(403, 'Your role may not change statuses (customers, restaurants), the order is not in your hands any more, or you may not make THAT move (a courier cancelling)')
  @ApiError(404, 'No such order, or it is not assigned to you')
  @ApiError(409, 'That move is not a legal transition from the order\'s current status. Re-read the order; do not retry the same call')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStatusDto,
    @CurrentUser() user: AuthUser,
  ): Order {
    return this.orders.updateStatus(id, dto.status, user);
  }

  @Delete(':id')
  @Roles('customer', 'staff')
  @CheckPolicy('cancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Cancel (delete) an order',
    description:
      'A customer may cancel their own order while it is PENDING. Staff may cancel any order, and for staff it is idempotent (204 every time). ' +
      'For a customer, an order that is gone answers 404, like an order that is not theirs.',
  })
  @ApiNoContentResponse({ description: 'The order no longer exists. Empty body.' })
  @ApiError(400, 'The id is not a whole number')
  @ApiError(403, 'Your role may not cancel orders, or it is your order but the kitchen has already started (it is no longer PENDING)')
  @ApiError(404, 'No such order, or it is not yours')
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): void {
    this.orders.cancel(id, user);
  }
}
