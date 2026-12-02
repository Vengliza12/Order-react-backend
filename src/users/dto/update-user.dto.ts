import type { UserStatus } from '../entities/user.entity.js';

export class UpdateUserDto {
  name?: string;
  email?: string;
  password?: string;
  roleId?: string;
  status?: UserStatus;
}
