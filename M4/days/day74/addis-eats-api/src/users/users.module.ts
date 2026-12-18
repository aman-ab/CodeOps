import { Module } from '@nestjs/common';
import { InMemoryUserRepository, USER_REPOSITORY } from './users.repository';
import { UsersSeeder } from './users.seeder';
import { UsersService } from './users.service';

@Module({
  providers: [
    UsersService,
    UsersSeeder,
    // Module 5: change THIS line only
    { provide: USER_REPOSITORY, useClass: InMemoryUserRepository },
  ],
  exports: [UsersService], // AuthModule imports this module
})
export class UsersModule {}
