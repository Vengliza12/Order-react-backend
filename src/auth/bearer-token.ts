import { UnauthorizedException } from '@nestjs/common';

export function readBearerToken(authorization: string | undefined) {
  const token = /^Bearer ([\w-]+)$/i.exec(authorization ?? '')?.[1];
  if (!token) throw new UnauthorizedException('Bearer token required');
  return token;
}
