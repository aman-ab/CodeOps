import { Module } from '@nestjs/common';
import { MailModule } from '../common/mail/mail.module';
import { UsersModule } from '../users/users.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { DishesModule } from '../dishes/dishes.module';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsListener } from './notifications.listener';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [MailModule, UsersModule, RestaurantsModule, DishesModule, JobsModule],
  providers: [NotificationsService, NotificationsListener],
  exports: [NotificationsService],
})
export class NotificationsModule {}
