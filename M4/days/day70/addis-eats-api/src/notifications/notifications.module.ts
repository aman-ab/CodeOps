import { Module } from '@nestjs/common';
import { MailModule } from '../common/mail/mail.module';
import { UsersModule } from '../users/users.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { DishesModule } from '../dishes/dishes.module';
import { NotificationsService } from './notifications.service';
import { JobsModule } from '../jobs/jobs.module';

@Module({
  imports: [MailModule, UsersModule, RestaurantsModule, DishesModule, JobsModule],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
