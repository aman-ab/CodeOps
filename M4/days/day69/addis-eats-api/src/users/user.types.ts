import { Role } from '../common/auth/roles';

export interface User {
  readonly id: number;
  email: string;
  passwordHash: string;          // argon2id string: the salt lives inside it
  roles: Role[];                 // the source of truth (a token only holds a snapshot of it)
  restaurantId?: number;         // for the restaurant role
  refreshHash: string | null;    // argon2 hash of the CURRENT refresh token; null = logged out
}
