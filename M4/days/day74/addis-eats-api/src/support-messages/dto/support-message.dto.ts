import { ApiProperty } from '@nestjs/swagger';
import { TriageResultDto } from './triage-result.dto';
import type { TriageStatus } from '../support-message.types';

export class SupportMessageDto {
  @ApiProperty({ example: 'd4a7bce8-7a7a-4f8f-9f3d-123456789abc' })
  id!: string;

  @ApiProperty({ example: 'My food never arrived' })
  message!: string;

  @ApiProperty({ enum: ['PENDING', 'CLASSIFIED', 'FALLBACK'], example: 'PENDING' })
  status!: TriageStatus;

  @ApiProperty({ type: TriageResultDto, example: { category: 'OTHER', urgency: 'LOW' } })
  classification!: TriageResultDto;

  @ApiProperty({ example: '2026-12-17T08:30:00.000Z' })
  createdAt!: string;
}
