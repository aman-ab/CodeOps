import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ROLES, Role } from '../../common/auth/roles';
import { User } from '../user.types';

// What leaves the API about a user. There is NO passwordHash and NO refreshHash here,
// and an explicit mapping (below) is what keeps them out: a hash in a response body ends up in
// a log, a proxy and a frontend's state.
export class UserDto {
  @ApiProperty({ example: 4 })
  id!: number;

  @ApiProperty({ example: 'almaz@example.et' })
  email!: string;

  @ApiProperty({ enum: ROLES, isArray: true, example: ['customer'] })
  roles!: Role[];

  @ApiPropertyOptional({ description: 'Only for the restaurant role: the restaurant this user manages.', example: 1 })
  restaurantId?: number;
}

export const toUserDto = (user: User): UserDto => ({
  id: user.id,
  email: user.email,
  roles: [...user.roles],
  ...(user.restaurantId !== undefined ? { restaurantId: user.restaurantId } : {}),
});
