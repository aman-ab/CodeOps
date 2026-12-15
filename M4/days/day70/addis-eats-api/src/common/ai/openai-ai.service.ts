import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AI_TIMEOUT_MS } from './ai.constants';
import { AiService, CompletionInput, CompletionResult } from './ai.types';

@Injectable()
export class OpenAiService implements AiService {
  constructor(private readonly config: ConfigService) {}

  async complete(input: CompletionInput): Promise<CompletionResult> {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    if (!apiKey) throw new ServiceUnavailableException('AI provider is not configured');

    const baseUrl = (this.config.get<string>('AI_BASE_URL') ?? 'https://api.openai.com/v1').replace(/\/$/, '');
    const model = this.config.get<string>('AI_MODEL') ?? 'gpt-4o-mini';
    const started = Date.now();
    let response: Response | undefined;

    // Initial request plus at most two retries, and only for rate limits/server errors.
    for (let attempt = 0; attempt < 3; attempt++) {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: input.system },
            { role: 'user', content: input.user },
          ],
          temperature: input.temperature,
          max_tokens: input.maxTokens,
          response_format: { type: 'json_object' },
        }),
        signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      });

      if (response.ok) break;
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === 2) {
        // Do not expose provider response bodies, which can contain sensitive details.
        throw new ServiceUnavailableException(`AI provider request failed (${response.status})`);
      }
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }

    if (!response?.ok) throw new ServiceUnavailableException('AI provider unavailable');
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== 'string') throw new ServiceUnavailableException('AI provider returned no content');

    return {
      text: content,
      promptTokens: payload.usage?.prompt_tokens ?? 0,
      completionTokens: payload.usage?.completion_tokens ?? 0,
      latencyMs: Date.now() - started,
    };
  }
}
