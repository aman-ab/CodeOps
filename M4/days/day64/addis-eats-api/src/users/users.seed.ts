import { Role } from '../common/auth/roles';

// DEVELOPMENT ONLY. Plain passwords exist here so they can be hashed at start-up (see UsersSeeder),
// and the seeder refuses to run when NODE_ENV=production.
//
// Five users: all four roles, and TWO customers. Ownership needs a stranger: with one customer
// there is nobody whose order Almaz must NOT be able to read.
// The ids are fixed so the seeded orders can point at them (see orders.seed.ts).
export const SEED_USERS: ReadonlyArray<{
  id: number; email: string; password: string; roles: Role[]; restaurantId?: number;
}> = [
  { id: 1, email: 'staff@addis-eats.et', password: 'Staff-Passw0rd!', roles: ['staff'] },
  { id: 2, email: 'almaz@example.et', password: 'Almaz-Passw0rd!', roles: ['customer'] },
  { id: 3, email: 'dawit@example.et', password: 'Dawit-Passw0rd!', roles: ['customer'] },
  { id: 4, email: 'abebe@addis-eats.et', password: 'Abebe-Passw0rd!', roles: ['courier'] },
  // manages restaurant 1 (Yod Abyssinia)
  { id: 5, email: 'meseret@yod.et', password: 'Meseret-Passw0rd!', roles: ['restaurant'], restaurantId: 1 },
];

export const USER_ID = { staff: 1, almaz: 2, dawit: 3, abebe: 4, meseret: 5 } as const;
