import { Module } from '@nestjs/common';
import { DishesModule } from '../dishes/dishes.module';
import { RestaurantsController } from './restaurants.controller';
import { InMemoryRestaurantRepository, RESTAURANT_REPOSITORY } from './restaurants.repository';
import { RestaurantsService } from './restaurants.service';
import { UploadModule } from '../common/upload/upload.module';
import { RestaurantUploadPolicyGuard } from '../common/upload/upload-policy.guard';

@Module({
  imports: [DishesModule, UploadModule],
  controllers: [RestaurantsController],
  providers: [
    RestaurantsService,
    RestaurantUploadPolicyGuard,
    // Module 5: change THIS line only
    { provide: RESTAURANT_REPOSITORY, useClass: InMemoryRestaurantRepository },
  ],
  exports: [RestaurantsService],
})
export class RestaurantsModule {}
