import { parentPort, workerData } from 'node:worker_threads';

const durationMs = Math.min(Math.max(Number(workerData.durationMs) || 1000, 1), 10_000);
const end = Date.now() + durationMs;
let iterations = 0;
while (Date.now() < end) iterations += Math.sqrt(iterations + 1);
parentPort?.postMessage({ durationMs, iterations });
