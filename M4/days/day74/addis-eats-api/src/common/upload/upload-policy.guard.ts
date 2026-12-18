import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { DishNotFoundError, NotPermittedError, RestaurantNotFoundError } from '../domain-errors';
import { RestaurantsService } from '../../restaurants/restaurants.service';
import { DishesService } from '../../dishes/dishes.service';

@Injectable()
export class RestaurantUploadPolicyGuard implements CanActivate {
  constructor(private readonly restaurants: RestaurantsService) {}
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = req.user;
    if (!user) throw new NotPermittedError('upload', 'image');
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return true;
    const restaurant = this.restaurants.tryFindOne(id);
    if (!restaurant) throw new RestaurantNotFoundError(id);
    if (user.roles.includes('staff') || (user.roles.includes('restaurant') && user.restaurantId === id)) return true;
    throw new NotPermittedError('upload an image for', 'restaurant');
  }
}

@Injectable()
export class DishUploadPolicyGuard implements CanActivate {
  constructor(private readonly dishes: DishesService) {}
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = req.user;
    if (!user) throw new NotPermittedError('upload', 'image');
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return true;
    const dish = this.dishes.tryFindOneSync(id);
    if (!dish) throw new DishNotFoundError(id);
    if (user.roles.includes('staff') || (user.roles.includes('restaurant') && user.restaurantId === dish.restaurantId)) return true;
    throw new NotPermittedError('upload an image for', 'dish');
  }
}
