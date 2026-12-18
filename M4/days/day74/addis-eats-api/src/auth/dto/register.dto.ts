import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { toNormalisedEmail } from '../../common/transforms';

export class RegisterDto {
  /**
   * Email address. Stored lower-case: Almaz@Example.et and almaz@example.et are one account.
   * @example "almaz@example.et"
   */
  @ApiProperty({ example: 'almaz@example.et', description: 'Email address, normalised to lower-case.' })
  @Transform(toNormalisedEmail)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  /**
   * At least 10 characters. Never returned, never logged, stored only as an argon2 hash.
   * @example "Almaz-Passw0rd!"
   */
  @ApiProperty({ example: 'Almaz-Passw0rd!', minLength: 10, maxLength: 128, writeOnly: true })
  @IsString() @MinLength(10) @MaxLength(128)
  password!: string;
}
