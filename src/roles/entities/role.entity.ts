import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('roles')
export class Role {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  role: string;

  @Column({ type: 'varchar', length: 250, default: '' })
  description: string;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  permissionIds: string[];

  @Column({ type: 'varchar', length: 100, unique: true, select: false })
  roleKey: string;

  @Column({ type: 'boolean', default: false })
  store_manager: boolean;
  @Column({ type: 'boolean', default: false })
  dashboard_view: boolean;
  @Column({ type: 'boolean', default: false })
  products_manage: boolean;
  @Column({ type: 'boolean', default: false })
  orders_manage: boolean;
  @Column({ type: 'boolean', default: false })
  users_manage: boolean;
  @Column({ type: 'boolean', default: false })
  permissions_manage: boolean;
  @Column({ type: 'boolean', default: false })
  roles_manage: boolean;
  @Column({ type: 'boolean', default: false })
  orders_delete: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
