import { Inject, Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Cron } from '@nestjs/schedule';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { NOTIFICATIONS_QUEUE, JOB_SWEEP_ORPHANS } from '../jobs/jobs.constants';
import { STORAGE } from '../common/storage/storage.constants';
import type { StorageService } from '../common/storage/storage.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { DishesService } from '../dishes/dishes.service';

@Injectable()
export class MaintenanceService {
  constructor(
    @InjectQueue(NOTIFICATIONS_QUEUE) private readonly queue: Queue,
    @Inject(STORAGE) private readonly storage: StorageService,
    private readonly restaurants: RestaurantsService,
    private readonly dishes: DishesService,
    @InjectPinoLogger(MaintenanceService.name) private readonly logger: PinoLogger,
  ) {}

  // Sunday at 03:00 Addis Ababa time. jobId prevents duplicate enqueue across API instances.
  @Cron('0 3 * * 0', { name: 'sweep-orphans', timeZone: 'Africa/Addis_Ababa' })
  async scheduleSweep(): Promise<void> {
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const jobId = `sweep-${date}`;
    await this.queue.add(JOB_SWEEP_ORPHANS, {}, { jobId });
    this.logger.info({ jobId }, 'weekly orphan sweep queued');
  }

  async enqueueSweepNow(): Promise<{ jobId: string }> {
    const jobId = `manual-sweep-${Date.now()}`;
    await this.queue.add(JOB_SWEEP_ORPHANS, {}, { jobId });
    return { jobId };
  }

  async sweepOrphans(): Promise<{ scanned: number; deleted: number }> {
    const [keys, restaurants, dishes] = await Promise.all([
      this.storage.listKeys(),
      Promise.resolve(this.restaurants.allForMaintenance()),
      Promise.resolve(this.dishes.allForMaintenance()),
    ]);
    const referenced = new Set<string>();
    for (const item of [...restaurants, ...dishes]) {
      if (item.imageKey) referenced.add(item.imageKey);
      if (item.thumbnailKey) referenced.add(item.thumbnailKey);
    }
    const orphans = keys.filter((key) => !referenced.has(key));
    for (const key of orphans) await this.storage.delete(key);
    this.logger.info({ scanned: keys.length, deleted: orphans.length }, 'orphan image sweep finished');
    return { scanned: keys.length, deleted: orphans.length };
  }
}
