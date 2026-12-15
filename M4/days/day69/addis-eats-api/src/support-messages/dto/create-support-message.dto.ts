import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateSupportMessageDto {
  @ApiProperty({ example: 'My food never arrived' })
  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  message!: string;
}
