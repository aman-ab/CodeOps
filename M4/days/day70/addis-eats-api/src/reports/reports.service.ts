import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { Worker } from 'node:worker_threads';
import { join } from 'node:path';

@Injectable()
export class ReportsService {
  runCpuWorkInWorker(durationMs: number): Promise<{ durationMs: number; iterations: number }> {
    return new Promise<{ durationMs: number; iterations: number }>((resolve, reject) => {
      const worker = new Worker(join(__dirname, 'cpu.worker.js'), { workerData: { durationMs: Math.min(Math.max(durationMs, 1), 10_000) } });
      worker.once('message', (result: { durationMs: number; iterations: number }) => resolve(result));
      worker.once('error', reject);
      worker.once('exit', (code) => { if (code !== 0) reject(new Error(`CPU worker exited with code ${code}`)); });
    }).catch(() => { throw new InternalServerErrorException('CPU worker failed'); });
  }
}
