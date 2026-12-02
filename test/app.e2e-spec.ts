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
import { ProductsService } from '../src/products/products.service.js';
import { AuthService } from '../src/auth/auth.service.js';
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
      .useValue({
        find: async () => [],
        create: (product: Product) => product,
        save: async (product: Product) => ({ id: 1, ...product }),
      })
      .overrideProvider(getRepositoryToken(Order))
      .useValue({
        find: async () => [],
        create: (order: Order) => order,
        save: async (order: Order) => ({ id: 1, ...order }),
      })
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

  it('creates products without stock and takes order quantities independently', async () => {
    const api = request(app.getHttpServer());
    const storeId = '7e2e9ec2-27cf-4c29-bf74-6301c917b068';
    const product = { storeId, name: 'Iced Latte', category: 'Coffee', price: 3.5 };
    await api.post('/products').send(product).expect(201, { id: 1, ...product });
    await api.post('/products').send({ ...product, stock: 1 }).expect(400);

    const order = { storeId, customer: 'Sokha', items: 42, total: 147 };
    await api.post('/orders').send(order).expect(201, {
      id: 1,
      ...order,
      sugarLevel: null,
    });
    await api.post('/orders').send({ ...order, items: 0 }).expect(400);
    await api.post('/orders').send({ ...order, items: 1.5 }).expect(400);
  });

  it('allows product edits only for authenticated admins and owners', async () => {
    const api = request(app.getHttpServer());
    const auth = app.get(AuthService);
    const getSession = vi.spyOn(auth, 'getSession');
    const edit = vi.spyOn(app.get(ProductsService), 'update');
    const product = {
      id: 1,
      storeId: '7e2e9ec2-27cf-4c29-bf74-6301c917b068',
      name: 'Iced Latte',
      category: 'Coffee',
      price: 4,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    edit.mockResolvedValue(product);
    const signInAs = (name: string) => getSession.mockResolvedValueOnce({
      expiresAt: Date.now() + 60_000,
      user: { id: 'test', name: 'Test User', email: 'test@example.com', roleId: 'test-role', status: 'Active' },
      role: { id: 'test-role', name, permissionIds: ['products.manage'] },
    });
    const patch = () => api.patch('/products/1').send({ price: 4 });

    await patch().expect(401);
    await patch().set('Authorization', 'Bearer invalid-token').expect(401);
    signInAs('Store Manager');
    await patch().set('Authorization', 'Bearer manager-token').expect(403);
    expect(edit).not.toHaveBeenCalled();

    for (const name of ['Administrator', 'Admin', 'Owner']) {
      signInAs(name);
      await patch().set('Authorization', 'Bearer edit-token').expect(200);
    }
    expect(edit).toHaveBeenCalledTimes(3);
    expect(edit).toHaveBeenCalledWith(1, { price: 4 });
  });

  afterEach(async () => {
    await app.close();
  });
});
