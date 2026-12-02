import { BadRequestException, Injectable, ParseUUIDPipe } from '@nestjs/common';
import type { PipeTransform } from '@nestjs/common';

export function readBody(
  value: unknown,
  fields: Record<string, (value: unknown) => unknown>,
  required: string[] = [],
) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new BadRequestException('Body must be a JSON object');
  const input = value as Record<string, unknown>;
  const keys = Object.keys(input);
  if (!keys.length) throw new BadRequestException('Provide at least one field');
  if (keys.some((key) => !Object.hasOwn(fields, key)))
    throw new BadRequestException('Body contains unsupported fields');
  for (const key of required) {
    if (!Object.hasOwn(input, key))
      throw new BadRequestException(`${key} is required`);
  }
  return Object.fromEntries(keys.map((key) => [key, fields[key](input[key])]));
}

export function readText(field: string, max: number, value: unknown) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > max || text.includes('\u0000'))
    throw new BadRequestException(
      `${field} must be a non-empty string up to ${max} characters`,
    );
  return text;
}

export function readInteger(field: string, min: number, value: unknown) {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < min ||
    value > 2147483647
  )
    throw new BadRequestException(
      `${field} must be an integer from ${min} to 2147483647`,
    );
  return value;
}

export function readMoney(field: string, value: unknown) {
  if (
    typeof value !== 'number' ||
    value <= 0 ||
    !/^\d{1,8}(\.\d{1,2})?$/.test(String(value))
  )
    throw new BadRequestException(
      `${field} must be a positive amount up to 99999999.99 with at most two decimal places`,
    );
  return value;
}

export function readChoice(
  field: string,
  choices: readonly string[],
  value: unknown,
) {
  if (typeof value !== 'string' || !choices.includes(value))
    throw new BadRequestException(
      `${field} must be one of: ${choices.join(', ')}`,
    );
  return value;
}

@Injectable()
export class RecordIdPipe implements PipeTransform {
  transform(value: string) {
    return readInteger('id', 1, /^\d+$/.test(value) ? Number(value) : NaN);
  }
}

export const storeIdPipe = new ParseUUIDPipe({ version: '4' });
export const optionalStoreIdPipe = new ParseUUIDPipe({
  version: '4',
  optional: true,
});
