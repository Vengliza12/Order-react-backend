import { Test, TestingModule } from '@nestjs/testing';
import { PermissionsService } from './permissions.service.js';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Permission } from './entities/permission.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { ConflictException, NotFoundException } from '@nestjs/common';

describe('PermissionsService', () => {
  let service: PermissionsService;
  const repository = {
    create: vi.fn(),
    insert: vi.fn(),
    save: vi.fn(),
    find: vi.fn(),
    findOneBy: vi.fn(),
    delete: vi.fn(),
    createQueryBuilder: vi.fn(),
  };
  const roles = { find: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermissionsService,
        { provide: getRepositoryToken(Permission), useValue: repository },
        { provide: getRepositoryToken(Role), useValue: roles },
      ],
    }).compile();

    service = module.get<PermissionsService>(PermissionsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('uses insert to reject an existing key instead of overwriting it', async () => {
    repository.create.mockImplementation((permission) => permission);
    repository.insert.mockRejectedValue({ driverError: { code: '23505' } });
    await expect(
      service.create({ key: 'reports.view', name: 'Reports' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('seeds missing built-ins without overwriting edits', async () => {
    const builder = {
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockReturnThis(),
      orIgnore: vi.fn().mockReturnThis(),
      execute: vi.fn().mockResolvedValue({}),
    };
    repository.createQueryBuilder.mockReturnValue(builder);
    await service.onModuleInit();
    expect(builder.values).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ id: 'users.manage' })]),
    );
    expect(builder.orIgnore).toHaveBeenCalled();
  });

  it('blocks deleting built-in and assigned permissions', async () => {
    repository.findOneBy.mockResolvedValue({ id: 'users.manage' });
    await expect(service.remove('users.manage')).rejects.toBeInstanceOf(
      ConflictException,
    );
    roles.find.mockResolvedValue([{ permissionIds: ['reports.view'] }]);
    await expect(service.remove('reports.view')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('returns 404 for missing permission keys', async () => {
    repository.findOneBy.mockResolvedValue(null);
    await expect(service.findOne('missing.permission')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.update('missing.permission', { name: 'New name' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove('missing.permission')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
