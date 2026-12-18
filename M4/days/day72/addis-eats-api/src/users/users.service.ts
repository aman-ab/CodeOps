import { Inject, Injectable } from '@nestjs/common';
import { Role } from '../common/auth/roles';
import { User } from './user.types';
import { USER_REPOSITORY, type UserRepository } from './users.repository';

export const normaliseEmail = (email: string): string => email.trim().toLowerCase();

@Injectable()
export class UsersService {
  constructor(@Inject(USER_REPOSITORY) private readonly repo: UserRepository) {}

  findByEmail(email: string): Promise<User | undefined> {
    return this.repo.byEmail(normaliseEmail(email));
  }

  findById(id: number): Promise<User | undefined> {
    return this.repo.byId(id);
  }

  // The caller passes a HASH, never a password: this service never sees one.
  // id is only passed by the development seeder, so seeded orders can point at stable user ids.
  async create(data: {
    id?: number; email: string; passwordHash: string; roles?: Role[]; restaurantId?: number;
  }): Promise<User> {
    const id = data.id ?? Math.max(0, ...(await this.repo.all()).map((u) => u.id)) + 1; // naive: Module 5 fixes
    return this.repo.save({
      id,
      email: normaliseEmail(data.email),
      passwordHash: data.passwordHash,
      roles: data.roles ?? ['customer'],
      restaurantId: data.restaurantId,
      refreshHash: null,
    });
  }

  // null = the refresh token is dead (logout). This is the only revocation the design has.
  async setRefreshHash(id: number, refreshHash: string | null): Promise<void> {
    const user = await this.repo.byId(id);
    if (user) await this.repo.save({ ...user, refreshHash });
  }
}
