import { Injectable } from '@nestjs/common';
import { User } from './user.types';

export const USER_REPOSITORY = 'USER_REPOSITORY';

// Async from the start: PostgreSQL replaces the Map in Module 5 and nothing above changes.
export interface UserRepository {
  all(): Promise<User[]>;
  byId(id: number): Promise<User | undefined>;
  byEmail(email: string): Promise<User | undefined>;
  save(user: User): Promise<User>;
}

@Injectable()
export class InMemoryUserRepository implements UserRepository {
  private readonly rows = new Map<number, User>();

  async all(): Promise<User[]> { return [...this.rows.values()]; }
  async byId(id: number): Promise<User | undefined> { return this.rows.get(id); }
  async byEmail(email: string): Promise<User | undefined> {
    return [...this.rows.values()].find((u) => u.email === email);
  }
  async save(user: User): Promise<User> { this.rows.set(user.id, user); return user; }
}
