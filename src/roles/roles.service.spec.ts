import { Test, TestingModule } from '@nestjs/testing';
import { RolesService } from './roles.service.js';
import { Role } from './entities/role.entity.js';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UsersService } from '../users/users.service.js';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Permission } from '../permissions/entities/permission.entity.js';

describe('RolesService', () => {
  let service: RolesService;
  const repository = {
    create: vi.fn(),
    save: vi.fn(),
    find: vi.fn(),
    findOneBy: vi.fn(),
    delete: vi.fn(),
  };
  const users = { findAll: vi.fn() };
  const permissions = { findBy: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesService,
        { provide: getRepositoryToken(Role), useValue: repository },
        { provide: UsersService, useValue: users },
        { provide: getRepositoryToken(Permission), useValue: permissions },
      ],
    }).compile();

    service = module.get<RolesService>(RolesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('normalizes the unique name key and hides it from responses', async () => {
    repository.create.mockImplementation((role) => role);
    repository.save.mockImplementation(async (role) => ({ ...role, id: 'id' }));
    const result = await service.create({
      role: '  Staff  ',
      dashboard_view: true,
    });
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'Staff',
        roleKey: 'staff',
        dashboard_view: true,
        orders_delete: false,
      }),
    );
    expect(result).toMatchObject({ role: 'Staff', dashboard_view: true });
    expect(result).not.toHaveProperty('roleKey');
  });

  it('returns 409 for a database uniqueness violation without swallowing other errors', async () => {
    repository.create.mockImplementation((role) => role);
    repository.save.mockRejectedValueOnce({ driverError: { code: '23505' } });
    await expect(service.create({ role: 'Staff' })).rejects.toBeInstanceOf(
      ConflictException,
    );
    const failure = new Error('Connection lost');
    repository.save.mockRejectedValueOnce(failure);
    await expect(service.create({ role: 'Staff' })).rejects.toBe(failure);
  });

  it('preserves omitted permissions and accepts explicit false during updates', async () => {
    repository.findOneBy.mockResolvedValue({
      id: 'id',
      role: 'Staff',
      dashboard_view: true,
      orders_manage: true,
    });
    repository.save.mockImplementation(async (role) => role);
    const result = await service.update('id', { dashboard_view: false });
    expect(result).toMatchObject({
      role: 'Staff',
      dashboard_view: false,
      orders_manage: true,
    });
  });

  it('blocks deleting a role assigned to a backend user', async () => {
    repository.findOneBy.mockResolvedValue({ id: 'id', role: 'Staff' });
    users.findAll.mockResolvedValue([{ roleId: 'id' }]);
    await expect(service.remove('id')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('persists custom permission IDs, synchronizes flags, and rejects unknown permissions', async () => {
    repository.create.mockImplementation((role) => role);
    repository.save.mockImplementation(async (role) => role);
    permissions.findBy.mockResolvedValue([
      { id: 'reports.view' },
      { id: 'orders.manage' },
    ]);
    const result = await service.create({
      role: 'Reporter',
      permissionIds: ['reports.view', 'orders.manage'],
    });
    expect(result.permissionIds).toEqual(
      expect.arrayContaining(['reports.view', 'orders.manage']),
    );
    expect(result.orders_manage).toBe(true);
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ permissionIds: ['reports.view'] }),
    );
    permissions.findBy.mockResolvedValue([]);
    await expect(
      service.create({
        role: 'Invalid',
        permissionIds: ['missing.permission'],
      }),
    ).rejects.toThrow('Choose existing permissions');
  });

  it('returns 404 for a missing role', async () => {
    repository.findOneBy.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.update('missing', { role: 'Staff' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
