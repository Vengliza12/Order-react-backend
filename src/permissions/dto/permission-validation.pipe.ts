import { BadRequestException, Injectable } from '@nestjs/common';
import type { ArgumentMetadata, PipeTransform } from '@nestjs/common';
import { UpdatePermissionDto } from './update-permission.dto.js';

export const permissionKeyPattern = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;

@Injectable()
export class PermissionKeyPipe implements PipeTransform {
  transform(value: string) {
    if (value.length > 100 || !permissionKeyPattern.test(value)) {
      throw new BadRequestException('Invalid permission key');
    }
    return value;
  }
}

@Injectable()
export class PermissionValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'body') return value;
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new BadRequestException('Body must be a JSON object');
    }
    const input = value as Record<string, unknown>;
    const partial = metadata.metatype === UpdatePermissionDto;
    const allowed = partial
      ? ['name', 'description']
      : ['key', 'name', 'description'];
    if (Object.keys(input).some((key) => !allowed.includes(key))) {
      throw new BadRequestException(
        'Body contains unsupported fields; permission keys cannot be changed',
      );
    }
    if (partial && Object.keys(input).length === 0) {
      throw new BadRequestException('Provide at least one field to update');
    }
    const result: { key?: string; name?: string; description?: string } = {};
    if (!partial) {
      if (typeof input.key !== 'string')
        throw new BadRequestException('key must be a string');
      result.key = input.key.trim().toLowerCase();
      new PermissionKeyPipe().transform(result.key);
    }
    if (!partial || Object.hasOwn(input, 'name')) {
      if (
        typeof input.name !== 'string' ||
        !input.name.trim() ||
        input.name.trim().length > 100
      ) {
        throw new BadRequestException(
          'name must be a string of 1 to 100 characters',
        );
      }
      result.name = input.name.trim();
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
    return result;
  }
}
