import { scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { StoredUser } from './entities/user.entity.js';

const scryptAsync = promisify(scrypt);
const keyLength = 64;

export function derivePasswordKey(password: string, salt: string) {
  return scryptAsync(password, salt, keyLength) as Promise<Buffer>;
}

export async function verifyPassword(
  password: string,
  credentials?: Pick<StoredUser, 'passwordSalt' | 'passwordHash'>,
) {
  const actual = await derivePasswordKey(
    password,
    credentials?.passwordSalt ?? 'unused',
  );
  const expected = Buffer.from(credentials?.passwordHash ?? '', 'hex');
  return expected.length === actual.length && timingSafeEqual(actual, expected);
}
