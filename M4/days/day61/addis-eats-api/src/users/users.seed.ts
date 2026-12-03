import { Role } from '../common/auth/roles';

// DEVELOPMENT ONLY. Plain passwords exist here so they can be hashed at start-up (see UsersSeeder),
// and the seeder refuses to run when NODE_ENV=production. Three users, one staff.
export const SEED_USERS: ReadonlyArray<{ email: string; password: string; roles: Role[] }> = [
  { email: 'staff@addis-eats.et', password: 'Staff-Passw0rd!', roles: ['staff'] },
  { email: 'almaz@example.et', password: 'Almaz-Passw0rd!', roles: ['customer'] },
  { email: 'dawit@example.et', password: 'Dawit-Passw0rd!', roles: ['customer'] },
];
