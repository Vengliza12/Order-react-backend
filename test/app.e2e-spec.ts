import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { Role } from '../src/roles/entities/role.entity.js';
import { Permission } from '../src/permissions/entities/permission.entity.js';
import { PermissionsService } from '../src/permissions/permissions.service.js';
import { Store } from '../src/stores/entities/store.entity.js';
import { Product } from '../src/products/entities/product.entity.js';
import { Order } from '../src/orders/entities/order.entity.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      // These HTTP tests exercise routing without depending on a running database.
      .overrideProvider(getDataSourceToken())
      .useValue({ isInitialized: false })
      .overrideProvider(getRepositoryToken(Role))
      .useValue({})
      .overrideProvider(getRepositoryToken(Permission))
      .useValue({})
      .overrideProvider(PermissionsService)
      .useValue({})
      .overrideProvider(getRepositoryToken(Store))
      .useValue({})
      .overrideProvider(getRepositoryToken(Product))
      .useValue({ find: async () => [] })
      .overrideProvider(getRepositoryToken(Order))
      .useValue({ find: async () => [] })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('registers the users API in the application', async () => {
    await request(app.getHttpServer()).get('/users/not-a-uuid').expect(400);
  });

  it('registers the login API in the application', async () => {
    await request(app.getHttpServer()).post('/auth/login').send({}).expect(400);
  });

  it.each(['/products', '/orders'])('registers the %s API', async (path) => {
    const api = request(app.getHttpServer());
    await api.get(path).expect(200, []);
    await api.get(`${path}?storeId=invalid`).expect(400);
    await api.get(`${path}/2147483648`).expect(400);
    await api.post(path).send({ storeId: 'invalid' }).expect(400);
  });

  afterEach(async () => {
    await app.close();
  });
});
