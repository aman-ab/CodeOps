import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { validateEnv } from './config/env.validation';
import { UsersModule } from './users/users.module';
import { RolesGuard } from './common/guards/roles.guard';
import { buildLoggerParams } from './common/logging/logger.config';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TimeoutInterceptor } from './common/interceptors/timeout.interceptor';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { DebugModule } from './debug/debug.module';
import { DishesModule } from './dishes/dishes.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { RestaurantsModule } from './restaurants/restaurants.module';
import { SupportMessagesModule } from './support-messages/support-messages.module';
import { JobsModule } from './jobs/jobs.module';
import { JobsProcessor } from './jobs/jobs.processor';
import { MaintenanceModule } from './maintenance/maintenance.module';
import { NotificationsModule } from './notifications/notifications.module';
import { LoginRateLimitMiddleware } from './common/middleware/login-rate-limit.middleware';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    EventEmitterModule.forRoot(), // in-process events remain useful for local notifications
    ScheduleModule.forRoot(),
    JobsModule,
    // Structured JSON logs: level from LOG_LEVEL, redaction in one place, pretty only in development.
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => buildLoggerParams(config),
    }),
    UsersModule, AuthModule,
    RestaurantsModule, DishesModule, OrdersModule, PaymentsModule, DebugModule, SupportMessagesModule, MaintenanceModule, NotificationsModule,
  ],
  providers: [
    JobsProcessor,
    // The injectable global form. NEVER useGlobalGuards(new X()): the container
    // would not construct it, so nothing could be injected.
    // GUARDS run in this order: JwtAuthGuard sets req.user (401 if it cannot), then RolesGuard reads it (403).
    // Every route needs a token unless it says @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    // INTERCEPTORS: registered first = outermost. Logging wraps Timeout, so the
    // duration it logs includes the timeout machinery (what the client actually waited for).
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TimeoutInterceptor },
    // Day 60: the filter now needs a logger injected, so it is registered through the container.
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
  // Request ID first, so every request gets an ID.
  consumer.apply(RequestIdMiddleware).forRoutes('*');

  // Protect login from repeated attempts.
  consumer.apply(LoginRateLimitMiddleware).forRoutes('*');
}
}
