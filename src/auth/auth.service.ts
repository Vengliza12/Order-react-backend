import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { RolesService } from '../roles/roles.service.js';
import { verifyPassword } from '../users/password.js';
import { UsersService } from '../users/users.service.js';
import { demoAccounts } from './demo-accounts.js';
import type { AuthUser } from './demo-accounts.js';

const sessionDuration = 8 * 60 * 60 * 1000;
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

@Injectable()
export class AuthService {
  private readonly sessions = new Map<
    string,
    { userId: string; expiresAt: number }
  >();
  private readonly demos =
    process.env.NODE_ENV === 'production' ? [] : demoAccounts;

  constructor(
    private readonly users: UsersService,
    private readonly roles: RolesService,
  ) {}

  async login(email: string, password: string) {
    const stored = await this.users.findForAuthentication(email);
    const demo = stored
      ? undefined
      : this.demos.find(({ user }) => user.email === email);
    const passwordMatches = await verifyPassword(password, stored ?? demo);
    if (!passwordMatches || (stored && stored.status !== 'Active')) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const profile = demo ?? (stored && (await this.profile(stored)));
    if (!profile) throw new UnauthorizedException('Invalid email or password');

    const now = Date.now();
    for (const [token, session] of this.sessions) {
      if (session.expiresAt <= now) this.sessions.delete(token);
    }
    const accessToken = randomBytes(32).toString('base64url');
    const expiresAt = now + sessionDuration;
    const { user, role } = profile;
    this.sessions.set(accessToken, { userId: user.id, expiresAt });
    return { accessToken, expiresAt, user, role };
  }

  async getSession(token: string) {
    const session = this.sessions.get(token);
    if (!session || session.expiresAt <= Date.now()) {
      this.logout(token);
      throw new UnauthorizedException('Session expired or invalid');
    }

    const demo = this.demos.find(({ user }) => user.id === session.userId);
    const profile = demo ?? (await this.findProfile(session.userId));
    if (
      !profile ||
      !this.sessions.has(token) ||
      session.expiresAt <= Date.now()
    ) {
      this.logout(token);
      throw new UnauthorizedException('Session expired or invalid');
    }
    return {
      expiresAt: session.expiresAt,
      user: profile.user,
      role: profile.role,
    };
  }

  logout(token: string) {
    this.sessions.delete(token);
  }

  private async findProfile(id: string) {
    try {
      return await this.profile(await this.users.findOne(id));
    } catch (error) {
      if (error instanceof NotFoundException) return null;
      throw error;
    }
  }

  private async profile({ id, name, email, roleId, status }: AuthUser) {
    if (status !== 'Active' || !uuid.test(roleId)) return null;
    try {
      const role = await this.roles.findOne(roleId);
      return {
        user: { id, name, email, roleId, status },
        role: {
          id: role.id,
          name: role.role,
          permissionIds: role.permissionIds,
        },
      };
    } catch (error) {
      if (error instanceof NotFoundException) return null;
      throw error;
    }
  }
}
