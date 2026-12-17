import { IsString, MaxLength } from 'class-validator';

export class RefreshDto {
  /** The refresh token from the last login or refresh. It can be used ONCE: every refresh issues a new one. */
  @IsString() @MaxLength(2048)
  refreshToken!: string;
}
