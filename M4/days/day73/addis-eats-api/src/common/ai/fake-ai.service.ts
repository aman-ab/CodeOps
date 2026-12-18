import { Injectable } from '@nestjs/common';
import { AiService, CompletionInput, CompletionResult, SupportCategory, Urgency } from './ai.types';

// Deterministic, free and network-independent. Used by default and in automated tests.
@Injectable()
export class FakeAiService implements AiService {
  async complete(input: CompletionInput): Promise<CompletionResult> {
    const started = Date.now();
    const text = input.user.toLowerCase();
    let category: SupportCategory = 'OTHER';
    let urgency: Urgency = 'LOW';

    if (/never arrived|not arrived|didn't arrive|did not arrive|missing delivery|where is my food|delivery|courier|driver|አልደረሰ|አልመጣ/.test(text)) {
      category = 'DELIVERY_FAILURE';
      if (/never arrived|not arrived|didn't arrive|did not arrive|charged|paid|አልደረሰ/.test(text)) urgency = 'HIGH';
    } else if (/cold|spoiled|rotten|raw|burnt|bad taste|hair in|food quality|ቀዝቃዛ|በስብሶ/.test(text)) {
      category = 'FOOD_QUALITY';
    } else if (/telebirr|ቴሌብር|payment|paid twice|charged twice|double charge|refund|money|ክፍያ|ገንዘብ/.test(text)) {
      category = 'PAYMENT';
      if (/twice|double|charged|refund|stolen|በሁለት/.test(text)) urgency = 'HIGH';
    } else if (/log in|login|password|account|phone number|reset|መለያ|የይለፍ/.test(text)) {
      category = 'ACCOUNT';
    }

    const result: CompletionResult = {
      text: JSON.stringify({ category, urgency }),
      promptTokens: Math.ceil((input.system.length + input.user.length) / 4),
      completionTokens: 8,
      latencyMs: Date.now() - started,
    };
    return result;
  }
}
