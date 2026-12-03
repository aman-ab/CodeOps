// What a person IS. An array on the user: one person can be a courier and a customer.
export const ROLES = ['customer', 'courier', 'restaurant', 'staff'] as const;
export type Role = (typeof ROLES)[number];

export const isRole = (value: unknown): value is Role =>
  typeof value === 'string' && (ROLES as readonly string[]).includes(value);

// What the JwtStrategy puts on req.user. RolesGuard (Day 59) reads .roles: it has not changed.
export interface AuthUser {
  id: number;
  email: string;
  roles: Role[];
  restaurantId?: number; // only for the restaurant role: WHICH restaurant they manage
}
