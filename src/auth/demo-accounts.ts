import { defaultPermissions } from '../permissions/permission-catalog.js';
import type { StoredUser } from '../users/entities/user.entity.js';

export type AuthUser = Pick<
  StoredUser,
  'id' | 'name' | 'email' | 'roleId' | 'status'
>;

interface DemoAccount {
  user: AuthUser;
  role: { id: string; name: string; permissionIds: string[] };
  passwordSalt: string;
  passwordHash: string;
}

export const demoAccounts: readonly DemoAccount[] = [
  {
    user: {
      id: 'olivia',
      name: 'Olivia Lee',
      email: 'olivia@example.com',
      roleId: 'admin',
      status: 'Active',
    },
    role: {
      id: 'admin',
      name: 'Administrator',
      permissionIds: defaultPermissions.map(({ id }) => id),
    },
    passwordSalt: 'e8c3b2fc015dabe0eea7be275be2aa4b',
    passwordHash:
      '7363214c049c69159fda29b26fcfbc4dbda14cff85ed85c23f2e376c15ac8c56a752364edbc414ba598f046993a6a81872033add5fe83cb8b296f15181547623',
  },
  {
    user: {
      id: 'sokha',
      name: 'Sokha',
      email: 'sokha@example.com',
      roleId: 'staff',
      status: 'Active',
    },
    role: {
      id: 'staff',
      name: 'Staff',
      permissionIds: ['dashboard.view', 'orders.manage'],
    },
    passwordSalt: '2eeca8131c0ecfe4861511c51717d0e9',
    passwordHash:
      'bb0db1687ab75e5525aef551ac4e41e61d33cb9d91a7e54759284e74476c2119ed1e9612ca175d89a3febe9248fb260fa4e0fab6a5385b6c0787086d8cedf3f4',
  },
];
