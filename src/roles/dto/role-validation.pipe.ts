import { BadRequestException, Injectable } from '@nestjs/common';
import type { ArgumentMetadata, PipeTransform } from '@nestjs/common';
import { CreateRoleDto } from './create-role.dto.js';
import { UpdateRoleDto } from './update-role.dto.js';
import { rolePermissions } from '../role-permissions.js';
import { permissionFields } from '../../permissions/permission-catalog.js';
import { permissionKeyPattern } from '../../permissions/dto/permission-validation.pipe.js';

@Injectable()
export class RoleValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'body') return value;
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new BadRequestException('Body must be a JSON object');
    }
    const input = value as Record<string, unknown>;
    const allowed: readonly string[] = [
      'role',
      'description',
      'permissionIds',
      ...rolePermissions,
    ];
    if (Object.keys(input).some((key) => !allowed.includes(key))) {
      throw new BadRequestException('Body contains unsupported fields');
    }
    const partial = metadata.metatype === UpdateRoleDto;
    if (partial && Object.keys(input).length === 0) {
      throw new BadRequestException('Provide at least one field to update');
    }
    const result = partial ? new UpdateRoleDto() : new CreateRoleDto();
    if (!partial || Object.hasOwn(input, 'role')) {
      if (
        typeof input.role !== 'string' ||
        !input.role.trim() ||
        input.role.trim().length > 100
      ) {
        throw new BadRequestException(
          'role must be a string of 1 to 100 characters',
        );
      }
      result.role = input.role.trim();
    }
    if (Object.hasOwn(input, 'description')) {
      if (
        typeof input.description !== 'string' ||
        input.description.trim().length > 250
      ) {
        throw new BadRequestException(
          'description must be a string of at most 250 characters',
        );
      }
      result.description = input.description.trim();
    }
    for (const permission of rolePermissions) {
      if (!Object.hasOwn(input, permission)) continue;
      if (typeof input[permission] !== 'boolean') {
        throw new BadRequestException(`${permission} must be a boolean`);
      }
      result[permission] = input[permission];
    }
    if (Object.hasOwn(input, 'permissionIds')) {
      if (
        !Array.isArray(input.permissionIds) ||
        input.permissionIds.length > 200 ||
        input.permissionIds.some(
          (id: unknown) =>
            typeof id !== 'string' ||
            id.length > 100 ||
            !permissionKeyPattern.test(id),
        )
      ) {
        throw new BadRequestException(
          'permissionIds must be an array of at most 200 valid permission keys',
        );
      }
      result.permissionIds = [...new Set(input.permissionIds as string[])];
      for (const [id, field] of Object.entries(permissionFields)) {
        if (
          Object.hasOwn(input, field) &&
          input[field] !== result.permissionIds.includes(id)
        ) {
          throw new BadRequestException(
            `${field} conflicts with permissionIds`,
          );
        }
      }
    }
    return result;
  }
}
