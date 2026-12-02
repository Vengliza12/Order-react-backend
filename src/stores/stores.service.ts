import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isStoreForeignKeyViolation } from '../common/record-persistence.js';
import type { CreateStoreDto } from './dto/create-store.dto.js';
import type { UpdateStoreDto } from './dto/update-store.dto.js';
import { Store } from './entities/store.entity.js';

@Injectable()
export class StoresService {
  constructor(
    @InjectRepository(Store) private readonly stores: Repository<Store>,
  ) {}

  private toPublic(store: Store) {
    return {
      id: store.id,
      name: store.name,
      address: store.address,
      phone: store.phone,
      email: store.email,
      legacyId: store.legacyId,
      createdAt: store.createdAt,
      updatedAt: store.updatedAt,
    };
  }

  private async save(store: Store) {
    try {
      return this.toPublic(await this.stores.save(store));
    } catch (error) {
      if (
        (error as { driverError?: { code?: string } }).driverError?.code ===
        '23505'
      )
        throw new ConflictException(
          'A store with this name or import ID already exists',
        );
      throw error;
    }
  }

  create(dto: CreateStoreDto) {
    return this.save(
      this.stores.create({
        name: dto.name.trim(),
        nameKey: dto.name.trim().toLowerCase(),
        address: dto.address?.trim() ?? '',
        phone: dto.phone?.trim() ?? '',
        email: dto.email?.trim().toLowerCase() ?? '',
        legacyId: dto.legacyId?.trim() ?? null,
      }),
    );
  }

  async findAll() {
    return (
      await this.stores.find({ order: { createdAt: 'ASC', id: 'ASC' } })
    ).map((store) => this.toPublic(store));
  }

  async findOne(id: string) {
    const store = await this.stores.findOneBy({ id });
    if (!store) throw new NotFoundException(`Store ${id} not found`);
    return this.toPublic(store);
  }

  async update(id: string, dto: UpdateStoreDto) {
    const store = await this.stores.findOneBy({ id });
    if (!store) throw new NotFoundException(`Store ${id} not found`);
    if (dto.name !== undefined) {
      store.name = dto.name.trim();
      store.nameKey = store.name.toLowerCase();
    }
    if (dto.address !== undefined) store.address = dto.address.trim();
    if (dto.phone !== undefined) store.phone = dto.phone.trim();
    if (dto.email !== undefined) store.email = dto.email.trim().toLowerCase();
    return this.save(store);
  }

  async remove(id: string): Promise<void> {
    await this.stores.manager.transaction(async (manager) => {
      // Serialize deletions across processes so concurrent requests keep one store.
      await manager.query('SELECT pg_advisory_xact_lock(21431, 1)');
      const stores = manager.getRepository(Store);
      if (!(await stores.findOneBy({ id })))
        throw new NotFoundException(`Store ${id} not found`);
      if ((await stores.count()) <= 1)
        throw new ConflictException('Keep at least one store');
      try {
        await stores.delete(id);
      } catch (error) {
        if (isStoreForeignKeyViolation(error))
          throw new ConflictException('Only empty stores can be deleted');
        throw error;
      }
    });
  }
}
