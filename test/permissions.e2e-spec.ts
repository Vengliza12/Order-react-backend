import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { PermissionsModule } from '../src/permissions/permissions.module.js';
import { Permission } from '../src/permissions/entities/permission.entity.js';
import { Role } from '../src/roles/entities/role.entity.js';

describe('Permissions API', () => {
  let app: INestApplication;
  let records: Map<string, Permission>;
  const roles = { find: vi.fn() };

  beforeEach(async () => {
    records = new Map();
    roles.find.mockResolvedValue([]);
    const store = (permission: Partial<Permission>) => {
      const saved = Object.assign(new Permission(), permission, {
        createdAt: permission.createdAt ?? new Date(),
        updatedAt: new Date(),
      });
      records.set(saved.id, saved);
      return saved;
    };
    const ensureUnique = (permission: Permission, insert: boolean) => {
      if (
        (insert && records.has(permission.id)) ||
        [...records.values()].some(
          (item) =>
            item.id !== permission.id && item.nameKey === permission.nameKey,
        )
      ) {
        throw { driverError: { code: '23505' } };
      }
    };
    let seed: Partial<Permission>[] = [];
    const builder = {
      insert() {
        return this;
      },
      values(values: Partial<Permission>[]) {
        seed = values;
        return this;
      },
      orIgnore() {
        return this;
      },
      async execute() {
        for (const permission of seed)
          if (!records.has(permission.id!)) store(permission);
      },
    };
    const repository = {
      create: (permission: Partial<Permission>) => permission,
      insert: async (permission: Permission) => {
        ensureUnique(permission, true);
        store(permission);
      },
      save: async (permission: Permission) => {
        ensureUnique(permission, false);
        return store(permission);
      },
      find: async () => [...records.values()],
      findOneBy: async ({ id }: { id: string }) =>
        records.has(id)
          ? Object.assign(new Permission(), records.get(id))
          : null,
      delete: async (id: string) => ({ affected: records.delete(id) ? 1 : 0 }),
      createQueryBuilder: () => builder,
    };
    const module = await Test.createTestingModule({
      imports: [PermissionsModule],
    })
      .overrideProvider(getRepositoryToken(Permission))
      .useValue(repository)
      .overrideProvider(getRepositoryToken(Role))
      .useValue(roles)
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
  });

  it('seeds built-ins and performs CRUD on custom permission keys', async () => {
    const api = request(app.getHttpServer());
    const initial = await api.get('/permissions').expect(200);
    expect(initial.body).toHaveLength(8);
    expect(initial.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'users.manage', builtIn: true }),
      ]),
    );
    const created = await api
      .post('/permissions')
      .send({
        key: ' Reports.View ',
        name: 'View reports',
        description: 'Reporting',
      })
      .expect(201);
    expect(created.body).toMatchObject({
      id: 'reports.view',
      name: 'View reports',
      description: 'Reporting',
      builtIn: false,
    });
    expect(created.body).not.toHaveProperty('nameKey');
    await api.get('/permissions/reports.view').expect(200, created.body);
    const updated = await api
      .patch('/permissions/reports.view')
      .send({ description: 'Updated' })
      .expect(200);
    expect(updated.body).toMatchObject({
      id: 'reports.view',
      name: 'View reports',
      description: 'Updated',
    });
    await api.delete('/permissions/reports.view').expect(204);
    await api.get('/permissions/reports.view').expect(404);
  });

  it('rejects invalid input, key changes and duplicate keys/names', async () => {
    const api = request(app.getHttpServer());
    for (const body of [
      {},
      { key: 'bad key', name: 'Reports' },
      { key: 'reports.view', name: ' ' },
      { key: 'reports.view', name: 'Reports', description: null },
      { key: 'reports.view', name: 'Reports', description: 'x'.repeat(251) },
      { key: 'reports.view', name: 'Reports', builtIn: true },
    ]) {
      await api.post('/permissions').send(body).expect(400);
    }
    await api.get('/permissions/INVALID').expect(400);
    await api.get('/permissions/missing.permission').expect(404);
    const created = await api
      .post('/permissions')
      .send({ key: 'reports.view', name: 'View reports' })
      .expect(201);
    await api
      .post('/permissions')
      .send({ key: 'reports.view', name: 'Different name' })
      .expect(409);
    await api
      .post('/permissions')
      .send({ key: 'reports.other', name: 'VIEW REPORTS' })
      .expect(409);
    await api.get('/permissions/reports.view').expect(200, created.body);
    for (const body of [
      {},
      { key: 'reports.new' },
      { id: 'reports.new' },
      { name: null },
    ]) {
      await api.patch('/permissions/reports.view').send(body).expect(400);
    }
    await api
      .patch('/permissions/missing.permission')
      .send({ name: 'Missing' })
      .expect(404);
    await api.delete('/permissions/missing.permission').expect(404);
  });

  it('blocks deleting built-in permissions and custom permissions assigned to roles', async () => {
    const api = request(app.getHttpServer());
    await api.delete('/permissions/users.manage').expect(409);
    await api
      .post('/permissions')
      .send({ key: 'reports.view', name: 'View reports' })
      .expect(201);
    roles.find.mockResolvedValue([{ permissionIds: ['reports.view'] }]);
    await api.delete('/permissions/reports.view').expect(409);
    roles.find.mockResolvedValue([]);
    await api.delete('/permissions/reports.view').expect(204);
  });
});
