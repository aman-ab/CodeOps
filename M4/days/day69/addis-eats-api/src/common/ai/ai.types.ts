export const SUPPORT_CATEGORIES = [
  'DELIVERY_FAILURE',
  'FOOD_QUALITY',
  'PAYMENT',
  'ACCOUNT',
  'OTHER',
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];
export type Urgency = 'LOW' | 'HIGH';

export interface CompletionInput {
  system: string;
  user: string;
  maxTokens: number;
  temperature: number;
}

export interface CompletionResult {
  text: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
}

export interface AiService {
  complete(input: CompletionInput): Promise<CompletionResult>;
}
