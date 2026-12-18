import { Module } from '@nestjs/common';
import { JobsModule } from '../jobs/jobs.module';
import { UploadModule } from '../common/upload/upload.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { DishesModule } from '../dishes/dishes.module';
import { MaintenanceService } from './maintenance.service';

@Module({ imports: [JobsModule, UploadModule, RestaurantsModule, DishesModule], providers: [MaintenanceService], exports: [MaintenanceService] })
export class MaintenanceModule {}
