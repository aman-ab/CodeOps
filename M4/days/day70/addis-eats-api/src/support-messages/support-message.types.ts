import { TriageResultDto } from './dto/triage-result.dto';

export type TriageStatus = 'PENDING' | 'CLASSIFIED' | 'FALLBACK';
export interface SupportMessageRecord {
  id: string;
  message: string;
  status: TriageStatus;
  classification: TriageResultDto;
  createdAt: string;
}
export const SUPPORT_MESSAGE_CREATED = 'support-message.created';
