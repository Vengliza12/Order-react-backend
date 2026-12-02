import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isStoreForeignKeyViolation } from '../common/record-persistence.js';
import type { CreateProductDto } from './dto/create-product.dto.js';
import type { UpdateProductDto } from './dto/update-product.dto.js';
import { Product } from './entities/product.entity.js';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  private toPublic(product: Product) {
    return {
      id: product.id,
      storeId: product.storeId,
      name: product.name,
      category: product.category,
      price: product.price,
      stock: product.stock,
      status: product.stock > 0 ? 'Available' : 'Out of stock',
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }

  async create(dto: CreateProductDto) {
    try {
      return this.toPublic(await this.products.save(this.products.create(dto)));
    } catch (error) {
      if (isStoreForeignKeyViolation(error))
        throw new NotFoundException(`Store ${dto.storeId} not found`);
      throw error;
    }
  }

  async findAll(storeId?: string) {
    const products = await this.products.find({
      where: storeId ? { storeId } : {},
      order: { id: 'DESC' },
    });
    return products.map((product) => this.toPublic(product));
  }

  async findOne(id: number) {
    const product = await this.products.findOneBy({ id });
    if (!product) throw new NotFoundException(`Product ${id} not found`);
    return this.toPublic(product);
  }

  async update(id: number, dto: UpdateProductDto) {
    return this.products.manager.transaction(async (manager) => {
      const products = manager.getRepository(Product);
      const result = await products.update(id, dto);
      if (!result.affected)
        throw new NotFoundException(`Product ${id} not found`);
      return this.toPublic(await products.findOneByOrFail({ id }));
    });
  }

  async remove(id: number): Promise<void> {
    const result = await this.products.delete(id);
    if (!result.affected)
      throw new NotFoundException(`Product ${id} not found`);
  }
}
