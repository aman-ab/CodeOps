import { Module } from '@nestjs/common';
import { DebugController } from './debug.controller';
import { SlowService } from './slow.service';
import { EventLoopMonitorService } from './event-loop-monitor.service';
import { MaintenanceModule } from '../maintenance/maintenance.module';

@Module({ imports: [MaintenanceModule], controllers: [DebugController], providers: [SlowService, EventLoopMonitorService] })
export class DebugModule {}
