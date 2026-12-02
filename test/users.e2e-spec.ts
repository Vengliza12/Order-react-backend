import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID, scryptSync } from 'node:crypto';
import request from 'supertest';
import { UsersModule } from '../src/users/users.module.js';
import { UsersService } from '../src/users/users.service.js';

describe('Users API', () => {
  let app: INestApplication;
  let folder: string;
  let previousFile: string | undefined;
  const payload = {
    name: 'Team Member',
    email: 'team@example.com',
    password: 'Password123!',
    roleId: 'staff',
  };

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'order-users-'));
    previousFile = process.env.USERS_DATA_FILE;
    process.env.USERS_DATA_FILE = join(folder, 'users.json');
    const module = await Test.createTestingModule({
      imports: [UsersModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
    if (previousFile === undefined) delete process.env.USERS_DATA_FILE;
    else process.env.USERS_DATA_FILE = previousFile;
    await rm(folder, { recursive: true, force: true });
  });

  it('creates, lists, reads, updates and deletes users without exposing credentials', async () => {
    const api = request(app.getHttpServer());
    const created = await api
      .post('/users')
      .send({ ...payload, email: ' TEAM@EXAMPLE.COM ' })
      .expect(201);
    const user = created.body;
    expect(user).toMatchObject({
      name: payload.name,
      email: payload.email,
      roleId: 'staff',
      status: 'Active',
    });
    expect(user).not.toHaveProperty('password');
    expect(user).not.toHaveProperty('passwordHash');
    expect(user).not.toHaveProperty('passwordSalt');
    await api.get('/users').expect(200, [user]);
    await api.get(`/users/${user.id}`).expect(200, user);
    const updated = await api
      .patch(`/users/${user.id}`)
      .send({ name: 'New Name', status: 'Inactive', password: 'Changed123!' })
      .expect(200);
    expect(updated.body).toMatchObject({
      id: user.id,
      name: 'New Name',
      status: 'Inactive',
      email: payload.email,
    });
    const [stored] = JSON.parse(
      await readFile(process.env.USERS_DATA_FILE!, 'utf8'),
    );
    expect(stored.passwordHash).toBe(
      scryptSync('Changed123!', stored.passwordSalt, 64).toString('hex'),
    );
    expect(stored).not.toHaveProperty('password');
    // A new service instance reads persisted records after a restart.
    expect(await new UsersService().findOne(user.id)).toEqual(updated.body);
    await api.delete(`/users/${user.id}`).expect(204);
    await api.get(`/users/${user.id}`).expect(404);
    await api.get('/users').expect(200, []);
  });

  it('rejects malformed bodies, invalid IDs and missing users', async () => {
    const api = request(app.getHttpServer());
    for (const body of [
      {},
      { ...payload, name: ' ' },
      { ...payload, email: 'invalid' },
      { ...payload, password: 'short' },
      { ...payload, roleId: null },
      { ...payload, status: 'Unknown' },
      { ...payload, id: 'injected' },
    ]) {
      await api.post('/users').send(body).expect(400);
    }
    await api.get('/users/not-a-uuid').expect(400);
    const id = randomUUID();
    await api.get(`/users/${id}`).expect(404);
    await api.patch(`/users/${id}`).send({ name: 'Missing' }).expect(404);
    await api.delete(`/users/${id}`).expect(404);
    const created = await api.post('/users').send(payload).expect(201);
    for (const body of [
      {},
      { name: null },
      { password: '' },
      { passwordHash: 'injected' },
    ]) {
      await api.patch(`/users/${created.body.id}`).send(body).expect(400);
    }
  });

  it('enforces unique normalized emails even for concurrent requests and updates', async () => {
    const api = request(app.getHttpServer());
    const results = await Promise.all([
      api.post('/users').send(payload),
      api.post('/users').send({ ...payload, email: 'TEAM@EXAMPLE.COM' }),
    ]);
    expect(
      results.map((result) => result.status).sort((a, b) => a - b),
    ).toEqual([201, 409]);
    const second = await api
      .post('/users')
      .send({ ...payload, email: 'second@example.com' })
      .expect(201);
    await api
      .patch(`/users/${second.body.id}`)
      .send({ email: payload.email })
      .expect(409);
    await api.get(`/users/${second.body.id}`).expect(200, second.body);
  });
});
