import { ForbiddenException, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from '../auth/auth.service.js';
import { readBearerToken } from '../auth/bearer-token.js';

const editRoles = new Set(['admin', 'administrator', 'owner']);

@Injectable()
export class ProductEditGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const { headers } = context.switchToHttp().getRequest<Request>();
    const { role } = await this.auth.getSession(
      readBearerToken(headers.authorization),
    );
    if (!editRoles.has(role.name.trim().toLowerCase())) {
      throw new ForbiddenException('Only admins and owners can edit products');
    }
    return true;
  }
}
