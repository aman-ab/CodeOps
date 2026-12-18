import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';

@Injectable()
export class EventLoopMonitorService implements OnModuleInit, OnModuleDestroy {
  private histogram?: ReturnType<typeof monitorEventLoopDelay>;
  private timer?: NodeJS.Timeout;
  constructor(@InjectPinoLogger(EventLoopMonitorService.name) private readonly logger: PinoLogger) {}

  onModuleInit(): void {
    this.histogram = monitorEventLoopDelay({ resolution: 20 });
    this.histogram.enable();
    this.timer = setInterval(() => {
      if (!this.histogram) return;
      this.logger.info({ loopMeanMs: Number((this.histogram.mean / 1e6).toFixed(1)), loopP99Ms: Number((this.histogram.percentile(99) / 1e6).toFixed(1)) }, 'event loop lag');
      this.histogram.reset();
    }, 10_000);
    this.timer.unref();
  }
  onModuleDestroy(): void { if (this.timer) clearInterval(this.timer); this.histogram?.disable(); }
}
