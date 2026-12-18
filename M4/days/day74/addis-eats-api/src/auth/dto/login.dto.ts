import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength } from 'class-validator';
import { toNormalisedEmail } from '../../common/transforms';

export class LoginDto {
  /** @example "almaz@example.et" */
  @ApiProperty({ example: 'almaz@example.et', description: 'Email address, normalised to lower-case.' })
  @Transform(toNormalisedEmail)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  // No MinLength here on purpose: login must not reveal the password policy, and a wrong
  // short password is simply "Invalid credentials". MaxLength stops a megabyte being hashed.
  /** @example "Almaz-Passw0rd!" */
  @ApiProperty({ example: 'Almaz-Passw0rd!', writeOnly: true })
  @IsString() @MaxLength(128)
  password!: string;
}
