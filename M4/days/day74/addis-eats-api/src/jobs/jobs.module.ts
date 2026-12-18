import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { NOTIFICATIONS_QUEUE } from './jobs.constants';

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: (() => {
          const redis = new URL(config.get<string>('REDIS_URL') ?? 'redis://127.0.0.1:6379');
          return {
            host: redis.hostname,
            port: Number(redis.port || 6379),
            maxRetriesPerRequest: null,
            ...(redis.username ? { username: decodeURIComponent(redis.username) } : {}),
            ...(redis.password ? { password: decodeURIComponent(redis.password) } : {}),
            ...(redis.protocol === 'rediss:' ? { tls: {} } : {}),
          };
        })(),
      }),
    }),
    BullModule.registerQueue({
      name: NOTIFICATIONS_QUEUE,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: 'exponential', delay: 2_000 },
        removeOnComplete: 1_000,
        removeOnFail: false,
      },
    }),
  ],
  exports: [BullModule],
})
export class JobsModule {}
