import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../common/auth/roles';
import { ApiAreaQuery, ApiAuthRequired, ApiError } from '../common/decorators/api-docs.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { Page } from '../common/page';
import { ParseAreaPipe } from '../common/pipes/parse-area.pipe';
import type { Area } from '../restaurants/restaurant.types';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { FindOrdersQuery } from './dto/find-orders.query';
import { PagedOrderDto } from './dto/order.dto';
import type { Order } from './order.types';
import { OrdersService } from './orders.service';

// Same URL as before: GET /api/v1/restaurants/:restaurantId/orders
// It lives here (not in RestaurantsController) so Orders -> Restaurants is a ONE-WAY dependency.
@ApiTags('orders')
@ApiAuthRequired() // protected by default
@Controller('restaurants/:restaurantId/orders')
export class RestaurantOrdersController {
  constructor(
    private readonly restaurants: RestaurantsService,
    private readonly orders: OrdersService,
  ) {}

  @Get()
  @ApiOperation({
    summary: "List one restaurant's orders that you may see, filtered, sorted and paged",
    description:
      'Same filters and the same visibility as `GET /orders` (a customer sees only their own, a courier only theirs, staff all). ' +
      'A restaurant with no orders you may see answers an empty page, not a 404.',
  })
  @ApiAreaQuery()
  @ApiOkResponse({ type: PagedOrderDto })
  @ApiError(400, 'The id or a query value is invalid')
  @ApiError(404, 'No restaurant with that id')
  findAll(
    @Param('restaurantId', ParseIntPipe) restaurantId: number,
    @Query() q: FindOrdersQuery,
    @Query('area', ParseAreaPipe) areas: Area[] | undefined,
    @CurrentUser() user: AuthUser,
  ): Page<Partial<Order>> {
    this.restaurants.findOne(restaurantId); // parent first: 404 (restaurants are public, so no secret here)
    return this.orders.findAll(q, { viewer: user, restaurantId, areas });
  }
}
