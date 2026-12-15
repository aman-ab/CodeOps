import { Controller, DefaultValuePipe, Get, ParseIntPipe, Query } from '@nestjs/common';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('cpu-worker')
  cpuWorker(@Query('ms', new DefaultValuePipe(3000), ParseIntPipe) ms: number) {
    return this.reports.runCpuWorkInWorker(ms);
  }
}
