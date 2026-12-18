import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class RefreshDto {
  /** The refresh token from the last login or refresh. It can be used ONCE: every refresh issues a new one. */
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', writeOnly: true, description: 'Single-use refresh token from the most recent login or refresh.' })
  @IsString() @MaxLength(2048)
  refreshToken!: string;
}
