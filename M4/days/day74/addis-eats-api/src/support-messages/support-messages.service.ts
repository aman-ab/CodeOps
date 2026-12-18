import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { AI_SERVICE, AI_MAX_TOKENS, TRIAGE_PROMPT } from '../common/ai/ai.constants';
import type { AiService, SupportCategory } from '../common/ai/ai.types';
import { TriageResultDto } from './dto/triage-result.dto';
import { SUPPORT_MESSAGE_CREATED, SupportMessageRecord } from './support-message.types';

const FALLBACK: TriageResultDto = { category: 'OTHER', urgency: 'LOW' };
const ALLOWED_CATEGORIES: SupportCategory[] = ['DELIVERY_FAILURE', 'FOOD_QUALITY', 'PAYMENT', 'ACCOUNT', 'OTHER'];

@Injectable()
export class SupportMessagesService {
  private readonly records = new Map<string, SupportMessageRecord>();

  constructor(
    @Inject(AI_SERVICE) private readonly ai: AiService,
    @Inject(TRIAGE_PROMPT) private readonly prompt: string,
    private readonly events: EventEmitter2,
    @InjectPinoLogger(SupportMessagesService.name) private readonly logger: PinoLogger,
  ) {}

  async create(message: string): Promise<SupportMessageRecord> {
    const record: SupportMessageRecord = {
      id: randomUUID(),
      message,
      status: 'PENDING',
      classification: FALLBACK,
      createdAt: new Date().toISOString(),
    };
    this.records.set(record.id, record);
    // Emit after storing: the HTTP response does not wait for the provider.
    await this.events.emitAsync(SUPPORT_MESSAGE_CREATED, record.id);
    return record;
  }

  findOne(id: string): SupportMessageRecord | undefined {
    const record = this.records.get(id);
    return record ? { ...record } : undefined;
  }

  findAll(): SupportMessageRecord[] {
    return [...this.records.values()].map((record) => ({ ...record }));
  }

  async classify(id: string, queuedMessage?: string): Promise<void> {
    const record = this.records.get(id);
    const message = record?.message ?? queuedMessage;
    if (!message) return;

    // Deliberately send only the complaint. Customer name, phone and address are never accepted/stored here.
    try {
      const result = await this.ai.complete({
        system: this.prompt,
        user: message,
        maxTokens: AI_MAX_TOKENS,
        temperature: 0,
      });

      let parsed: unknown;
      try {
        parsed = JSON.parse(result.text);
      } catch {
        if (record) this.applyFallback(record);
        this.logMetrics(result.latencyMs, result.promptTokens, result.completionTokens, 'invalid_json');
        return;
      }

      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        if (record) this.applyFallback(record);
        this.logMetrics(result.latencyMs, result.promptTokens, result.completionTokens, 'invalid_shape');
        return;
      }
      const dto = plainToInstance(TriageResultDto, parsed);
      const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
      if (errors.length || !ALLOWED_CATEGORIES.includes(dto.category)) {
        if (record) this.applyFallback(record);
        this.logMetrics(result.latencyMs, result.promptTokens, result.completionTokens, 'invalid_values');
        return;
      }

      if (record) { record.classification = dto; record.status = 'CLASSIFIED'; }
      this.logMetrics(result.latencyMs, result.promptTokens, result.completionTokens, 'classified');
    } catch (error) {
      this.logger.warn({ supportMessageId: id, reason: error instanceof Error ? error.name : 'unknown' }, 'AI triage provider failed; queue will retry');
      throw error;
    }
  }

  markFailed(id: string): void {
    const record = this.records.get(id);
    if (record) this.applyFallback(record);
  }

  private applyFallback(record: SupportMessageRecord): void {
    record.classification = { category: 'OTHER', urgency: 'LOW' };
    record.status = 'FALLBACK';
  }

  private logMetrics(latencyMs: number, promptTokens: number, completionTokens: number, outcome: string): void {
    // Never log the customer's message or the model completion.
    this.logger.info({ latencyMs, promptTokens, completionTokens, outcome }, 'AI triage metrics');
  }
}
