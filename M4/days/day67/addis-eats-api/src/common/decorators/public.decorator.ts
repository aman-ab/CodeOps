import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';

// Protected by default, public by exception. Forgetting @Public() makes an endpoint too strict and
// somebody reports it within a day. Forgetting a guard leaves it open and nobody reports it at all.
export const Public = () => SetMetadata(IS_PUBLIC, true);
