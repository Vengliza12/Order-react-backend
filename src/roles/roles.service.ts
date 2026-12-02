import {
  ConflictException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { CreateRoleDto } from './dto/create-role.dto.js';
import type { UpdateRoleDto } from './dto/update-role.dto.js';
import { Role } from './entities/role.entity.js';
import { UsersService } from '../users/users.service.js';
import { rolePermissions } from './role-permissions.js';
import { Permission } from '../permissions/entities/permission.entity.js';
import {
  isBuiltInPermission,
  permissionFields,
} from '../permissions/permission-catalog.js';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role) private readonly roles: Repository<Role>,
    private readonly users: UsersService,
    @InjectRepository(Permission)
    private readonly permissions: Repository<Permission>,
  ) {}

  private toPublic(role: Role) {
    const permissions = Object.fromEntries(
      rolePermissions.map((key) => [key, role[key]]),
    ) as Pick<Role, (typeof rolePermissions)[number]>;
    return {
      id: role.id,
      role: role.role,
      description: role.description,
      permissionIds: [
        ...new Set([
          ...Object.entries(permissionFields)
            .filter(([, field]) => role[field])
            .map(([id]) => id),
          ...(role.permissionIds ?? []),
        ]),
      ],
      ...permissions,
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    };
  }

  private async save(role: Role) {
    try {
      return this.toPublic(await this.roles.save(role));
    } catch (error) {
      if (
        (error as { driverError?: { code?: string } }).driverError?.code ===
        '23505'
      ) {
        throw new ConflictException('Role name is already in use');
      }
      throw error;
    }
  }

  private async applyPermissionIds(role: Role, ids: string[]) {
    const unique = [...new Set(ids)];
    if (unique.length) {
      const found = await this.permissions.findBy({ id: In(unique) });
      if (found.length !== unique.length)
        throw new BadRequestException('Choose existing permissions');
    }
    for (const [id, field] of Object.entries(permissionFields))
      role[field] = unique.includes(id);
    role.permissionIds = unique.filter((id) => !isBuiltInPermission(id));
  }

  async create(dto: CreateRoleDto) {
    const permissions = Object.fromEntries(
      rolePermissions.map((key) => [key, dto[key] ?? false]),
    );
    const role = this.roles.create({
      ...permissions,
      role: dto.role.trim(),
      description: dto.description?.trim() ?? '',
      roleKey: dto.role.trim().toLowerCase(),
      permissionIds: [],
    });
    if (dto.permissionIds !== undefined)
      await this.applyPermissionIds(role, dto.permissionIds);
    return this.save(role);
  }

  async findAll() {
    return (
      await this.roles.find({ order: { createdAt: 'ASC', id: 'ASC' } })
    ).map((role) => this.toPublic(role));
  }

  private async requireRole(id: string) {
    const role = await this.roles.findOneBy({ id });
    if (!role) throw new NotFoundException(`Role ${id} not found`);
    return role;
  }

  async findOne(id: string) {
    return this.toPublic(await this.requireRole(id));
  }

  async update(id: string, dto: UpdateRoleDto) {
    const role = await this.requireRole(id);
    if (dto.role !== undefined) role.role = dto.role.trim();
    if (dto.description !== undefined)
      role.description = dto.description.trim();
    role.roleKey = role.role.toLowerCase();
    for (const permission of rolePermissions) {
      if (dto[permission] !== undefined) role[permission] = dto[permission];
    }
    if (dto.permissionIds !== undefined)
      await this.applyPermissionIds(role, dto.permissionIds);
    return this.save(role);
  }

  async remove(id: string): Promise<void> {
    await this.requireRole(id);
    if ((await this.users.findAll()).some((user) => user.roleId === id)) {
      throw new ConflictException('Reassign users before deleting this role');
    }
    const result = await this.roles.delete(id);
    if (!result.affected) throw new NotFoundException(`Role ${id} not found`);
  }
}
