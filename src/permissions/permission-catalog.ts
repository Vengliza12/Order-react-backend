export const permissionFields = {
  'stores.manage': 'store_manager',
  'dashboard.view': 'dashboard_view',
  'products.manage': 'products_manage',
  'orders.manage': 'orders_manage',
  'orders.delete': 'orders_delete',
  'users.manage': 'users_manage',
  'roles.manage': 'roles_manage',
  'permissions.manage': 'permissions_manage',
} as const;

export const defaultPermissions = [
  {
    id: 'stores.manage',
    name: 'Manage stores',
    description: 'Create and manage store locations.',
  },
  {
    id: 'dashboard.view',
    name: 'View dashboard',
    description: 'View store performance and recent activity.',
  },
  {
    id: 'products.manage',
    name: 'Manage products',
    description: 'Create and delete products.',
  },
  {
    id: 'orders.manage',
    name: 'Manage orders',
    description: 'Create orders and update their status.',
  },
  {
    id: 'orders.delete',
    name: 'Delete pending orders',
    description: 'Delete orders while their status is Pending.',
  },
  {
    id: 'users.manage',
    name: 'Manage users',
    description: 'Manage team members and role assignments.',
  },
  {
    id: 'roles.manage',
    name: 'Manage roles',
    description: 'Manage roles and their permissions.',
  },
  {
    id: 'permissions.manage',
    name: 'Manage permissions',
    description: 'Maintain the permission catalog.',
  },
];

export function isBuiltInPermission(
  id: string,
): id is keyof typeof permissionFields {
  return Object.hasOwn(permissionFields, id);
}
