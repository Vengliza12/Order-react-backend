import { BadRequestException, Injectable } from '@nestjs/common';
import type { ArgumentMetadata, PipeTransform } from '@nestjs/common';
import { CreateUserDto } from './create-user.dto.js';
import { UpdateUserDto } from './update-user.dto.js';

@Injectable()
export class UserValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'body') return value;
    const partial = metadata.metatype === UpdateUserDto;
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new BadRequestException('Body must be a JSON object');
    }
    const input = value as Record<string, unknown>;
    const allowed = ['name', 'email', 'password', 'roleId', 'status'];
    if (Object.keys(input).some((key) => !allowed.includes(key))) {
      throw new BadRequestException('Body contains unsupported fields');
    }
    if (partial && Object.keys(input).length === 0) {
      throw new BadRequestException('Provide at least one field to update');
    }
    const result = partial ? new UpdateUserDto() : new CreateUserDto();
    for (const key of ['name', 'email', 'password', 'roleId'] as const) {
      if (partial && !Object.hasOwn(input, key)) continue;
      if (typeof input[key] !== 'string') {
        throw new BadRequestException(`${key} must be a string`);
      }
      const text = key === 'password' ? input[key] : input[key].trim();
      const maxLength = key === 'password' ? 1024 : key === 'email' ? 254 : 100;
      if (
        text.length < (key === 'password' ? 8 : 1) ||
        text.length > maxLength
      ) {
        throw new BadRequestException(
          `${key} has an invalid length (maximum ${maxLength}${key === 'password' ? ', minimum 8' : ''})`,
        );
      }
      if (key === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
        throw new BadRequestException('email must be a valid email address');
      }
      result[key] = key === 'email' ? text.toLowerCase() : text;
    }
    if (Object.hasOwn(input, 'status')) {
      if (input.status !== 'Active' && input.status !== 'Inactive') {
        throw new BadRequestException('status must be Active or Inactive');
      }
      result.status = input.status;
    }
    return result;
  }
}
