export type UserStatus = 'Active' | 'Inactive';

export class User {
  id: string;
  name: string;
  email: string;
  roleId: string;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StoredUser extends User {
  passwordSalt: string;
  passwordHash: string;
}
