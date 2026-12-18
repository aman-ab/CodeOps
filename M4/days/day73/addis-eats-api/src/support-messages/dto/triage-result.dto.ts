import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { SUPPORT_CATEGORIES } from '../../common/ai/ai.types';
import type { SupportCategory, Urgency } from '../../common/ai/ai.types';

export class TriageResultDto {
  @ApiProperty({ enum: SUPPORT_CATEGORIES })
  @IsIn(SUPPORT_CATEGORIES)
  category!: SupportCategory;

  @ApiProperty({ enum: ['LOW', 'HIGH'] })
  @IsIn(['LOW', 'HIGH'])
  urgency!: Urgency;
}
