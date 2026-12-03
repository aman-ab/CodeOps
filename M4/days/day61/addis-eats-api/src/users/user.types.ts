import { Role } from '../common/auth/roles';

export interface User {
  readonly id: number;
  email: string;
  passwordHash: string;          // argon2id string: the salt lives inside it
  roles: Role[];
  refreshHash: string | null;    // argon2 hash of the CURRENT refresh token; null = logged out
}
