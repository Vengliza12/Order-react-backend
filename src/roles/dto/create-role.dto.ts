export class CreateRoleDto {
  role: string;
  description?: string;
  permissionIds?: string[];
  store_manager?: boolean;
  dashboard_view?: boolean;
  products_manage?: boolean;
  orders_manage?: boolean;
  users_manage?: boolean;
  permissions_manage?: boolean;
  roles_manage?: boolean;
  orders_delete?: boolean;
}
