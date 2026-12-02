import { Test, TestingModule } from '@nestjs/testing';
import { StoresService } from './stores.service.js';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Store } from './entities/store.entity.js';
import { ConflictException, NotFoundException } from '@nestjs/common';

describe('StoresService', () => {
  let service: StoresService;
  const repository = {
    create: vi.fn(),
    save: vi.fn(),
    find: vi.fn(),
    findOneBy: vi.fn(),
    count: vi.fn(),
    delete: vi.fn(),
    manager: { transaction: vi.fn() },
  };
  const manager = { query: vi.fn(), getRepository: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    manager.getRepository.mockReturnValue(repository);
    repository.manager.transaction.mockImplementation(async (action) =>
      action(manager),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StoresService,
        { provide: getRepositoryToken(Store), useValue: repository },
      ],
    }).compile();

    service = module.get<StoresService>(StoresService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('normalizes names, supplies empty contacts and hides the unique name key', async () => {
    repository.create.mockImplementation((value) => value);
    repository.save.mockImplementation(async (value) => ({
      ...value,
      id: 'id',
    }));
    const result = await service.create({
      name: ' Branch ',
      email: ' BRANCH@EXAMPLE.COM ',
    });
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Branch',
        nameKey: 'branch',
        email: 'branch@example.com',
        phone: '',
        address: '',
        legacyId: null,
      }),
    );
    expect(result).not.toHaveProperty('nameKey');
  });

  it('turns duplicate names/import identities into conflicts', async () => {
    repository.create.mockImplementation((value) => value);
    repository.save.mockRejectedValue({ driverError: { code: '23505' } });
    await expect(service.create({ name: 'Branch' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('locks deletion checks and preserves the final store', async () => {
    repository.findOneBy.mockResolvedValue({ id: 'id' });
    repository.count.mockResolvedValue(1);
    await expect(service.remove('id')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(manager.query).toHaveBeenCalledWith(
      'SELECT pg_advisory_xact_lock(21431, 1)',
    );
    expect(repository.delete).not.toHaveBeenCalled();
    repository.count.mockResolvedValue(2);
    await service.remove('id');
    expect(repository.delete).toHaveBeenCalledWith('id');
  });

  it('rejects missing stores and preserves omitted contacts in partial updates', async () => {
    repository.findOneBy.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.update('missing', { name: 'New' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    repository.findOneBy.mockResolvedValue({
      id: 'id',
      name: 'Branch',
      email: 'branch@example.com',
      phone: '123',
    });
    repository.save.mockImplementation(async (value) => value);
    expect(await service.update('id', { phone: '' })).toMatchObject({
      name: 'Branch',
      email: 'branch@example.com',
      phone: '',
    });
  });
});
