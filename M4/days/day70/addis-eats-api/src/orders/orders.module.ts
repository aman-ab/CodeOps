import { Module } from '@nestjs/common';
import { OrderPolicyGuard } from '../common/guards/order-policy.guard';
import { OrderPolicy } from '../common/policies/order.policy';
import { DishesModule } from '../dishes/dishes.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { OrdersController } from './orders.controller';
import { InMemoryOrderRepository, ORDER_REPOSITORY } from './orders.repository';
import { OrdersService } from './orders.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { RestaurantOrdersController } from './restaurant-orders.controller';
import { OrdersGateway } from './orders.gateway';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [RestaurantsModule, DishesModule, NotificationsModule, AuthModule], // both export their service
  controllers: [OrdersController, RestaurantOrdersController],
  providers: [
    OrdersService,
    OrdersGateway,
    OrderPolicy,       // Day 62: one function of (user, action, order)
    OrderPolicyGuard,  // and the one guard that asks it
    { provide: ORDER_REPOSITORY, useClass: InMemoryOrderRepository },
  ],
  exports: [OrdersService],
})
export class OrdersModule {}
