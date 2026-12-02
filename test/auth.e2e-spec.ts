import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { AuthController } from '../src/auth/auth.controller.js';
import { AuthService } from '../src/auth/auth.service.js';
import { RolesService } from '../src/roles/roles.service.js';
import { UsersModule } from '../src/users/users.module.js';
import { UsersService } from '../src/users/users.service.js';

describe('Auth API', () => {
  let app: INestApplication;
  let folder: string;
  const roleId = randomUUID();
  const demoCredentials = {
    username: ' OLIVIA@EXAMPLE.COM ',
    password: 'Orderly123!',
  };

  async function startApp() {
    folder = await mkdtemp(join(tmpdir(), 'order-auth-'));
    vi.stubEnv('USERS_DATA_FILE', join(folder, 'users.json'));
    const module = await Test.createTestingModule({
      imports: [UsersModule],
      controllers: [AuthController],
      providers: [
        AuthService,
        {
          provide: RolesService,
          useValue: {
            findOne: () =>
              Promise.resolve({
                id: roleId,
                role: 'Staff',
                permissionIds: ['orders.manage'],
              }),
          },
        },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    return request(app.getHttpServer());
  }

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await app?.close();
    if (folder) await rm(folder, { recursive: true, force: true });
  });

  it('accepts the default administrator and revokes the bearer token at logout', async () => {
    const api = await startApp();
    await api
      .post('/auth/login')
      .send({ ...demoCredentials, password: 'wrong' })
      .expect(401);
    await api.post('/auth/login').send({ email: 'invalid' }).expect(400);
    await api.get('/auth/session').expect(401);

    const { body } = await api
      .post('/auth/login')
      .send(demoCredentials)
      .expect(200);
    expect(body.user).toEqual({
      id: 'olivia',
      name: 'Olivia Lee',
      email: 'olivia@example.com',
      roleId: 'admin',
      status: 'Active',
    });
    expect(body.role.permissionIds).toContain('users.manage');
    expect(Object.keys(body).sort()).toEqual([
      'accessToken',
      'expiresAt',
      'role',
      'user',
    ]);
    const bearer = `Bearer ${body.accessToken}`;
    await api.get('/auth/session').set('Authorization', bearer).expect(200, {
      user: body.user,
      role: body.role,
      expiresAt: body.expiresAt,
    });
    await api.delete('/auth/session').set('Authorization', bearer).expect(204);
    await api.get('/auth/session').set('Authorization', bearer).expect(401);
  });

  it('uses stored user passwords and roles, and invalidates sessions for inactive users', async () => {
    const api = await startApp();
    const users = app.get(UsersService);
    const login = { email: 'new@example.com', password: 'NewPassword123!' };
    const user = await users.create({ ...login, name: 'New User', roleId });
    const { body } = await api.post('/auth/login').send(login).expect(200);
    expect(body.user.id).toBe(user.id);
    expect(body.role).toEqual({
      id: roleId,
      name: 'Staff',
      permissionIds: ['orders.manage'],
    });

    const bearer = `Bearer ${body.accessToken}`;
    vi.spyOn(Date, 'now').mockReturnValueOnce(body.expiresAt);
    await api.get('/auth/session').set('Authorization', bearer).expect(401);

    const { body: newSession } = await api
      .post('/auth/login')
      .send(login)
      .expect(200);
    await users.update(user.id, { status: 'Inactive' });
    await api.post('/auth/login').send(login).expect(401);
    await api
      .get('/auth/session')
      .set('Authorization', `Bearer ${newSession.accessToken}`)
      .expect(401);
  });

  it('disables the built-in demo accounts in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const api = await startApp();
    await api.post('/auth/login').send(demoCredentials).expect(401);
  });
});
