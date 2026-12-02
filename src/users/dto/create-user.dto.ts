import type { UserStatus } from '../entities/user.entity.js';

export class CreateUserDto {
  name: string;
  email: string;
  password: string;
  roleId: string;
  status?: UserStatus;
}
