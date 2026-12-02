import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { RolesModule } from '../src/roles/roles.module.js';
import { Role } from '../src/roles/entities/role.entity.js';
import { UsersService } from '../src/users/users.service.js';
import { Permission } from '../src/permissions/entities/permission.entity.js';

describe('Roles API', () => {
  let app: INestApplication;
  let records: Map<string, Role>;
  const users = { findAll: vi.fn() };

  beforeEach(async () => {
    records = new Map();
    users.findAll.mockResolvedValue([]);
    const repository = {
      create: (role: Partial<Role>) => role,
      save: async (role: Role) => {
        if (
          [...records.values()].some(
            (item) => item.id !== role.id && item.roleKey === role.roleKey,
          )
        ) {
          throw { driverError: { code: '23505' } };
        }
        const saved = Object.assign(new Role(), role, {
          id: role.id ?? randomUUID(),
          createdAt: role.createdAt ?? new Date(),
          updatedAt: new Date(),
        });
        records.set(saved.id, saved);
        return saved;
      },
      find: async () => [...records.values()],
      findOneBy: async ({ id }: { id: string }) =>
        records.has(id) ? Object.assign(new Role(), records.get(id)) : null,
      delete: async (id: string) => ({ affected: records.delete(id) ? 1 : 0 }),
    };
    const module = await Test.createTestingModule({ imports: [RolesModule] })
      .overrideProvider(getRepositoryToken(Role))
      .useValue(repository)
      .overrideProvider(getRepositoryToken(Permission))
      .useValue({ findBy: vi.fn().mockResolvedValue([]) })
      .overrideProvider(UsersService)
      .useValue(users)
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
  });

  it('creates, lists, reads, updates and deletes a role', async () => {
    const api = request(app.getHttpServer());
    const created = await api
      .post('/roles')
      .send({
        role: ' Staff ',
        description: 'Team role',
        dashboard_view: true,
        users_manage: true,
      })
      .expect(201);
    expect(created.body).toMatchObject({
      role: 'Staff',
      description: 'Team role',
      users_manage: true,
      dashboard_view: true,
      orders_manage: false,
    });
    expect(created.body).not.toHaveProperty('roleKey');
    const id = created.body.id;
    await api.get('/roles').expect(200, [created.body]);
    await api.get(`/roles/${id}`).expect(200, created.body);
    const updated = await api
      .patch(`/roles/${id}`)
      .send({ orders_manage: true, dashboard_view: false })
      .expect(200);
    expect(updated.body).toMatchObject({
      role: 'Staff',
      orders_manage: true,
      dashboard_view: false,
    });
    await api.delete(`/roles/${id}`).expect(204);
    await api.get(`/roles/${id}`).expect(404);
    await api.get('/roles').expect(200, []);
  });

  it('rejects invalid fields, invalid IDs, empty patches and missing records', async () => {
    const api = request(app.getHttpServer());
    for (const body of [
      {},
      { role: ' ' },
      { role: 'a'.repeat(101) },
      { role: 'Staff', dashboard_view: 'true' },
      { role: 'Staff', description: null },
      { role: 'Staff', description: 'a'.repeat(251) },
      { role: 'Staff', users_manage: 'true' },
      { role: 'Staff', permissionIds: null },
      { role: 'Staff', permissionIds: ['bad key'] },
      { role: 'Staff', permissionIds: ['missing.permission'] },
      { role: 'Staff', permissionIds: [], orders_manage: true },
      { role: 'Staff', orders_manage: null },
      { role: 'Staff', id: 'injected' },
    ]) {
      await api.post('/roles').send(body).expect(400);
    }
    await api.get('/roles/invalid').expect(400);
    await api.get(`/roles/${randomUUID()}`).expect(404);
    const created = await api
      .post('/roles')
      .send({ role: 'Staff' })
      .expect(201);
    for (const body of [{}, { role: null }, { roleKey: 'injected' }]) {
      await api.patch(`/roles/${created.body.id}`).send(body).expect(400);
    }
  });

  it('rejects duplicate names and deletion of assigned roles', async () => {
    const api = request(app.getHttpServer());
    const first = await api.post('/roles').send({ role: 'Staff' }).expect(201);
    await api.post('/roles').send({ role: ' STAFF ' }).expect(409);
    const second = await api
      .post('/roles')
      .send({ role: 'Manager' })
      .expect(201);
    await api
      .patch(`/roles/${second.body.id}`)
      .send({ role: 'staff' })
      .expect(409);
    users.findAll.mockResolvedValue([{ roleId: first.body.id }]);
    await api.delete(`/roles/${first.body.id}`).expect(409);
    await api.get(`/roles/${first.body.id}`).expect(200, first.body);
  });
});
