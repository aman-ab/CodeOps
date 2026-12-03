export const ROLES = ['staff', 'customer'] as const;
export type Role = (typeof ROLES)[number];

export const isRole = (value: unknown): value is Role =>
  typeof value === 'string' && (ROLES as readonly string[]).includes(value);

// What the JwtStrategy puts on req.user. RolesGuard (Day 59) reads .roles: it has not changed.
export interface AuthUser {
  id: number;
  email: string;
  roles: Role[];
}
