import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import * as argon2 from 'argon2';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { SEED_USERS } from './users.seed';
import { UsersService } from './users.service';

// Hashes the seed passwords at start-up, so no hash ever has to be pasted into source code.
@Injectable()
export class UsersSeeder implements OnApplicationBootstrap {
  constructor(
    private readonly users: UsersService,
    @InjectPinoLogger(UsersSeeder.name) private readonly logger: PinoLogger,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.NODE_ENV === 'production') return; // never seed known passwords in production

    for (const seed of SEED_USERS) {
      if (await this.users.findByEmail(seed.email)) continue;
      const passwordHash = await argon2.hash(seed.password);
      await this.users.create({
        id: seed.id, email: seed.email, passwordHash, roles: [...seed.roles], restaurantId: seed.restaurantId,
      });
    }
    this.logger.info({ count: SEED_USERS.length }, 'development users seeded'); // a count, never emails
  }
}
