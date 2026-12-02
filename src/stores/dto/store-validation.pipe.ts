import { BadRequestException, Injectable } from '@nestjs/common';
import type { ArgumentMetadata, PipeTransform } from '@nestjs/common';
import { CreateStoreDto } from './create-store.dto.js';
import { UpdateStoreDto } from './update-store.dto.js';

@Injectable()
export class StoreValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'body') return value;
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new BadRequestException('Body must be a JSON object');
    const input = value as Record<string, unknown>;
    const partial = metadata.metatype === UpdateStoreDto;
    const allowed = partial
      ? ['name', 'address', 'phone', 'email']
      : ['name', 'address', 'phone', 'email', 'legacyId'];
    if (Object.keys(input).some((key) => !allowed.includes(key)))
      throw new BadRequestException('Body contains unsupported fields');
    if (partial && Object.keys(input).length === 0)
      throw new BadRequestException('Provide at least one field to update');
    const result: Record<string, string> = {};
    for (const key of allowed) {
      if (!Object.hasOwn(input, key) && (partial || key !== 'name')) continue;
      if (typeof input[key] !== 'string')
        throw new BadRequestException(`${key} must be a string`);
      const text = input[key].trim();
      const max =
        key === 'address'
          ? 250
          : key === 'phone'
            ? 40
            : key === 'email'
              ? 150
              : 100;
      if (text.length > max || (['name', 'legacyId'].includes(key) && !text))
        throw new BadRequestException(
          `${key} has an invalid length (maximum ${max})`,
        );
      if (key === 'email' && text && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text))
        throw new BadRequestException(
          'email must be a valid email address or empty',
        );
      result[key] = key === 'email' ? text.toLowerCase() : text;
    }
    return Object.assign(
      partial ? new UpdateStoreDto() : new CreateStoreDto(),
      result,
    );
  }
}
