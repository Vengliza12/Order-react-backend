import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { CreatePermissionDto } from './dto/create-permission.dto.js';
import type { UpdatePermissionDto } from './dto/update-permission.dto.js';
import { Permission } from './entities/permission.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import {
  defaultPermissions,
  isBuiltInPermission,
} from './permission-catalog.js';

@Injectable()
export class PermissionsService implements OnModuleInit {
  constructor(
    @InjectRepository(Permission)
    private readonly permissions: Repository<Permission>,
    @InjectRepository(Role) private readonly roles: Repository<Role>,
  ) {}

  async onModuleInit() {
    // Add missing built-ins without overwriting names/descriptions edited by users.
    await this.permissions
      .createQueryBuilder()
      .insert()
      .values(
        defaultPermissions.map((permission) => ({
          ...permission,
          nameKey: permission.name.toLowerCase(),
        })),
      )
      .orIgnore()
      .execute();
  }

  private toPublic(permission: Permission) {
    return {
      id: permission.id,
      name: permission.name,
      description: permission.description,
      builtIn: isBuiltInPermission(permission.id),
      createdAt: permission.createdAt,
      updatedAt: permission.updatedAt,
    };
  }

  private async persist(permission: Permission, create = false) {
    try {
      // insert prevents POST with an existing primary key from silently updating it.
      if (create) {
        await this.permissions.insert(permission);
        return this.toPublic(await this.requirePermission(permission.id));
      }
      return this.toPublic(await this.permissions.save(permission));
    } catch (error) {
      if (
        (error as { driverError?: { code?: string } }).driverError?.code ===
        '23505'
      ) {
        throw new ConflictException('Permission key or name is already in use');
      }
      throw error;
    }
  }

  create(dto: CreatePermissionDto) {
    return this.persist(
      this.permissions.create({
        id: dto.key.trim().toLowerCase(),
        name: dto.name.trim(),
        nameKey: dto.name.trim().toLowerCase(),
        description: dto.description?.trim() ?? '',
      }),
      true,
    );
  }

  async findAll() {
    return (await this.permissions.find({ order: { id: 'ASC' } })).map(
      (permission) => this.toPublic(permission),
    );
  }

  private async requirePermission(id: string) {
    const permission = await this.permissions.findOneBy({ id });
    if (!permission) throw new NotFoundException(`Permission ${id} not found`);
    return permission;
  }

  async findOne(id: string) {
    return this.toPublic(await this.requirePermission(id));
  }

  async update(id: string, dto: UpdatePermissionDto) {
    const permission = await this.requirePermission(id);
    if (dto.name !== undefined) permission.name = dto.name.trim();
    if (dto.description !== undefined)
      permission.description = dto.description.trim();
    permission.nameKey = permission.name.toLowerCase();
    return this.persist(permission);
  }

  async remove(id: string): Promise<void> {
    await this.requirePermission(id);
    if (isBuiltInPermission(id))
      throw new ConflictException('Built-in permissions cannot be deleted');
    if (
      (await this.roles.find()).some((role) => role.permissionIds?.includes(id))
    ) {
      throw new ConflictException(
        'Remove this permission from roles before deleting it',
      );
    }
    const result = await this.permissions.delete(id);
    if (!result.affected)
      throw new NotFoundException(`Permission ${id} not found`);
  }
}
