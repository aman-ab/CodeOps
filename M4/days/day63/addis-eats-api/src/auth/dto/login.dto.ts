import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength } from 'class-validator';
import { toNormalisedEmail } from '../../common/transforms';

export class LoginDto {
  /** @example "almaz@example.et" */
  @Transform(toNormalisedEmail)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  // No MinLength here on purpose: login must not reveal the password policy, and a wrong
  // short password is simply "Invalid credentials". MaxLength stops a megabyte being hashed.
  /** @example "Almaz-Passw0rd!" */
  @IsString() @MaxLength(128)
  password!: string;
}
