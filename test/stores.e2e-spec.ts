import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { StoresModule } from '../src/stores/stores.module.js';
import { Store } from '../src/stores/entities/store.entity.js';

describe('Stores API', () => {
  let app: INestApplication;
  let records: Map<string, Store>;

  beforeEach(async () => {
    records = new Map();
    const repository = {
      create: (store: Partial<Store>) => store,
      save: async (store: Store) => {
        if (
          [...records.values()].some(
            (item) =>
              item.id !== store.id &&
              (item.nameKey === store.nameKey ||
                (store.legacyId && item.legacyId === store.legacyId)),
          )
        )
          throw { driverError: { code: '23505' } };
        const result = Object.assign(new Store(), store, {
          id: store.id ?? randomUUID(),
          createdAt: store.createdAt ?? new Date(),
          updatedAt: new Date(),
        });
        records.set(result.id, result);
        return result;
      },
      find: async () => [...records.values()],
      findOneBy: async ({ id }: { id: string }) =>
        records.has(id) ? Object.assign(new Store(), records.get(id)) : null,
      count: async () => records.size,
      delete: async (id: string) => ({ affected: records.delete(id) ? 1 : 0 }),
      manager: { transaction: vi.fn() },
    };
    const manager = { query: vi.fn(), getRepository: () => repository };
    repository.manager.transaction.mockImplementation(async (action) =>
      action(manager),
    );
    const module = await Test.createTestingModule({ imports: [StoresModule] })
      .overrideProvider(getRepositoryToken(Store))
      .useValue(repository)
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
  });

  it('creates, lists, reads, partially updates and deletes stores while keeping one', async () => {
    const api = request(app.getHttpServer());
    await api.get('/stores').expect(200, []);
    const first = await api
      .post('/stores')
      .send({ name: 'Main Store', legacyId: 'main-store' })
      .expect(201);
    const created = await api
      .post('/stores')
      .send({
        name: ' Branch ',
        address: ' Street ',
        email: ' BRANCH@EXAMPLE.COM ',
        phone: '123',
      })
      .expect(201);
    expect(created.body).toMatchObject({
      name: 'Branch',
      address: 'Street',
      email: 'branch@example.com',
      phone: '123',
      legacyId: null,
    });
    expect(created.body).not.toHaveProperty('nameKey');
    const id = created.body.id;
    await api.get(`/stores/${id}`).expect(200, created.body);
    const updated = await api
      .patch(`/stores/${id}`)
      .send({ phone: '', name: 'New Branch' })
      .expect(200);
    expect(updated.body).toMatchObject({
      id,
      name: 'New Branch',
      phone: '',
      address: 'Street',
      email: 'branch@example.com',
    });
    await api.delete(`/stores/${id}`).expect(204);
    await api.get(`/stores/${id}`).expect(404);
    await api.delete(`/stores/${first.body.id}`).expect(409);
    await api.get('/stores').expect(200, [first.body]);
  });

  it('validates fields, UUIDs and immutable import IDs', async () => {
    const api = request(app.getHttpServer());
    for (const body of [
      {},
      { name: ' ' },
      { name: 'x'.repeat(101) },
      { name: 'Store', email: 'invalid' },
      { name: 'Store', phone: null },
      { name: 'Store', address: 'x'.repeat(251) },
      { name: 'Store', legacyId: '' },
      { name: 'Store', id: randomUUID() },
    ]) {
      await api.post('/stores').send(body).expect(400);
    }
    await api.get('/stores/invalid').expect(400);
    await api.get(`/stores/${randomUUID()}`).expect(404);
    await api.delete(`/stores/${randomUUID()}`).expect(404);
    const created = await api
      .post('/stores')
      .send({ name: 'Store' })
      .expect(201);
    for (const body of [
      {},
      { name: null },
      { legacyId: 'changed' },
      { email: 'invalid' },
    ])
      await api.patch(`/stores/${created.body.id}`).send(body).expect(400);
  });

  it('rejects duplicate normalized names and repeated browser imports', async () => {
    const api = request(app.getHttpServer());
    const created = await api
      .post('/stores')
      .send({ name: 'Branch', legacyId: 'old-branch' })
      .expect(201);
    await api.post('/stores').send({ name: ' BRANCH ' }).expect(409);
    await api
      .post('/stores')
      .send({ name: 'Different name', legacyId: 'old-branch' })
      .expect(409);
    const second = await api
      .post('/stores')
      .send({ name: 'Second' })
      .expect(201);
    await api
      .patch(`/stores/${second.body.id}`)
      .send({ name: 'branch' })
      .expect(409);
    await api.get(`/stores/${created.body.id}`).expect(200, created.body);
  });
});
